import { NextResponse } from "next/server";
import { authErrorStatus, requireStaff } from "@/lib/auth";
import { getBillingHealth } from "@/lib/mongo-store";

// Read-only: lists bills whose payment does not match the total and tables left open too long.
export async function GET(request: Request) {
  try {
    await requireStaff(request, ["manager"]);
    const { searchParams } = new URL(request.url);
    const hours = Math.max(1, Math.min(48, Number(searchParams.get("hours")) || 4));
    return NextResponse.json({ health: await getBillingHealth(hours) });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Failed to check billing" }, { status: authErrorStatus(error, 500) });
  }
}
