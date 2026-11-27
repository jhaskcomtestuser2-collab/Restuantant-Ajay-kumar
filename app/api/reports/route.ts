import { NextResponse } from "next/server";
import { authErrorStatus, requireStaff } from "@/lib/auth";
import { getReports } from "@/lib/mongo-store";
import { isDateRangePreset } from "@/lib/report-range";

export async function GET(request: Request) {
  try {
    await requireStaff(request, ["manager"]);
    const { searchParams } = new URL(request.url);
    const rawRange = searchParams.get("range");
    const range = isDateRangePreset(rawRange) ? rawRange : "today";
    const startDate = searchParams.get("start_date") || undefined;
    const endDate = searchParams.get("end_date") || undefined;
    return NextResponse.json({ reports: await getReports(range, { startDate, endDate }) });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to generate reports";
    const isValidation = /date/i.test(message) && !/auth|session/i.test(message);
    return NextResponse.json({ error: message }, { status: isValidation ? 400 : authErrorStatus(error, 500) });
  }
}
