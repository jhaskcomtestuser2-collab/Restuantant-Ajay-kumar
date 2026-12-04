import { NextResponse } from "next/server";
import { z } from "zod";
import { synthesizeSpeech } from "@/lib/ai-tts";
import { authErrorStatus, requireStaff } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ttsSchema = z.object({
  text: z.string().trim().min(1).max(1500),
});

export async function POST(request: Request) {
  try {
    await requireStaff(request, ["manager"]);
    const body = await request.json();
    const parsed = ttsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid TTS text." }, { status: 400 });
    }

    const { audioBuffer, contentType, provider } = await synthesizeSpeech(parsed.data.text, request.signal);
    return new Response(new Uint8Array(audioBuffer), {
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "no-store",
        "X-TTS-Provider": provider,
      },
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to synthesize speech" },
      { status: authErrorStatus(error, 502) },
    );
  }
}
