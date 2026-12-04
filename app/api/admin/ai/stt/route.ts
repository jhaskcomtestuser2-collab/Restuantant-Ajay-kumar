import { NextResponse } from "next/server";
import { authErrorStatus, requireStaff } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ALLOWED_FORMATS = new Set(["wav", "mp3", "m4a", "flac", "ogg", "webm", "aac"]);

function inferFormat(mimeType: string, filename: string): string {
  const ext = filename.split(".").pop()?.toLowerCase() || "";
  if (ALLOWED_FORMATS.has(ext)) return ext;
  const lower = mimeType.toLowerCase();
  if (lower.includes("wav")) return "wav";
  if (lower.includes("webm")) return "webm";
  if (lower.includes("ogg")) return "ogg";
  if (lower.includes("mp4") || lower.includes("m4a")) return "m4a";
  if (lower.includes("mpeg") || lower.includes("mp3")) return "mp3";
  return "webm";
}

export async function POST(request: Request) {
  try {
    await requireStaff(request, ["manager"]);

    const groqKey = process.env.GROQ_API_KEY?.trim();
    const openRouterKey = process.env.OPENROUTER_API_KEY?.trim();
    const fishKey = process.env.FISH_AUDIO_API_KEY?.trim();
    if (!groqKey && !openRouterKey && !fishKey) {
      return NextResponse.json(
        { error: "No cloud STT provider configured.", fallbackToBrowser: true },
        { status: 503 },
      );
    }

    const formData = await request.formData();
    const audio = formData.get("audio");
    const language = String(formData.get("language") || "").trim();
    if (!(audio instanceof File)) {
      return NextResponse.json({ error: "No audio recording provided." }, { status: 400 });
    }
    if (audio.size === 0) {
      return NextResponse.json({ error: "Recording was empty. Please speak clearly and try again." }, { status: 400 });
    }
    if (audio.size > 15 * 1024 * 1024) {
      return NextResponse.json({ error: "Audio recording is too large (max 15 MB)." }, { status: 413 });
    }

    const arrayBuffer = await audio.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const format = inferFormat(audio.type, audio.name);

    let lastStatus = 502;
    let lastError = "Speech transcription failed.";

    // 1. Optional Groq Whisper (fast free tier if GROQ_API_KEY is configured)
    if (groqKey) {
      try {
        const fd = new FormData();
        fd.append("file", new Blob([buffer], { type: audio.type || `audio/${format}` }), audio.name || `speech.${format}`);
        fd.append("model", "whisper-large-v3-turbo");
        if (language) fd.append("language", language.split("-")[0].toLowerCase());
        const res = await fetch("https://api.groq.com/openai/v1/audio/transcriptions", {
          method: "POST",
          headers: { Authorization: `Bearer ${groqKey}` },
          body: fd,
        });
        if (res.ok) {
          const data = (await res.json()) as { text?: string };
          const text = data.text?.trim() || "";
          if (text) return NextResponse.json({ success: true, text, provider: "groq:whisper-large-v3-turbo" });
        } else {
          lastStatus = res.status;
          lastError = await res.text().catch(() => `HTTP ${res.status}`);
        }
      } catch (err) {
        lastError = err instanceof Error ? err.message : "Groq STT failed";
      }
    }

    // 2. OpenRouter STT (fish-audio/transcribe-2-pro:free)
    if (openRouterKey) {
      const model = process.env.OPENROUTER_STT_MODEL?.trim() || "fish-audio/transcribe-2-pro:free";
      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 10000);
        const res = await fetch("https://openrouter.ai/api/v1/audio/transcriptions", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${openRouterKey}`,
            "Content-Type": "application/json",
            "HTTP-Referer": process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
            "X-Title": "Z Cafe & Restro Admin AI STT",
          },
          body: JSON.stringify({
            model,
            ...(language ? { language: language.split("-")[0].toLowerCase() } : {}),
            input_audio: {
              data: buffer.toString("base64"),
              format,
            },
          }),
          signal: controller.signal,
        });
        clearTimeout(timeout);

        if (res.ok) {
          const data = (await res.json()) as { text?: string };
          const text = data.text?.trim() || "";
          if (text) {
            return NextResponse.json({ success: true, text, provider: `openrouter:${model}` });
          }
          lastStatus = 422;
          lastError = "No speech detected in the recording.";
        } else {
          lastStatus = res.status;
          lastError = await res.text().catch(() => `HTTP ${res.status}`);
        }
      } catch (err) {
        lastError = err instanceof Error ? err.message : "OpenRouter STT connection failed";
      }
    }

    // 3. Fallback: Fish Audio Direct ASR (transcribe-1-pro)
    if (fishKey) {
      try {
        const fd = new FormData();
        fd.append("audio", new Blob([buffer], { type: audio.type || `audio/${format}` }), audio.name || `speech.${format}`);
        if (language) {
          fd.append("language", language.split("-")[0].toLowerCase());
        }

        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 10000);
        const res = await fetch("https://api.fish.audio/v1/asr", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${fishKey}`,
            model: "transcribe-1-pro",
          },
          body: fd,
          signal: controller.signal,
        });
        clearTimeout(timeout);

        if (res.ok) {
          const data = (await res.json()) as { text?: string };
          const text = data.text?.trim() || "";
          if (text) {
            return NextResponse.json({ success: true, text, provider: "fish-audio:transcribe-1-pro" });
          }
          lastStatus = 422;
          lastError = "No speech detected in the recording.";
        } else {
          lastStatus = res.status;
          lastError = await res.text().catch(() => `HTTP ${res.status}`);
        }
      } catch (err) {
        lastError = err instanceof Error ? err.message : "Fish Audio ASR connection failed";
      }
    }

    return NextResponse.json(
      {
        error: lastError || "Could not transcribe audio.",
        fallbackToBrowser: lastStatus === 402 || lastStatus === 401 || lastStatus === 403 || lastStatus === 503,
      },
      { status: lastStatus >= 400 && lastStatus < 600 ? lastStatus : 502 },
    );
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to transcribe speech" },
      { status: authErrorStatus(error, 500) },
    );
  }
}
