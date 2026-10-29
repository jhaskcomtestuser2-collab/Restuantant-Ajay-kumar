import { jsPDF } from "jspdf";
import type { Invoice, RestaurantSettings } from "./types";

export function generateInvoicePDF(inv: Invoice, settings?: RestaurantSettings | null): jsPDF {
  const doc = new jsPDF({
    unit: "mm",
    format: "a5", // A5 format (148mm x 210mm) is standard and elegant for restaurant tax invoices
    orientation: "portrait",
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 12;
  const contentWidth = pageWidth - margin * 2;
  let y = 14;

  // --- BRAND HEADER ---
  // Top decorative bar
  doc.setFillColor(255, 122, 0); // Z Cafe Orange #ff7a00
  doc.rect(margin, y, contentWidth, 3, "F");
  y += 8;

  // Restaurant Name
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.setTextColor(24, 24, 27); // Stone 900
  const restaurantName = (settings?.name || settings?.hotel_name || "Z CAFE & RESTRO").toUpperCase();
  doc.text(restaurantName, pageWidth / 2, y, { align: "center" });
  y += 5;

  // Invoice Sub-title
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(255, 122, 0);
  doc.text("TAX INVOICE / RESTAURANT BILL", pageWidth / 2, y, { align: "center" });
  y += 4.5;

  // Address
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(87, 83, 78); // Stone 600
  const address = settings?.address || "First Floor, Z CAFE & RESTRO, Beur Jail Road, Anisabad, Patna, Bihar 800002";
  const addressLines = doc.splitTextToSize(address, contentWidth - 10);
  doc.text(addressLines, pageWidth / 2, y, { align: "center" });
  y += addressLines.length * 3.5 + 1;

  // GST, Phone & Email Support
  const gstin = settings?.gst_number || "10KZPPK2402C1ZU";
  const phone = settings?.phone || "+91 98765 43210";
  const email = settings?.email || "contact@zcaferestro.in";
  doc.text(`Phone: ${phone}   |   Email: ${email}   |   GSTIN: ${gstin}`, pageWidth / 2, y, { align: "center" });
  y += 4.5;

  // Divider line
  doc.setDrawColor(214, 211, 209); // Stone 300
  doc.setLineDashPattern([1, 1], 0);
  doc.line(margin, y, margin + contentWidth, y);
  doc.setLineDashPattern([], 0);
  y += 5;

  // --- INVOICE & TABLE METADATA ---
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(margin, y, contentWidth, 14, 2, 2, "F");
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(margin, y, contentWidth, 14, 2, 2, "S");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(30, 41, 59);

  // Left column
  doc.text(`Invoice No:`, margin + 3, y + 5);
  doc.setFont("helvetica", "normal");
  doc.text(`${inv.invoice_number}`, margin + 22, y + 5);

  doc.setFont("helvetica", "bold");
  doc.text(`Table:`, margin + 3, y + 10);
  doc.setFont("helvetica", "normal");
  doc.text(`${inv.table_number || "Dining Table"}`, margin + 22, y + 10);

  // Right column
  const dateStr = inv.generated_at ? new Date(inv.generated_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : new Date().toLocaleString("en-IN");
  doc.setFont("helvetica", "bold");
  doc.text(`Date:`, margin + contentWidth / 2 + 5, y + 5);
  doc.setFont("helvetica", "normal");
  doc.text(`${dateStr}`, margin + contentWidth / 2 + 18, y + 5);

  doc.setFont("helvetica", "bold");
  doc.text(`Session:`, margin + contentWidth / 2 + 5, y + 10);
  doc.setFont("helvetica", "normal");
  doc.text(`TS-${inv.session_id ? inv.session_id.slice(-6).toUpperCase() : "1"}`, margin + contentWidth / 2 + 20, y + 10);

  y += 18;

  // --- ITEMS TABLE HEADER ---
  const colX = {
    item: margin + 3,
    qty: margin + contentWidth - 48,
    rate: margin + contentWidth - 28,
    total: margin + contentWidth - 3,
  };

  doc.setFillColor(241, 245, 249); // Slate 100
  doc.rect(margin, y, contentWidth, 6, "F");
  doc.setDrawColor(203, 213, 225);
  doc.line(margin, y + 6, margin + contentWidth, y + 6);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.setTextColor(51, 65, 85);
  doc.text("ITEM DESCRIPTION", colX.item, y + 4.2);
  doc.text("QTY", colX.qty, y + 4.2, { align: "center" });
  doc.text("RATE (Rs.)", colX.rate, y + 4.2, { align: "right" });
  doc.text("TOTAL (Rs.)", colX.total, y + 4.2, { align: "right" });
  y += 7.5;

  // --- ITEMS LIST ---
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(30, 41, 59);

  const items = inv.items && inv.items.length > 0 ? inv.items : [];
  if (items.length === 0) {
    doc.text("No items recorded", colX.item, y + 4);
    y += 7;
  } else {
    items.forEach((item, idx) => {
      // Check page overflow
      if (y > pageHeight - 45) {
        doc.addPage();
        y = 15;
      }

      // Zebra background
      if (idx % 2 === 1) {
        doc.setFillColor(250, 250, 250);
        doc.rect(margin, y - 1, contentWidth, 6, "F");
      }

      doc.setFont("helvetica", "normal");
      doc.setTextColor(30, 41, 59);
      
      const itemName = item.item_name || "Item";
      const maxItemWidth = colX.qty - colX.item - 4;
      const truncatedName = doc.splitTextToSize(itemName, maxItemWidth)[0] || itemName;

      doc.text(truncatedName, colX.item, y + 3.5);
      doc.text(String(item.quantity || 1), colX.qty, y + 3.5, { align: "center" });
      doc.text(Number(item.unit_price || 0).toFixed(2), colX.rate, y + 3.5, { align: "right" });
      doc.setFont("helvetica", "bold");
      doc.text(Number(item.line_total || 0).toFixed(2), colX.total, y + 3.5, { align: "right" });

      y += 6;
    });
  }

  y += 2;
  doc.setDrawColor(214, 211, 209);
  doc.setLineDashPattern([1, 1], 0);
  doc.line(margin, y, margin + contentWidth, y);
  doc.setLineDashPattern([], 0);
  y += 4;

  // --- TOTALS & TAX BREAKDOWN ---
  const totalsBoxWidth = 72;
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

  // Subtotal
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  doc.text("Subtotal:", tLabelX, ty);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(30, 41, 59);
  doc.text(`₹${subtotal.toFixed(2)}`, tValX, ty, { align: "right" });
  ty += 5;

  // CGST
  doc.setFont("helvetica", "normal");
  doc.setTextColor(71, 85, 105);
  doc.text(`CGST (${(taxPct / 2).toFixed(1)}%):`, tLabelX, ty);
  doc.text(`₹${cgst.toFixed(2)}`, tValX, ty, { align: "right" });
  ty += 4.5;

  // SGST
  doc.text(`SGST (${(taxPct / 2).toFixed(1)}%):`, tLabelX, ty);
  doc.text(`₹${sgst.toFixed(2)}`, tValX, ty, { align: "right" });
  ty += 4.5;

  // Discount (if any)
  if (discount > 0) {
    doc.setTextColor(220, 38, 38);
    doc.text("Discount:", tLabelX, ty);
    doc.text(`-₹${discount.toFixed(2)}`, tValX, ty, { align: "right" });
    ty += 4.5;
  }

  // Grand Total Line
  doc.setDrawColor(203, 213, 225);
  doc.line(totalsBoxX + 3, ty, totalsBoxX + totalsBoxWidth - 3, ty);
  ty += 5;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10.5);
  doc.setTextColor(255, 122, 0); // Z Cafe Orange
  doc.text("Grand Total:", tLabelX, ty);
  doc.text(`₹${grandTotal.toFixed(2)}`, tValX, ty, { align: "right" });

  // Optional: Left side QR or Payment note in available space
  const leftBoxWidth = contentWidth - totalsBoxWidth - 6;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text("Payment Mode:", margin + 3, y + 6);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(30, 41, 59);
  doc.text("Verified & Settled", margin + 3, y + 11);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(7);
  doc.setTextColor(148, 163, 184);
  doc.text("GST Composition / Regular Tax Invoice", margin + 3, y + 17);
  doc.text("All taxes calculated per applicable GST laws.", margin + 3, y + 21);

  y += 45;

  // --- FOOTER NOTE ---
  doc.setFont("helvetica", "italic");
  doc.setFontSize(8);
  doc.setTextColor(120, 113, 108);
  const footerNote = settings?.invoice_footer || "Thank you for dining with us! We hope to serve you again soon.";
  doc.text(footerNote, pageWidth / 2, y, { align: "center" });

  // Bottom border line
  doc.setFillColor(255, 122, 0);
  doc.rect(margin, pageHeight - 8, contentWidth, 1.5, "F");

  return doc;
}
