import { NextResponse } from "next/server";
import { authErrorStatus, requireStaff } from "@/lib/auth";
import { getSettings, isRestaurantOpen, updateSettings } from "@/lib/mongo-store";
export async function GET(request: Request) {
  try {
    let isStaff = false;
    try {
      await requireStaff(request);
      isStaff = true;
    } catch {
      isStaff = false;
    }

    const settings = await getSettings();
    const openStatus = isRestaurantOpen(settings);
    const settingsWithStatus = {
      ...settings,
      is_open: openStatus.isOpen,
      closed_reason: openStatus.reason,
    };
    if (isStaff) {
      return NextResponse.json({ settings: settingsWithStatus });
    }

    // BUG-005 & BUG-027 Fix: Strip sensitive business data for unauthenticated public requests
    const publicSettings = {
      id: settings.id,
      name: settings.name,
      hotel_name: settings.hotel_name,
      tagline: settings.tagline,
      logo: settings.logo,
      address: settings.address,
      phone: settings.phone,
      opening_hours: settings.opening_hours,
      opening_time: settings.opening_time,
      closing_time: settings.closing_time,
      is_open: openStatus.isOpen,
      closed_reason: openStatus.reason,
      is_ordering_enabled: settings.is_ordering_enabled,
      closed_message: settings.closed_message,
      currency: settings.currency,
      upi_id: settings.upi_id,
      tax_percentage: settings.tax_percentage,
      service_charge_percentage: settings.service_charge_percentage,
      updated_at: settings.updated_at,
    };

    return NextResponse.json({ settings: publicSettings });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Failed to fetch settings" }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    await requireStaff(request, ["manager", "kitchen"]);
    const settings = await updateSettings(await request.json());
    const status = isRestaurantOpen(settings);
    return NextResponse.json({
      settings: { ...settings, is_open: status.isOpen, closed_reason: status.reason },
      message: "Restaurant settings saved successfully.",
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to update settings" },
      { status: authErrorStatus(error, 400) }
    );
  }
}
