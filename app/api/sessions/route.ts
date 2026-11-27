import { NextResponse } from "next/server";
import { authErrorStatus, requireStaff } from "@/lib/auth";
import { getSessions } from "@/lib/mongo-store";
import { rangeFromSearchParams } from "@/lib/report-range";

export async function GET(request: Request) {
  try {
    await requireStaff(request);
    const { searchParams } = new URL(request.url);
    let range;
    try {
      range = rangeFromSearchParams(searchParams);
    } catch (error) {
      return NextResponse.json({ error: error instanceof Error ? error.message : "Invalid date range" }, { status: 400 });
    }
    const limit = searchParams.get("limit") ? Number(searchParams.get("limit")) : 200;
    return NextResponse.json({ sessions: await getSessions(limit, { from: range?.start?.toISOString(), to: range?.end?.toISOString() }) });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Failed to fetch sessions" }, { status: authErrorStatus(error, 500) });
  }
}
