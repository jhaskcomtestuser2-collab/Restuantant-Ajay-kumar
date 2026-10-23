import { NextResponse } from "next/server";
import { authErrorStatus, requireStaff } from "@/lib/auth";
import { createCoupon, getCoupons, updateCouponStatus, deleteCoupon } from "@/lib/mongo-store";

export async function GET(request: Request) {
  try {
    await requireStaff(request, ["manager"]);
    return NextResponse.json({ coupons: await getCoupons(new URL(request.url).searchParams.get("status") || undefined) });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Failed to fetch coupons" }, { status: authErrorStatus(error, 500) });
  }
}

export async function POST(request: Request) {
  try {
    await requireStaff(request, ["manager"]);
    const body = await request.json();
    if (!body.title || !["percentage", "fixed"].includes(body.discount_type)) {
      return NextResponse.json({ error: "Coupon title and discount type are required." }, { status: 400 });
    }
    return NextResponse.json({
      coupon: await createCoupon({
        code: body.code ? String(body.code) : undefined,
        title: String(body.title),
        discount_type: body.discount_type,
        discount_value: Number(body.discount_value),
        minimum_order_value: Number(body.minimum_order_value) || 0,
        max_discount_amount: body.max_discount_amount ? Number(body.max_discount_amount) : undefined,
        max_uses: body.max_uses ? Number(body.max_uses) : undefined,
        expires_at: body.expires_at || undefined,
        customer_phone: body.customer_phone || undefined,
      }),
    }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Failed to create coupon" }, { status: authErrorStatus(error, 400) });
  }
}

export async function PATCH(request: Request) {
  try {
    await requireStaff(request, ["manager"]);
    const body = await request.json();
    if (!body.id || !["active", "disabled"].includes(body.status)) {
      return NextResponse.json({ error: "Coupon id and valid status are required." }, { status: 400 });
    }
    return NextResponse.json({ coupon: await updateCouponStatus(String(body.id), body.status) });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Failed to update coupon" }, { status: authErrorStatus(error, 400) });
  }
}

export async function DELETE(request: Request) {
  try {
    await requireStaff(request, ["manager"]);
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    if (!id) return NextResponse.json({ error: "Coupon id is required." }, { status: 400 });
    await deleteCoupon(id);
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Failed to delete coupon" }, { status: authErrorStatus(error, 400) });
  }
}
