import { NextResponse } from "next/server";
import { getTableByToken, quoteCoupon } from "@/lib/mongo-store";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const tableToken = String(body.table_token ?? "").trim();
    const code = String(body.code ?? "").trim();
    if (!tableToken || !code) {
      return NextResponse.json({ error: "Table QR token and coupon code are required." }, { status: 400 });
    }

    const table = await getTableByToken(tableToken);
    if (!table) {
      return NextResponse.json({ error: "Invalid or expired table QR token." }, { status: 404 });
    }

    const { coupon, discount } = await quoteCoupon(code, body.subtotal, body.customer_phone);
    return NextResponse.json({
      coupon: {
        code: coupon.code,
        title: coupon.title,
      },
      discount,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unable to validate coupon." },
      { status: 400 },
    );
  }
}
