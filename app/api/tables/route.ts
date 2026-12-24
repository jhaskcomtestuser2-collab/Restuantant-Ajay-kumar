import { NextResponse } from "next/server";
import { authErrorStatus, requireStaff } from "@/lib/auth";
import { createTable, getTables, getSettings, isRestaurantOpen } from "@/lib/mongo-store";

export async function GET(request: Request) {
  try {
    let isStaff = false;
    try {
      await requireStaff(request);
      isStaff = true;
    } catch {
      isStaff = false;
    }

    const tables = await getTables();
    if (isStaff) {
      const settings = await getSettings();
      const status = isRestaurantOpen(settings);
      return NextResponse.json({
        tables,
        ordering: { is_open: status.isOpen, closed_reason: status.reason, is_ordering_enabled: settings.is_ordering_enabled ?? true },
      });
    }

    // BUG-005 & BUG-019 Fix: Strip sensitive session data and customer phones for unauthenticated public requests
    const sanitizedTables = tables.map((t) => ({
      id: t.id,
      table_number: t.table_number,
      seating_capacity: t.seating_capacity,
      section: t.section,
      floor: t.floor,
      qr_token: t.qr_token,
      status: t.status,
      is_ordering_enabled: t.is_ordering_enabled,
      created_at: t.created_at,
    }));

    return NextResponse.json({ tables: sanitizedTables });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Failed to fetch tables" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    await requireStaff(request, ["manager"]);
    const body = await request.json();
    if (!String(body.table_number || "").trim()) return NextResponse.json({ error: "table_number is required" }, { status: 400 });
    const table = await createTable(String(body.table_number), Number(body.seating_capacity) || 4, body.section, body.floor);
    return NextResponse.json({ table }, { status: 201 });
  } catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : "Failed to create table" }, { status: authErrorStatus(error, 500) }); }
}
