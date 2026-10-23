import { NextResponse } from "next/server";
import { z } from "zod";
import { authErrorStatus, resetStaffPasswordWithMasterPin } from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

const schema = z.object({
  email: z.string().email("Enter a valid email address."),
  master_pin: z.string().min(1, "Master Owner PIN / Security Key is required."),
  new_password: z.string().min(8, "Password must be at least 8 characters long."),
});

export async function POST(request: Request) {
  try {
    const clientIp = getClientIp(request);
    // Protect against brute force attacks on the master recovery PIN (5 attempts per minute)
    const rateCheck = checkRateLimit(`reset_pin_${clientIp}`, { limit: 5, windowMs: 60_000 });
    if (!rateCheck.success) {
      return NextResponse.json(
        { error: `Too many password reset attempts. Please wait ${rateCheck.retryAfterSeconds} seconds before trying again.` },
        { status: 429 }
      );
    }

    const body = await request.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0]?.message || "Invalid input data.";
      return NextResponse.json({ error: firstIssue }, { status: 400 });
    }

    const result = await resetStaffPasswordWithMasterPin(
      parsed.data.email,
      parsed.data.master_pin,
      parsed.data.new_password
    );

    return NextResponse.json({ success: true, ...result });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Password reset failed" },
      { status: authErrorStatus(error, 500) }
    );
  }
}
