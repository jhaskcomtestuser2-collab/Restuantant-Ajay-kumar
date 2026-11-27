import { NextResponse } from "next/server";
import { authErrorStatus, requireStaff } from "@/lib/auth";
import { attachInvoiceUrl, closeUnbillableSession, generateBill, getSessionDetails, getSettings, settlePayment, updateSessionCustomerPhone } from "@/lib/mongo-store";
import { sendInvoiceWhatsAppTemplate } from "@/lib/whatsapp";
import type { PaymentMethod } from "@/lib/types";

async function sendBill(sessionId: string) {
  const detail = await getSessionDetails(sessionId);
  if (!detail?.invoice) throw new Error("Generate the bill before sending it on WhatsApp.");
  if (!detail.customer_phone) throw new Error("Enter the customer's WhatsApp number first.");
  const result = await sendInvoiceWhatsAppTemplate({
    invoice: detail.invoice,
    customerPhone: detail.customer_phone,
    customerName: detail.customer_name,
    settings: await getSettings(),
  });
  return { success: true, ...result };
}

export async function POST(request: Request) {
  try {
    const staff = await requireStaff(request, ["manager"]);
    const actor = { id: staff.user.id, name: staff.profile.full_name || staff.user.email };
    const body = await request.json();
    const sessionId = String(body.session_id || "");
    if (body.action === "attach" && body.invoice_id && body.pdf_url) {
      return NextResponse.json({ invoice: await attachInvoiceUrl(String(body.invoice_id), String(body.pdf_url)) });
    }
    if (!sessionId) return NextResponse.json({ error: "session_id is required" }, { status: 400 });
    if (body.customer_phone) await updateSessionCustomerPhone(sessionId, body.customer_phone);
    const discount = Number(body.discount) || 0;
    if (body.action === "generate") return NextResponse.json(await generateBill(sessionId, discount, body.pdf_url, actor));
    if (body.action === "send_whatsapp") return NextResponse.json({ whatsapp: await sendBill(sessionId) });
    if (body.action === "close_unbillable") return NextResponse.json({ success: true, message: "Empty or rejected-only session closed. Table is now available.", ...(await closeUnbillableSession(sessionId)) });
    if (body.action !== "pay" && body.action !== undefined) return NextResponse.json({ error: "Invalid billing action." }, { status: 400 });
    const method = body.method as PaymentMethod;
    if (!["cash", "upi", "card"].includes(method)) return NextResponse.json({ error: "Invalid payment method." }, { status: 400 });
    const settlement = await settlePayment(sessionId, method, discount, body.pdf_url, actor);
    let whatsapp: { success: boolean; message_id?: string; error?: string } | undefined;
    if (body.send_whatsapp_bill) {
      try {
        whatsapp = await sendBill(sessionId);
      } catch (error) {
        whatsapp = { success: false, error: error instanceof Error ? error.message : "Bill was paid, but WhatsApp delivery could not start." };
      }
    }
    return NextResponse.json({
      success: true,
      message: "Payment marked as completed. Session closed and table is now available.",
      ...settlement,
      whatsapp,
    });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Failed to process billing" }, { status: authErrorStatus(error, 400) });
  }
}
