import type { Invoice, RestaurantSettings } from "@/lib/types";

const WHATSAPP_API_VERSION = "v23.0";

function requiredEnv(name: "WHATSAPP_ACCESS_TOKEN" | "WHATSAPP_PHONE_NUMBER_ID") {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`WhatsApp is not configured. Set ${name}.`);
  return value;
}

function formatAmount(value: number) {
  return new Intl.NumberFormat("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value);
}

function isWhatsAppTestMode() {
  return (
    process.env.WHATSAPP_TEST_MODE === "true" ||
    process.env.WHATSAPP_ACCESS_TOKEN === "test" ||
    Boolean(process.env.WHATSAPP_ACCESS_TOKEN?.startsWith("test_"))
  );
}

function getValidatedMessagingAccountId() {
  const messagingAccountId = process.env.WHATSAPP_MESSAGING_ACCOUNT_ID?.trim();
  if (messagingAccountId && !/^\d+$/.test(messagingAccountId)) {
    throw new Error("Set WHATSAPP_MESSAGING_ACCOUNT_ID to the numeric Messaging Account ID from Meta.");
  }
  return messagingAccountId;
}

function normalizeWhatsAppPhone(rawPhone: string) {
  const phone = rawPhone.replace(/\D/g, "");
  if (!/^[1-9]\d{9,14}$/.test(phone)) throw new Error("Enter a valid WhatsApp phone number.");
  return phone;
}

async function postWhatsAppMessage(payload: Record<string, unknown>, fallbackError: string) {
  const accessToken = requiredEnv("WHATSAPP_ACCESS_TOKEN");
  const phoneNumberId = requiredEnv("WHATSAPP_PHONE_NUMBER_ID");
  const messagingAccountId = getValidatedMessagingAccountId();

  const response = await fetch(`https://graph.facebook.com/${WHATSAPP_API_VERSION}/${phoneNumberId}/messages`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      ...(messagingAccountId ? { messaging_account_id: messagingAccountId } : {}),
      ...payload,
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });

  const data = (await response.json().catch(() => null)) as
    | { messages?: { id?: string }[]; error?: { code?: number; message?: string } }
    | null;
  if (!response.ok && data?.error?.code === 10 && data.error.message?.includes("Paid Message Account")) {
    throw new Error("Meta denied access to the WhatsApp Messaging account (#10). In Meta Business Settings, give the system user access to the Messaging account that owns the bill template and set WHATSAPP_MESSAGING_ACCOUNT_ID to that account’s ID.");
  }
  if (!response.ok) throw new Error(data?.error?.message || fallbackError);
  const messageId = data?.messages?.[0]?.id;
  if (!messageId) throw new Error("WhatsApp did not return a message ID. Check the recipient before retrying.");
  return messageId;
}

/** Sends a plain-text WhatsApp reply inside an open 24h customer service window. */
export async function sendWhatsAppTextMessage(to: string, body: string) {
  const phone = normalizeWhatsAppPhone(to);
  const textBody = body.trim();
  if (!textBody) throw new Error("WhatsApp message body cannot be empty.");

  if (isWhatsAppTestMode()) {
    return { message_id: `test_reply_${Date.now()}`, simulated: true };
  }

  const messageId = await postWhatsAppMessage(
    {
      recipient_type: "individual",
      to: phone,
      type: "text",
      text: { preview_url: true, body: textBody },
    },
    "WhatsApp could not send the reply message.",
  );
  return { message_id: messageId, simulated: false };
}

/** Sends a PDF or document link inside an open 24h WhatsApp customer service window. */
export async function sendWhatsAppDocumentMessage({
  to,
  documentUrl,
  filename,
  caption,
}: {
  to: string;
  documentUrl: string;
  filename: string;
  caption?: string;
}) {
  const phone = normalizeWhatsAppPhone(to);
  const link = documentUrl.trim();
  if (!link) throw new Error("Document URL cannot be empty.");

  if (isWhatsAppTestMode()) {
    return { message_id: `test_doc_${Date.now()}`, simulated: true };
  }

  const messageId = await postWhatsAppMessage(
    {
      recipient_type: "individual",
      to: phone,
      type: "document",
      document: {
        link,
        filename,
        ...(caption?.trim() ? { caption: caption.trim().slice(0, 1024) } : {}),
      },
    },
    "WhatsApp could not send the document message.",
  );
  return { message_id: messageId, simulated: false };
}

export interface WhatsAppReplyButton {
  id: string;
  title: string;
}

export interface WhatsAppListSection {
  title: string;
  rows: { id: string; title: string; description?: string }[];
}

/** Sends a structured WhatsApp card with up to 3 quick-reply buttons. */
export async function sendWhatsAppInteractiveButtons({
  to,
  header,
  body,
  footer,
  buttons,
}: {
  to: string;
  header?: string;
  body: string;
  footer?: string;
  buttons: WhatsAppReplyButton[];
}) {
  const phone = normalizeWhatsAppPhone(to);
  const cleanBody = body.trim().slice(0, 1024);
  if (!cleanBody) throw new Error("Interactive body cannot be empty.");

  const safeButtons = buttons.slice(0, 3).map((b) => ({
    type: "reply" as const,
    reply: {
      id: b.id.trim().slice(0, 256),
      title: b.title.trim().slice(0, 20),
    },
  }));
  if (safeButtons.length === 0) {
    return sendWhatsAppTextMessage(phone, cleanBody);
  }

  if (isWhatsAppTestMode()) {
    return { message_id: `test_btn_${Date.now()}`, simulated: true };
  }

  const interactive: Record<string, unknown> = {
    type: "button",
    body: { text: cleanBody },
    action: { buttons: safeButtons },
  };
  if (header?.trim()) interactive.header = { type: "text", text: header.trim().slice(0, 60) };
  if (footer?.trim()) interactive.footer = { type: "text", text: footer.trim().slice(0, 60) };

  const messageId = await postWhatsAppMessage(
    {
      recipient_type: "individual",
      to: phone,
      type: "interactive",
      interactive,
    },
    "WhatsApp could not send the interactive button message.",
  );
  return { message_id: messageId, simulated: false };
}

/** Sends a native WhatsApp interactive menu list (bottom-sheet picker, up to 10 rows). */
export async function sendWhatsAppInteractiveList({
  to,
  header,
  body,
  footer,
  buttonLabel,
  sections,
}: {
  to: string;
  header?: string;
  body: string;
  footer?: string;
  buttonLabel: string;
  sections: WhatsAppListSection[];
}) {
  const phone = normalizeWhatsAppPhone(to);
  const cleanBody = body.trim().slice(0, 1024);
  if (!cleanBody) throw new Error("Interactive list body cannot be empty.");

  const safeSections = sections
    .map((sec) => ({
      title: sec.title.trim().slice(0, 24),
      rows: sec.rows.slice(0, 10).map((r) => ({
        id: r.id.trim().slice(0, 256),
        title: r.title.trim().slice(0, 24),
        ...(r.description?.trim() ? { description: r.description.trim().slice(0, 72) } : {}),
      })),
    }))
    .filter((sec) => sec.rows.length > 0);

  if (isWhatsAppTestMode()) {
    return { message_id: `test_list_${Date.now()}`, simulated: true };
  }

  const interactive: Record<string, unknown> = {
    type: "list",
    body: { text: cleanBody },
    action: {
      button: buttonLabel.trim().slice(0, 20) || "View Options",
      sections: safeSections,
    },
  };
  if (header?.trim()) interactive.header = { type: "text", text: header.trim().slice(0, 60) };
  if (footer?.trim()) interactive.footer = { type: "text", text: footer.trim().slice(0, 60) };

  const messageId = await postWhatsAppMessage(
    {
      recipient_type: "individual",
      to: phone,
      type: "interactive",
      interactive,
    },
    "WhatsApp could not send the interactive list message.",
  );
  return { message_id: messageId, simulated: false };
}

/** Marks an incoming customer message as read (blue double-check) on WhatsApp. */
export async function markWhatsAppMessageRead(messageId: string) {
  if (!messageId || isWhatsAppTestMode()) return;
  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN?.trim();
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
  if (!accessToken || !phoneNumberId) return;

  await fetch(`https://graph.facebook.com/${WHATSAPP_API_VERSION}/${phoneNumberId}/messages`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      status: "read",
      message_id: messageId,
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(4_000),
  }).catch(() => undefined);
}

export async function sendInvoiceWhatsAppTemplate({
  invoice,
  customerPhone,
  customerName,
  settings,
}: {
  invoice: Invoice;
  customerPhone: string;
  customerName?: string;
  settings: RestaurantSettings;
}) {
  const publicToken = invoice.public_token;
  if (!publicToken) throw new Error("This invoice does not have a public bill link.");
  const phone = normalizeWhatsAppPhone(customerPhone);

  // Test mode support: allows testing bills without real Meta credentials
  if (isWhatsAppTestMode()) {
    return { message_id: `test_simulated_${Date.now()}`, simulated: true };
  }

  const templateName = process.env.WHATSAPP_BILL_TEMPLATE_NAME?.trim() || "bill_template";
  const templateLanguage = process.env.WHATSAPP_BILL_TEMPLATE_LANGUAGE?.trim() || "en";

  const messageId = await postWhatsAppMessage(
    {
      to: phone,
      type: "template",
      template: {
        name: templateName,
        language: { code: templateLanguage },
        components: [
          {
            type: "body",
            parameters: [
              { type: "text", text: customerName?.trim() || "Customer" },
              { type: "text", text: settings.name || settings.hotel_name || "our restaurant" },
              { type: "text", text: invoice.invoice_number },
              { type: "text", text: formatAmount(invoice.grand_total) },
            ],
          },
          {
            type: "button",
            sub_type: "url",
            index: "0",
            parameters: [{ type: "text", text: publicToken }],
          },
        ],
      },
    },
    "WhatsApp could not accept the bill message.",
  );
  return { message_id: messageId, simulated: false };
}
