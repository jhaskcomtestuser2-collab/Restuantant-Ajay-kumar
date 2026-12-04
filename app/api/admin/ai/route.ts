import { NextResponse } from "next/server";
import { z } from "zod";
import { answerAdminQuestion, getAiLivePulse } from "@/lib/ai-analyst";
import { enhanceWithOpenRouter } from "@/lib/ai-llm";
import { aiReadOnlyDb } from "@/lib/ai-readonly-db";
import { synthesizeSpeech } from "@/lib/ai-tts";
import { authErrorStatus, requireStaff } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const askSchema = z.object({
  question: z.string().trim().min(1, "Enter a question to analyze.").max(600, "Question must be 600 characters or fewer."),
  includeAudio: z.boolean().optional(),
  history: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().max(1000),
      }),
    )
    .max(10)
    .optional(),
});

export async function GET(request: Request) {
  try {
    await requireStaff(request, ["manager"]);
    const pulse = await getAiLivePulse(aiReadOnlyDb);
    return NextResponse.json({ success: true, pulse, readOnlyVerified: true });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to load AI live pulse" },
      { status: authErrorStatus(error, 500) },
    );
  }
}

export async function POST(request: Request) {
  const totalStart = Date.now();
  try {
    await requireStaff(request, ["manager"]);
    const body = await request.json();
    const parsed = askSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid question payload." },
        { status: 400 },
      );
    }

    const dbStart = Date.now();
    const dbResult = await answerAdminQuestion(parsed.data.question, aiReadOnlyDb);
    const dbMs = Date.now() - dbStart;

    const llmStart = Date.now();
    const enhanced = await enhanceWithOpenRouter(
      parsed.data.question,
      dbResult,
      parsed.data.history ?? [],
    );
    const llmMs = Date.now() - llmStart;

    let audioBase64: string | null = null;
    let audioMime: string | null = null;
    let ttsProvider: string | null = null;
    let ttsMs = 0;

    if (parsed.data.includeAudio && enhanced.answer) {
      const ttsStart = Date.now();
      try {
        const tts = await synthesizeSpeech(enhanced.answer);
        audioBase64 = tts.audioBuffer.toString("base64");
        audioMime = tts.contentType;
        ttsProvider = tts.provider;
      } catch {
        // Client falls back to browser speechSynthesis cleanly
      }
      ttsMs = Date.now() - ttsStart;
    }

    return NextResponse.json({
      success: true,
      ...dbResult,
      answer: enhanced.answer,
      followUpQuestions: enhanced.followUpQuestions,
      modelUsed: enhanced.modelUsed,
      audioBase64,
      audioMime,
      ttsProvider,
      timings: {
        dbMs,
        llmMs,
        ttsMs,
        totalMs: Date.now() - totalStart,
      },
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to analyze database question" },
      { status: authErrorStatus(error, 500) },
    );
  }
}
