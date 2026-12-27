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
        ...(caption?.trim() ? { caption: caption.trim() } : {}),
      },
    },
    "WhatsApp could not send the document message.",
  );
  return { message_id: messageId, simulated: false };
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
