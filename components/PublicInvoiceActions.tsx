"use client";

import { useState } from "react";

export default function PublicInvoiceActions({
  token,
  invoiceNumber,
  grandTotal,
}: {
  token: string;
  invoiceNumber: string;
  grandTotal: number;
}) {
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const pdfUrl = `/api/invoice/${token}/pdf`;
  const downloadPdfUrl = `/api/invoice/${token}/pdf?download=1`;

  const handleShare = async () => {
    const shareUrl = `${window.location.origin}/invoice/${token}`;
    const shareText = `Z CAFE & RESTRO — Bill ${invoiceNumber} (₹${Number(grandTotal).toFixed(2)})`;
    try {
      if (navigator.share) {
        await navigator.share({
          title: `Z CAFE & RESTRO Bill ${invoiceNumber}`,
          text: shareText,
          url: shareUrl,
        });
        return;
      }
      await navigator.clipboard.writeText(shareUrl);
      setStatusMessage("Bill link copied!");
      setTimeout(() => setStatusMessage(null), 2500);
    } catch {
      // User cancelled share sheet or clipboard blocked
    }
  };

  return (
    <div className="mt-6 space-y-2 print:hidden">
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
        <a
          href={downloadPdfUrl}
          className="flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#ff7a00] px-4 text-sm font-bold text-white shadow-xs transition hover:bg-[#e96f00]"
        >
          Download PDF
        </a>
        <a
          href={pdfUrl}
          target="_blank"
          rel="noreferrer"
          className="flex min-h-11 items-center justify-center gap-2 rounded-xl border border-stone-300 bg-white px-4 text-sm font-bold text-stone-800 transition hover:bg-stone-100"
        >
          View PDF
        </a>
        <button
          type="button"
          onClick={handleShare}
          className="flex min-h-11 items-center justify-center gap-2 rounded-xl bg-stone-900 px-4 text-sm font-bold text-white transition hover:bg-black cursor-pointer"
        >
          Share Bill
        </button>
      </div>
      {statusMessage && (
        <p className="text-center text-xs font-semibold text-emerald-700">{statusMessage}</p>
      )}
    </div>
  );
}
