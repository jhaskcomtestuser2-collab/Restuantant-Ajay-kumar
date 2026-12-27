import { createHmac, timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getSettings, isRestaurantOpen } from "@/lib/mongo-store";
import { sendWhatsAppTextMessage } from "@/lib/whatsapp";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface IncomingWhatsAppMessage {
  id?: string;
  from?: string;
  type?: string;
  text?: { body?: string };
  button?: { text?: string };
  interactive?: {
    button_reply?: { title?: string };
    list_reply?: { title?: string };
  };
}

interface WhatsAppWebhookPayload {
  entry?: Array<{
    changes?: Array<{
      value?: {
        messages?: IncomingWhatsAppMessage[];
      };
    }>;
  }>;
}

function verifyMetaSignature(rawBody: string, signatureHeader: string | null): boolean {
  const appSecret = process.env.WHATSAPP_APP_SECRET?.trim();
  if (!appSecret) return true;
  if (!signatureHeader || !signatureHeader.startsWith("sha256=")) return false;

  const expected = createHmac("sha256", appSecret).update(rawBody, "utf8").digest("hex");
  const received = signatureHeader.slice("sha256=".length).trim();
  if (expected.length !== received.length) return false;
  return timingSafeEqual(Buffer.from(expected, "utf8"), Buffer.from(received, "utf8"));
}

function extractMessageText(msg: IncomingWhatsAppMessage): string {
  return (
    msg.text?.body ||
    msg.button?.text ||
    msg.interactive?.button_reply?.title ||
    msg.interactive?.list_reply?.title ||
    ""
  ).trim();
}

function buildIcebreakerReply({
  incomingText,
  brand,
  baseUrl,
  address,
  phone,
  hours,
  openNote,
}: {
  incomingText: string;
  brand: string;
  baseUrl: string;
  address: string;
  phone: string;
  hours: string;
  openNote: string;
}): string {
  const q = incomingText.toLowerCase();

  if (/\b(menu|food|dish|dishes|eat|price|rate|khabar|khana)\b/.test(q)) {
    return `Welcome to ${brand}!\nBrowse our full menu & prices here: ${baseUrl}/menu\n\nReply with "book a table" or "location" if you need anything else.`;
  }

  if (/\b(book|table|reserve|reservation|party|event|prebook|seat)\b/.test(q)) {
    return `We'd love to host you at ${brand}!\nSubmit a table or party booking request at ${baseUrl}, or reply here with your preferred date, time, and number of guests.\nNeed quick help? Call ${phone}.`;
  }

  if (/\b(locat|address|where|direction|map|reach|timing|open|hours|kaha|kahan)\b/.test(q)) {
    return `${brand}\nAddress: ${address}\nHours: ${hours} (${openNote})\nPhone: ${phone}\nMenu: ${baseUrl}/menu`;
  }

  return `Hi from ${brand}! How can we help you today?\n• View Menu: ${baseUrl}/menu\n• Book a Table / Event: ${baseUrl}\n• Location: ${address}\n• Call: ${phone}`;
}

// Meta WhatsApp Webhook verification
export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const mode = searchParams.get("hub.mode");
  const token = searchParams.get("hub.verify_token");
  const challenge = searchParams.get("hub.challenge");

  const expectedToken =
    process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN?.trim() ||
    process.env.WHATSAPP_VERIFY_TOKEN?.trim() ||
    "zcafe_restaurant_webhook_token";

  if (mode === "subscribe" && token === expectedToken) {
    console.log("[WhatsApp Webhook] Verification successful!");
    return new NextResponse(challenge ?? "", {
      status: 200,
      headers: { "Content-Type": "text/plain" },
    });
  }

  console.warn("[WhatsApp Webhook] Verification failed. Received token:", token);
  return new NextResponse("Forbidden", { status: 403 });
}

// Meta WhatsApp Webhook incoming message & icebreaker auto-reply handler
export async function POST(request: NextRequest) {
  try {
    const rawBody = await request.text();
    if (!verifyMetaSignature(rawBody, request.headers.get("x-hub-signature-256"))) {
      return NextResponse.json({ error: "Invalid webhook signature" }, { status: 403 });
    }

    const body = JSON.parse(rawBody) as WhatsAppWebhookPayload;
    const incomingMessages: IncomingWhatsAppMessage[] = [];
    const seenIds = new Set<string>();

    for (const entry of body.entry ?? []) {
      for (const change of entry.changes ?? []) {
        for (const msg of change.value?.messages ?? []) {
          if (msg.id && seenIds.has(msg.id)) continue;
          if (msg.id) seenIds.add(msg.id);
          incomingMessages.push(msg);
        }
      }
    }

    // Status updates (sent/delivered/read) have no `messages`; acknowledge cleanly without replying
    if (incomingMessages.length === 0) {
      return NextResponse.json({ status: "EVENT_RECEIVED" }, { status: 200 });
    }

    const settings = await getSettings();
    const openStatus = isRestaurantOpen(settings);
    const baseUrl = (process.env.NEXT_PUBLIC_APP_URL?.trim() || "https://zcaferestro.in").replace(/\/$/, "");
    const brand = settings.name || settings.hotel_name || "Z Cafe & Restro";
    const fullAddress =
      [settings.address, settings.city, settings.state, settings.pincode].filter(Boolean).join(", ") ||
      "Beur Jail Road, Anisabad, Patna, Bihar 800002";
    const phone = settings.phone || "+91 8893011126";
    const hours = settings.opening_hours || "Open daily";
    const openNote = openStatus.isOpen ? "Currently Open" : openStatus.reason || "Currently Closed";

    for (const msg of incomingMessages) {
      const from = msg.from?.trim();
      const text = extractMessageText(msg);
      if (!from || !text) continue;

      const reply = buildIcebreakerReply({
        incomingText: text,
        brand,
        baseUrl,
        address: fullAddress,
        phone,
        hours,
        openNote,
      });

      try {
        await sendWhatsAppTextMessage(from, reply);
      } catch (replyError) {
        console.error("[WhatsApp Webhook Reply Error]:", replyError);
      }
    }

    // Always acknowledge receipt to Meta with 200 OK
    return NextResponse.json({ status: "EVENT_RECEIVED" }, { status: 200 });
  } catch (error) {
    console.error("[WhatsApp Webhook Error]:", error);
    return NextResponse.json({ error: "Failed to parse webhook" }, { status: 400 });
  }
}
