import { NextResponse } from "next/server";
import { getNewYearOffers, getSettings, getTableByToken, getOrders, isRestaurantOpen, getServiceRequests } from "@/lib/mongo-store";

export async function GET(_request: Request, context: { params: Promise<{ token: string }> }) {
  try {
    const { token } = await context.params;
    const table = await getTableByToken(token);
    if (!table) return NextResponse.json({ error: "Table not found" }, { status: 404 });
    const settings = await getSettings();
    const openStatus = isRestaurantOpen(settings);
    const [activeOrders, serviceRequests, offers] = await Promise.all([
      table.active_session ? getOrders({ session_id: table.active_session.id }) : [],
      getServiceRequests({ table_id: table.id, status: "active" }),
      getNewYearOffers().catch(() => []),
    ]);

    return NextResponse.json({
      table,
      settings: {
        name: settings.name,
        tagline: settings.tagline,
        logo: settings.logo,
        currency: settings.currency,
        address: settings.address,
        phone: settings.phone,
        opening_hours: openStatus.hours ?? settings.opening_hours,
        opening_time: settings.opening_time,
        closing_time: settings.closing_time,
        is_ordering_enabled: settings.is_ordering_enabled ?? true,
        closed_message: settings.closed_message,
        tax_percentage: settings.tax_percentage ?? 5,
        is_open: openStatus.isOpen && table.is_ordering_enabled !== false,
        closed_reason: table.is_ordering_enabled === false ? `Online QR ordering for ${table.table_number} is currently paused by management.` : openStatus.reason,
        upi_id: settings.upi_id || "zcafe@upi",
        kitchen_rush_mode: settings.kitchen_rush_mode || "normal",
        rush_prep_time_minutes: settings.rush_prep_time_minutes || 15,
      },
      offers,
      activeOrders,
      serviceRequests,
    });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Failed to load table" }, { status: 500 });
  }
}
