const DEFAULT_OPENROUTER_TTS_MODELS = [
  "fish-audio/s2.1-pro-free:free",
  "fish-audio/s3-pro:free",
  "heygen/heygen-voice-1-turbo:free",
];

// Remember whichever TTS provider/model succeeded most recently to avoid retry delays.
let stickyWinner: { kind: "fish"; model: string } | { kind: "openrouter"; model: string } | null = null;

export function sanitizeTextForSpeech(raw: string): string {
  return raw
    .replace(/\*\*(.*?)\*\*/g, "$1")
    .replace(/`([^`]*)`/g, "$1")
    .replace(/[#_~]/g, "")
    .replace(/₹\s*/g, "rupees ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 650);
}

function getOpenRouterTtsModels(): string[] {
  const raw = process.env.OPENROUTER_TTS_MODELS?.trim();
  if (!raw) return DEFAULT_OPENROUTER_TTS_MODELS;
  const list = raw.split(",").map((m) => m.trim()).filter(Boolean);
  return list.length ? list : DEFAULT_OPENROUTER_TTS_MODELS;
}

async function callFishAudioDirect(text: string, model: string, apiKey: string, signal?: AbortSignal) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7500);
  try {
    const res = await fetch("https://api.fish.audio/v1/tts", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        model,
      },
      body: JSON.stringify({ text, format: "mp3" }),
      signal: signal ? AbortSignal.any([signal, controller.signal]) : controller.signal,
    });
    if (!res.ok) {
      return { ok: false as const, status: res.status, error: await res.text().catch(() => `HTTP ${res.status}`) };
    }
    const audioBuffer = Buffer.from(await res.arrayBuffer());
    if (audioBuffer.byteLength === 0) {
      return { ok: false as const, status: 502, error: "Empty audio stream from Fish Audio" };
    }
    return {
      ok: true as const,
      audioBuffer,
      contentType: "audio/mpeg",
      provider: `fish-audio:${model}`,
    };
  } finally {
    clearTimeout(timeout);
  }
}

async function callOpenRouterTts(text: string, model: string, apiKey: string, signal?: AbortSignal) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8500);
  try {
    const res = await fetch("https://openrouter.ai/api/v1/audio/speech", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "HTTP-Referer": process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
        "X-Title": "Z Cafe & Restro Admin AI Voice",
      },
      body: JSON.stringify({
        model,
        input: text,
        response_format: "mp3",
      }),
      signal: signal ? AbortSignal.any([signal, controller.signal]) : controller.signal,
    });
    if (!res.ok) {
      return { ok: false as const, status: res.status, error: await res.text().catch(() => `HTTP ${res.status}`) };
    }
    const audioBuffer = Buffer.from(await res.arrayBuffer());
    if (audioBuffer.byteLength === 0) {
      return { ok: false as const, status: 502, error: "Empty audio stream from OpenRouter TTS" };
    }
    return {
      ok: true as const,
      audioBuffer,
      contentType: res.headers.get("content-type") || "audio/mpeg",
      provider: `openrouter:${model}`,
    };
  } finally {
    clearTimeout(timeout);
  }
}

export async function synthesizeSpeech(rawText: string, signal?: AbortSignal): Promise<{
  audioBuffer: Buffer;
  contentType: string;
  provider: string;
}> {
  const fishKey = process.env.FISH_AUDIO_API_KEY?.trim();
  const openRouterKey = process.env.OPENROUTER_API_KEY?.trim();
  if (!fishKey && !openRouterKey) {
    throw new Error("No TTS provider is configured.");
  }

  const speechText = sanitizeTextForSpeech(rawText);
  if (!speechText) {
    throw new Error("No speakable text provided.");
  }

  const attempts: Array<{ kind: "fish" | "openrouter"; model: string }> = [];
  if (stickyWinner) attempts.push(stickyWinner);
  if (fishKey) {
    const preferred = process.env.FISH_AUDIO_MODEL?.trim() || "s2.1-pro-free";
    for (const m of [preferred, "s2.1-pro-free", "s2-pro", "s1"]) {
      attempts.push({ kind: "fish", model: m });
    }
  }
  if (openRouterKey) {
    for (const m of getOpenRouterTtsModels()) {
      attempts.push({ kind: "openrouter", model: m });
    }
  }

  // Deduplicate attempts while preserving priority order
  const seen = new Set<string>();
  const uniqueAttempts = attempts.filter((a) => {
    const k = `${a.kind}:${a.model}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });

  let lastError = "TTS synthesis failed.";
  let fishAuthFailed = false;

  for (const attempt of uniqueAttempts) {
    signal?.throwIfAborted();
    if (attempt.kind === "fish" && (!fishKey || fishAuthFailed)) continue;
    if (attempt.kind === "openrouter" && !openRouterKey) continue;

    try {
      const result =
        attempt.kind === "fish"
          ? await callFishAudioDirect(speechText, attempt.model, fishKey!, signal)
          : await callOpenRouterTts(speechText, attempt.model, openRouterKey!, signal);

      if (result.ok) {
        stickyWinner = attempt;
        return {
          audioBuffer: result.audioBuffer,
          contentType: result.contentType,
          provider: result.provider,
        };
      }

      lastError = `HTTP ${result.status}: ${result.error}`;
      if (attempt.kind === "fish" && (result.status === 401 || result.status === 403)) {
        fishAuthFailed = true;
        if (stickyWinner?.kind === "fish") stickyWinner = null;
      }
    } catch (err) {
      lastError = err instanceof Error ? err.message : "TTS request timed out";
      if (stickyWinner?.kind === attempt.kind && stickyWinner.model === attempt.model) {
        stickyWinner = null;
      }
    }
  }

  throw new Error(lastError);
}
