import { NextResponse } from "next/server";
import { authErrorStatus, requireStaff } from "@/lib/auth";
import { getReports } from "@/lib/mongo-store";
export async function GET(request: Request) {
  try {
    await requireStaff(request, ["manager"]);
    const { searchParams } = new URL(request.url);
    const rawRange = searchParams.get("range");
    const range = rawRange === "week" || rawRange === "all" || rawRange === "custom" ? rawRange : "today";
    const startDate = searchParams.get("start_date") || undefined;
    const endDate = searchParams.get("end_date") || undefined;
    return NextResponse.json({ reports: await getReports(range, { startDate, endDate }) });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to generate reports" },
      { status: authErrorStatus(error, 500) }
    );
  }
}
