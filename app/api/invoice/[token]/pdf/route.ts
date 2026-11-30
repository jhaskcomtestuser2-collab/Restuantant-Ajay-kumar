import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import { generateInvoicePDF } from "@/lib/invoice-pdf";
import { getInvoiceByPublicToken } from "@/lib/mongo-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

let cachedLogoDataUrl: string | null | undefined;

function getBrandLogoDataUrl(): string | null {
  if (cachedLogoDataUrl !== undefined) return cachedLogoDataUrl;
  try {
    const logoPath = path.join(process.cwd(), "public", "z-cafe-mark.png");
    if (fs.existsSync(logoPath)) {
      const base64 = fs.readFileSync(logoPath).toString("base64");
      cachedLogoDataUrl = `data:image/png;base64,${base64}`;
      return cachedLogoDataUrl;
    }
  } catch {
    // Fallback to vector medallion in generateInvoicePDF
  }
  cachedLogoDataUrl = null;
  return null;
}

export async function GET(
  request: Request,
  context: { params: Promise<{ token: string }> },
) {
  const { token } = await context.params;
  const result = await getInvoiceByPublicToken(token);
  if (!result) {
    return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
  }

  const { invoice, settings, payment } = result;
  const doc = generateInvoicePDF(invoice, settings, {
    logoDataUrl: getBrandLogoDataUrl(),
    paymentMethod: payment?.method ?? null,
  });

  const pdfBuffer = Buffer.from(doc.output("arraybuffer"));
  const url = new URL(request.url);
  const download = url.searchParams.get("download") === "1";
  const safeNumber = invoice.invoice_number.replace(/[^A-Za-z0-9_-]+/g, "-");

  return new Response(pdfBuffer, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename="Z-Cafe-${safeNumber}.pdf"`,
      "Cache-Control": "no-store",
    },
  });
}
