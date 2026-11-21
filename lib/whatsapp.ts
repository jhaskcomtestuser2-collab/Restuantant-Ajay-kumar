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
  const publicToken = (invoice as { public_token?: string }).public_token || invoice.id;
  if (!publicToken) throw new Error("This invoice does not have a public bill link. Regenerate the bill and try again.");

  // Test mode support: allows testing bills without real Meta credentials
  if (process.env.WHATSAPP_TEST_MODE === "true" || process.env.WHATSAPP_ACCESS_TOKEN === "test" || process.env.WHATSAPP_ACCESS_TOKEN?.startsWith("test_")) {
    console.log(`[WhatsApp Test Mode] Simulated sending bill #${invoice.invoice_number} to ${customerPhone}`);
    return { message_id: `test_simulated_${Date.now()}` };
  }

  const accessToken = requiredEnv("WHATSAPP_ACCESS_TOKEN");
  const phoneNumberId = requiredEnv("WHATSAPP_PHONE_NUMBER_ID");
  const templateName = process.env.WHATSAPP_BILL_TEMPLATE_NAME?.trim() || "bill_template";
  const phone = customerPhone.replace(/\D/g, "");
  if (phone.length < 10 || phone.length > 15) throw new Error("Enter a valid WhatsApp phone number.");

  const response = await fetch(`https://graph.facebook.com/${WHATSAPP_API_VERSION}/${phoneNumberId}/messages`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      to: phone,
      type: "template",
      template: {
        name: templateName,
        language: { code: "en" },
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
    }),
    cache: "no-store",
  });

  const data = await response.json().catch(() => null) as { messages?: { id?: string }[]; error?: { message?: string } } | null;
  if (!response.ok) throw new Error(data?.error?.message || "WhatsApp could not accept the bill message.");
  return { message_id: data?.messages?.[0]?.id };
}
