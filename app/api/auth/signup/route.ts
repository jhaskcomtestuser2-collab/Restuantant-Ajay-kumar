import { NextResponse } from "next/server";
import { z } from "zod";
import { authErrorStatus, createStaffAccount, hasAnyStaffAccount, requireStaff, sessionCookie } from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

const schema = z.object({ email: z.string().email(), password: z.string().min(8), full_name: z.string().trim().min(2).max(100) });

export async function POST(request: Request) {
  try {
    const clientIp = getClientIp(request);
    const rateCheck = checkRateLimit(`signup_${clientIp}`, { limit: 5, windowMs: 300_000 });
    if (!rateCheck.success) {
      return NextResponse.json(
        { error: `Too many registration attempts. Please try again in ${rateCheck.retryAfterSeconds} seconds.` },
        { status: 429 }
      );
    }

    // Access control (BUG-008): If an admin/manager already exists, creating new accounts requires manager auth
    const staffExists = await hasAnyStaffAccount();
    if (staffExists) {
      await requireStaff(request, ["manager"]);
    }

    const parsed = schema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: "Valid email, password (8+ chars), and name are required" }, { status: 400 });
    const result = await createStaffAccount(parsed.data.email, parsed.data.password, parsed.data.full_name);
    const response = NextResponse.json({ success: true, ...result }, { status: 201 });
    response.headers.append("Set-Cookie", sessionCookie(result.access_token));
    return response;
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Unable to create account." }, { status: authErrorStatus(error, 500) });
  }
}
