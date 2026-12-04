import type { AiAnalystResponse } from "@/lib/ai-analyst";

export interface ChatHistoryTurn {
  role: "user" | "assistant";
  content: string;
}

const DEFAULT_OPENROUTER_MODELS = [
  "nvidia/nemotron-3-ultra-550b-a55b:free",
  "baidu/ernie-5.5-flash-preview:free",
];

// Enough budget for nemotron (~2.4s with reasoning excluded) without ever hanging 13s.
const FAST_LLM_BUDGET_MS = 4500;
const AUTH_ERROR_COOLDOWN_MS = 30_000;

let stickyLlmModel: string | null = null;
let openRouterAuthCooldownUntil = 0;

function getChatModels(): string[] {
  const raw = process.env.OPENROUTER_MODELS?.trim();
  const base = raw
    ? raw.split(",").map((m) => m.trim()).filter(Boolean)
    : DEFAULT_OPENROUTER_MODELS;
  // Filter out non-chat decision endpoints (e.g. pplx-decider returns HTTP 400 on /chat/completions)
  const chatCapable = base.filter((m) => !/decider/i.test(m));
  const list = chatCapable.length ? chatCapable : DEFAULT_OPENROUTER_MODELS;

  if (stickyLlmModel && list.includes(stickyLlmModel)) {
    return [stickyLlmModel, ...list.filter((m) => m !== stickyLlmModel)];
  }
  return list;
}

function tryParseJson(raw: string): { answer?: string; followUpQuestions?: string[] } | null {
  const trimmed = raw.trim();
  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenceMatch ? fenceMatch[1].trim() : trimmed;
  try {
    return JSON.parse(candidate) as { answer?: string; followUpQuestions?: string[] };
  } catch {
    const start = candidate.indexOf("{");
    const end = candidate.lastIndexOf("}");
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(candidate.slice(start, end + 1)) as { answer?: string; followUpQuestions?: string[] };
      } catch {
        return null;
      }
    }
    return null;
  }
}

function cleanSpeechText(raw: string): string {
  return raw
    .replace(/\*\*(.*?)\*\*/g, "$1")
    .replace(/`([^`]*)`/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

async function querySingleModel(
  model: string,
  apiKey: string,
  systemPrompt: string,
  recentHistory: { role: "user" | "assistant"; content: string }[],
  userPayload: string,
  signal: AbortSignal,
): Promise<{ model: string; rawContent: string } | { authBlocked: boolean; status: number }> {
  const bodyPayload: Record<string, unknown> = {
    model,
    temperature: 0.1,
    max_tokens: 180,
    messages: [
      { role: "system", content: systemPrompt },
      ...recentHistory,
      { role: "user", content: userPayload },
    ],
  };

  // Disable verbose hidden CoT reasoning tokens — cuts nemotron-3-ultra latency from ~8.1s to ~2.4s.
  if (/nemotron|550b|ultra|thinking|r1/i.test(model)) {
    bodyPayload.reasoning = { exclude: true };
  }

  const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "HTTP-Referer": process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
      "X-Title": "Z Cafe & Restro Admin AI Analyst",
    },
    body: JSON.stringify(bodyPayload),
    signal,
  });

  if (!res.ok) {
    return {
      authBlocked: res.status === 401 || res.status === 402 || res.status === 403,
      status: res.status,
    };
  }

  const data = (await res.json()) as {
    choices?: { message?: { content?: string } }[];
  };
  const rawContent = data.choices?.[0]?.message?.content?.trim();
  if (!rawContent) {
    return { authBlocked: false, status: 502 };
  }
  return { model, rawContent };
}

export async function enhanceWithOpenRouter(
  question: string,
  dbResult: AiAnalystResponse,
  history: ChatHistoryTurn[] = [],
): Promise<{ answer: string; followUpQuestions: string[]; modelUsed: string }> {
  const fallbackResult = {
    answer: cleanSpeechText(dbResult.answer).slice(0, 420),
    followUpQuestions: dbResult.followUpQuestions.slice(0, 4),
    modelUsed: "realtime-db-engine",
  };

  const apiKey = process.env.OPENROUTER_API_KEY?.trim();
  if (!apiKey || dbResult.sourcesQueried.length === 0) {
    return fallbackResult;
  }

  if (Date.now() < openRouterAuthCooldownUntil) {
    return fallbackResult;
  }

  const models = getChatModels();
  // Use sticky winner alone when known; otherwise race available chat models in parallel
  const targets = stickyLlmModel && models[0] === stickyLlmModel ? [models[0]] : models.slice(0, 3);

  const compactContext = {
    period: dbResult.periodLabel,
    metrics: dbResult.metrics.slice(0, 6),
    sections: dbResult.sections.slice(0, 5).map((s) => ({
      title: s.title,
      columns: s.columns,
      rows: s.rows?.slice(0, 6),
      bullets: s.bullets?.slice(0, 5),
    })),
    baselineAnswer: cleanSpeechText(dbResult.answer),
  };

  const systemPrompt = [
    "You are Jarvis, Z CAFE & RESTRO Voice Business Analyst. Reply in the language of the current question, including Hindi or Hinglish.",
    "STRICT RULES:",
    "1. Answer the EXACT question asked using ONLY exact names, phone numbers, counts, and INR amounts from JSON DB context.",
    "2. Never invent data or repeat generic counts if specific customer/bill/dish winners exist in `sections`.",
    "If the data does not answer the requested metric, entity or period, say which detail is missing. Do not substitute another statistic or answer a different question.",
    "3. Keep `answer` crisp and natural for voice (1 to 2 sentences, max ~260 chars). Return 3 short `followUpQuestions`.",
    'JSON only: {"answer":"...","followUpQuestions":["...","...","..."]}',
  ].join("\n");

  const recentHistory = history.slice(-2).map((h) => ({
    role: h.role,
    content: h.content.slice(0, 200),
  }));
  const userPayload = `Question: ${question}\nDB Context: ${JSON.stringify(compactContext)}`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), FAST_LLM_BUDGET_MS);

  let anyAuthBlocked = false;
  try {
    const winner = await Promise.any(
      targets.map(async (model) => {
        const res = await querySingleModel(
          model,
          apiKey,
          systemPrompt,
          recentHistory,
          userPayload,
          controller.signal,
        );
        if ("authBlocked" in res) {
          if (res.authBlocked) anyAuthBlocked = true;
          throw new Error(`HTTP_${res.status}`);
        }
        return res;
      }),
    );

    clearTimeout(timeout);
    controller.abort(); // Cancel slower racers

    const parsed = tryParseJson(winner.rawContent);
    if (typeof parsed?.answer !== "string" || !parsed.answer.trim()) return fallbackResult;
    const answer = cleanSpeechText(parsed.answer);
    const followUps =
      Array.isArray(parsed?.followUpQuestions) && parsed.followUpQuestions.length > 0
        ? parsed.followUpQuestions.map((q) => String(q).trim()).filter(Boolean).slice(0, 4)
        : dbResult.followUpQuestions.slice(0, 4);

    stickyLlmModel = winner.model;
    return {
      answer,
      followUpQuestions: followUps,
      modelUsed: winner.model,
    };
  } catch {
    clearTimeout(timeout);
    stickyLlmModel = null;
    if (anyAuthBlocked) {
      openRouterAuthCooldownUntil = Date.now() + AUTH_ERROR_COOLDOWN_MS;
    }
    return fallbackResult;
  }
}
