import { jsPDF } from "jspdf";
import type { Invoice, RestaurantSettings } from "./types";

export interface InvoicePdfOptions {
  logoDataUrl?: string | null;
  paymentMethod?: string | null;
}

const BRAND_NAME = "Z CAFE & RESTRO";
const BRAND_TAGLINE = "GOOD FOOD  •  GREAT VIBES  •  TOGETHER";

function formatRs(value: number): string {
  return `Rs. ${Number(value || 0).toFixed(2)}`;
}

export function generateInvoicePDF(
  inv: Invoice,
  settings?: RestaurantSettings | null,
  options?: InvoicePdfOptions,
): jsPDF {
  const doc = new jsPDF({
    unit: "mm",
    format: "a5",
    orientation: "portrait",
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 11;
  const contentWidth = pageWidth - margin * 2;
  let y = 10;

  // --- MANDATORY Z CAFE & RESTRO BRAND HEADER ---
  doc.setFillColor(20, 18, 16); // Charcoal #141210
  doc.roundedRect(margin, y, contentWidth, 23, 2.5, 2.5, "F");
  doc.setFillColor(255, 122, 0); // Brand Orange #ff7a00
  doc.rect(margin, y, contentWidth, 2.2, "F");

  const logoSize = 14;
  const logoX = margin + 4;
  const logoY = y + 5.2;

  if (options?.logoDataUrl) {
    try {
      const imgFormat = options.logoDataUrl.startsWith("data:image/jpeg") ? "JPEG" : "PNG";
      doc.setFillColor(212, 175, 55); // Gold ring
      doc.roundedRect(logoX - 0.5, logoY - 0.5, logoSize + 1, logoSize + 1, 2, 2, "F");
      doc.addImage(options.logoDataUrl, imgFormat, logoX, logoY, logoSize, logoSize);
    } catch {
      drawFallbackMedallion(doc, logoX, logoY, logoSize);
    }
  } else {
    drawFallbackMedallion(doc, logoX, logoY, logoSize);
  }

  const textCenterX = margin + logoSize + 8 + (contentWidth - logoSize - 10) / 2;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14.5);
  doc.setTextColor(255, 255, 255);
  doc.text(BRAND_NAME, textCenterX, y + 10.2, { align: "center" });

  doc.setFont("helvetica", "bold");
  doc.setFontSize(6.8);
  doc.setTextColor(245, 196, 81); // Warm gold
  doc.text(BRAND_TAGLINE, textCenterX, y + 15.2, { align: "center" });

  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.setTextColor(255, 146, 51);
  doc.text("TAX INVOICE  /  CUSTOMER BILL", textCenterX, y + 19.8, { align: "center" });

  y += 26.5;

  // Address & GSTIN
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.2);
  doc.setTextColor(87, 83, 78);
  const address = settings?.address || "First Floor, Z CAFE & RESTRO, Beur Jail Road, Anisabad, Patna, Bihar 800002";
  const addressLines = doc.splitTextToSize(address, contentWidth - 6);
  doc.text(addressLines, pageWidth / 2, y, { align: "center" });
  y += addressLines.length * 3.4 + 0.8;

  const gstin = settings?.gst_number || "10KZPPK2402C1ZU";
  const phone = settings?.phone || "+91 88093 61802";
  const email = settings?.email || "contact@zcaferestro.in";
  doc.text(`Phone: ${phone}  |  Email: ${email}  |  GSTIN: ${gstin}`, pageWidth / 2, y, { align: "center" });
  y += 3.8;

  doc.setDrawColor(214, 211, 209);
  doc.setLineDashPattern([1, 1], 0);
  doc.line(margin, y, margin + contentWidth, y);
  doc.setLineDashPattern([], 0);
  y += 4;

  // --- INVOICE & TABLE METADATA ---
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(margin, y, contentWidth, 13.5, 2, 2, "F");
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(margin, y, contentWidth, 13.5, 2, 2, "S");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.8);
  doc.setTextColor(30, 41, 59);

  doc.text("Invoice No:", margin + 3, y + 5);
  doc.setFont("helvetica", "normal");
  doc.text(`${inv.invoice_number}`, margin + 22, y + 5);

  doc.setFont("helvetica", "bold");
  doc.text("Table:", margin + 3, y + 10);
  doc.setFont("helvetica", "normal");
  doc.text(`${inv.table_number || "Dining Table"}`, margin + 22, y + 10);

  const dateStr = inv.generated_at
    ? new Date(inv.generated_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })
    : new Date().toLocaleString("en-IN");
  const rightColX = margin + contentWidth / 2 + 4;
  doc.setFont("helvetica", "bold");
  doc.text("Date:", rightColX, y + 5);
  doc.setFont("helvetica", "normal");
  doc.text(`${dateStr}`, rightColX + 12, y + 5);

  doc.setFont("helvetica", "bold");
  doc.text("Session:", rightColX, y + 10);
  doc.setFont("helvetica", "normal");
  doc.text(`TS-${inv.session_id ? inv.session_id.slice(-6).toUpperCase() : "1"}`, rightColX + 15, y + 10);

  y += 17;

  // --- ITEMS TABLE HEADER ---
  const colX = {
    item: margin + 3,
    qty: margin + contentWidth - 46,
    rate: margin + contentWidth - 26,
    total: margin + contentWidth - 3,
  };

  doc.setFillColor(241, 245, 249);
  doc.rect(margin, y, contentWidth, 6, "F");
  doc.setDrawColor(203, 213, 225);
  doc.line(margin, y + 6, margin + contentWidth, y + 6);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.2);
  doc.setTextColor(51, 65, 85);
  doc.text("ITEM DESCRIPTION", colX.item, y + 4.2);
  doc.text("QTY", colX.qty, y + 4.2, { align: "center" });
  doc.text("RATE (Rs.)", colX.rate, y + 4.2, { align: "right" });
  doc.text("TOTAL (Rs.)", colX.total, y + 4.2, { align: "right" });
  y += 7.5;

  // --- ITEMS LIST ---
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.8);
  doc.setTextColor(30, 41, 59);

  const items = inv.items && inv.items.length > 0 ? inv.items : [];
  if (items.length === 0) {
    doc.text("No items recorded", colX.item, y + 4);
    y += 7;
  } else {
    items.forEach((item, idx) => {
      if (y > pageHeight - 54) {
        doc.addPage();
        y = 14;
      }

      if (idx % 2 === 1) {
        doc.setFillColor(250, 250, 250);
        doc.rect(margin, y - 1, contentWidth, 6, "F");
      }

      doc.setFont("helvetica", "normal");
      doc.setTextColor(30, 41, 59);

      const itemName = item.item_name || "Item";
      const maxItemWidth = colX.qty - colX.item - 6;
      const truncatedName = doc.splitTextToSize(itemName, maxItemWidth)[0] || itemName;

      doc.text(truncatedName, colX.item, y + 3.5);
      doc.text(String(item.quantity || 1), colX.qty, y + 3.5, { align: "center" });
      doc.text(Number(item.unit_price || 0).toFixed(2), colX.rate, y + 3.5, { align: "right" });
      doc.setFont("helvetica", "bold");
      doc.text(Number(item.line_total || 0).toFixed(2), colX.total, y + 3.5, { align: "right" });

      y += 6;
    });
  }

  if (y > pageHeight - 58) {
    doc.addPage();
    y = 14;
  }

  y += 2;
  doc.setDrawColor(214, 211, 209);
  doc.setLineDashPattern([1, 1], 0);
  doc.line(margin, y, margin + contentWidth, y);
  doc.setLineDashPattern([], 0);
  y += 4;

  // --- TOTALS & TAX BREAKDOWN ---
  const totalsBoxWidth = 70;
  const totalsBoxX = margin + contentWidth - totalsBoxWidth;

  doc.setFillColor(248, 250, 252);
  doc.roundedRect(totalsBoxX, y, totalsBoxWidth, 38, 2, 2, "F");
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(totalsBoxX, y, totalsBoxWidth, 38, 2, 2, "S");

  const taxPct = settings?.tax_percentage ?? 5;
  const subtotal = Number(inv.subtotal || 0);
  const tax = Number(inv.tax || 0);
  const cgst = tax / 2;
  const sgst = tax / 2;
  const discount = Number(inv.discount || 0);
  const grandTotal = Number(inv.grand_total || 0);

  let ty = y + 5;
  const tLabelX = totalsBoxX + 4;
  const tValX = totalsBoxX + totalsBoxWidth - 4;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.8);
  doc.setTextColor(71, 85, 105);
  doc.text("Subtotal:", tLabelX, ty);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(30, 41, 59);
  doc.text(formatRs(subtotal), tValX, ty, { align: "right" });
  ty += 4.8;

  doc.setFont("helvetica", "normal");
  doc.setTextColor(71, 85, 105);
  doc.text(`CGST (${(taxPct / 2).toFixed(1)}%):`, tLabelX, ty);
  doc.text(formatRs(cgst), tValX, ty, { align: "right" });
  ty += 4.4;

  doc.text(`SGST (${(taxPct / 2).toFixed(1)}%):`, tLabelX, ty);
  doc.text(formatRs(sgst), tValX, ty, { align: "right" });
  ty += 4.4;

  if (discount > 0) {
    doc.setTextColor(220, 38, 38);
    doc.text("Discount:", tLabelX, ty);
    doc.text(`-${formatRs(discount)}`, tValX, ty, { align: "right" });
    ty += 4.4;
  }

  doc.setDrawColor(203, 213, 225);
  doc.line(totalsBoxX + 3, ty, totalsBoxX + totalsBoxWidth - 3, ty);
  ty += 5.2;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.8);
  doc.setTextColor(255, 122, 0);
  doc.text("Grand Total:", tLabelX, ty);
  doc.text(formatRs(grandTotal), tValX, ty, { align: "right" });

  // Left side status & branding note
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.2);
  doc.setTextColor(100, 116, 139);
  doc.text("Payment Status:", margin + 2.5, y + 6);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(21, 128, 61);
  const paymentLabel = options?.paymentMethod
    ? `PAID VIA ${options.paymentMethod.toUpperCase()}`
    : "Verified & Settled";
  doc.text(paymentLabel, margin + 2.5, y + 11);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(6.8);
  doc.setTextColor(148, 163, 184);
  doc.text("Issued by Z CAFE & RESTRO", margin + 2.5, y + 17.5);
  doc.text("All taxes per applicable GST laws.", margin + 2.5, y + 21.5);

  y += 44;

  // --- FOOTER NOTE ---
  doc.setFont("helvetica", "italic");
  doc.setFontSize(7.8);
  doc.setTextColor(120, 113, 108);
  const footerNote = settings?.invoice_footer || "Thank you for dining at Z CAFE & RESTRO! We hope to serve you again soon.";
  const footerLines = doc.splitTextToSize(footerNote, contentWidth);
  doc.text(footerLines, pageWidth / 2, Math.min(y, pageHeight - 13), { align: "center" });

  // Bottom brand bar
  doc.setFillColor(255, 122, 0);
  doc.rect(margin, pageHeight - 8, contentWidth, 1.5, "F");

  return doc;
}

function drawFallbackMedallion(doc: jsPDF, x: number, y: number, size: number) {
  doc.setFillColor(212, 175, 55);
  doc.roundedRect(x, y, size, size, 2, 2, "F");
  doc.setFillColor(20, 18, 16);
  doc.roundedRect(x + 0.8, y + 0.8, size - 1.6, size - 1.6, 1.5, 1.5, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(245, 196, 81);
  doc.text("Z", x + size / 2, y + size / 2 + 1.4, { align: "center" });
}
