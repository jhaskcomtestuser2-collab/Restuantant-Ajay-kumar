import { NextResponse } from "next/server";
import { z } from "zod";
import { authErrorStatus, loginStaff, sessionCookie } from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

const schema = z.object({ email: z.string().email(), password: z.string().min(8) });

export async function POST(request: Request) {
  try {
    const clientIp = getClientIp(request);
    const rateCheck = checkRateLimit(`login_${clientIp}`, { limit: 10, windowMs: 60_000 });
    if (!rateCheck.success) {
      return NextResponse.json(
        { error: `Too many login attempts. Please wait ${rateCheck.retryAfterSeconds} seconds before trying again.` },
        { status: 429 }
      );
    }

    const parsed = schema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: "Enter a valid email and a password with at least 8 characters." }, { status: 400 });
    const result = await loginStaff(parsed.data.email, parsed.data.password);
    const response = NextResponse.json({ success: true, ...result });
    response.headers.append("Set-Cookie", sessionCookie(result.access_token));
    return response;
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Login failed" }, { status: authErrorStatus(error, 500) });
  }
}
