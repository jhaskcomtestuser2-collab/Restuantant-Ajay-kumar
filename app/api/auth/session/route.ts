import { NextResponse } from "next/server";
import { AuthError, requireStaff } from "@/lib/auth";

export async function GET(request: Request) {
  try {
    const { user, profile } = await requireStaff(request);
    return NextResponse.json({ authenticated: true, user, profile });
  } catch (error) {
    return NextResponse.json({ authenticated: false, error: error instanceof Error ? error.message : "Unable to verify session" }, { status: error instanceof AuthError ? error.status : 500 });
  }
}
