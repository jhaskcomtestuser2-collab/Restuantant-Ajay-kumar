import { NextResponse } from "next/server";
import { authErrorStatus, requireStaff } from "@/lib/auth";
import { createCustomerOrder, getOrders } from "@/lib/mongo-store";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import type { OrderStatus } from "@/lib/types";
import { rangeFromSearchParams } from "@/lib/report-range";

export async function GET(request: Request) {
  try {
    // BUG-005 & BUG-018: Orders listing requires authenticated staff
    await requireStaff(request, ["manager", "kitchen"]);

    const { searchParams } = new URL(request.url);
    const limit = searchParams.get("limit") ? Number(searchParams.get("limit")) : undefined;
    const skip = searchParams.get("skip") ? Number(searchParams.get("skip")) : undefined;
    let range;
    try {
      range = rangeFromSearchParams(searchParams);
    } catch (error) {
      return NextResponse.json({ error: error instanceof Error ? error.message : "Invalid date range" }, { status: 400 });
    }

    return NextResponse.json({
      orders: await getOrders({
        status: (searchParams.get("status") || undefined) as OrderStatus | "active_kitchen" | "pending_approval" | undefined,
        table_id: searchParams.get("table_id") || undefined,
        session_id: searchParams.get("session_id") || undefined,
        limit,
        skip,
        from: range?.start?.toISOString(),
        to: range?.end?.toISOString(),
      }),
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to fetch orders" },
      { status: authErrorStatus(error, 500) },
    );
  }
}

export async function POST(request: Request) {
  try {
    // BUG-004: Rate limiting order submission (max 20 orders / minute per IP)
    const clientIp = getClientIp(request);
    const rateCheck = checkRateLimit(`order_${clientIp}`, { limit: 20, windowMs: 60_000 });
    if (!rateCheck.success) {
      return NextResponse.json(
        { error: `Too many order requests. Please wait ${rateCheck.retryAfterSeconds} seconds before submitting again.` },
        { status: 429 }
      );
    }

    const body = await request.json();
    if (!body.table_token || !Array.isArray(body.items) || !body.items.length) {
      return NextResponse.json(
        { error: "Table QR token and at least one cart item are required." },
        { status: 400 },
      );
    }

    const result = await createCustomerOrder(
      String(body.table_token),
      body.items,
      body.notes,
      body.customer_phone,
      body.customer_name,
      body.coupon_code,
    );
    if (!result.session) throw new Error("Unable to create dining session");

    return NextResponse.json({
      order: result.order,
      session: { id: result.session.id },
      table: { table_number: result.table.table_number },
      order_number: result.order.order_number,
      message: `Order #ORD-${result.order.order_number} placed successfully.`,
    }, { status: 201 });
  } catch (error) {
    console.error("[POST /api/orders error]:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to place order" },
      { status: 400 },
    );
  }
}
