import { createHmac, timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  markWhatsAppMessageRead,
  sendWhatsAppDocumentMessage,
  sendWhatsAppInteractiveButtons,
  sendWhatsAppInteractiveList,
  sendWhatsAppTextMessage,
} from "@/lib/whatsapp";
import { buildFaqWhatsAppReply, loadLiveFaqContext } from "@/lib/whatsapp-faq";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface IncomingWhatsAppMessage {
  id?: string;
  from?: string;
  type?: string;
  text?: { body?: string };
  button?: { text?: string };
  interactive?: {
    button_reply?: { id?: string; title?: string };
    list_reply?: { id?: string; title?: string };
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

function extractIncomingInput(msg: IncomingWhatsAppMessage) {
  const interactiveId =
    msg.interactive?.button_reply?.id ||
    msg.interactive?.list_reply?.id ||
    undefined;
  const text = (
    msg.text?.body ||
    msg.button?.text ||
    msg.interactive?.button_reply?.title ||
    msg.interactive?.list_reply?.title ||
    ""
  ).trim();
  return { text, interactiveId };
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

// Meta WhatsApp Webhook incoming message interactive UI & Menu PDF auto-reply handler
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

    const faqContext = await loadLiveFaqContext(request.url);

    for (const msg of incomingMessages) {
      const from = msg.from?.trim();
      const { text, interactiveId } = extractIncomingInput(msg);
      if (!from || (!text && !interactiveId)) continue;

      // Mark message read immediately (best-effort)
      if (msg.id) {
        void markWhatsAppMessageRead(msg.id);
      }

      const outcome = buildFaqWhatsAppReply(text, faqContext, interactiveId);

      try {
        if (outcome.sendMenuPdf) {
          try {
            await sendWhatsAppDocumentMessage({
              to: from,
              documentUrl: outcome.menuPdfUrl,
              filename: "Z-Cafe-Restro-Menu.pdf",
              caption: outcome.menuPdfCaption,
            });
          } catch (docError) {
            console.error("[WhatsApp Menu PDF Send Error]:", docError);
            await sendWhatsAppTextMessage(
              from,
              `${outcome.menuPdfCaption}\nDownload Menu PDF: ${outcome.menuPdfUrl}`,
            );
          }
        }

        if (outcome.listMenu) {
          try {
            await sendWhatsAppInteractiveList({
              to: from,
              ...outcome.listMenu,
            });
          } catch (listError) {
            console.error("[WhatsApp Interactive List Error]:", listError);
            await sendWhatsAppTextMessage(from, outcome.fallbackText);
          }
        } else if (outcome.card) {
          try {
            await sendWhatsAppInteractiveButtons({
              to: from,
              ...outcome.card,
            });
          } catch (cardError) {
            console.error("[WhatsApp Interactive Card Error]:", cardError);
            await sendWhatsAppTextMessage(from, outcome.fallbackText);
          }
        }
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
