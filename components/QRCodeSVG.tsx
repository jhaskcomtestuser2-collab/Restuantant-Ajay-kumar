"use client";

import React, { useEffect, useState } from "react";
import { generateQRCodeSVG } from "@/lib/qr";

interface QRCodeSVGProps {
  value: string;
  size?: number;
  tableNumber?: string;
  restaurantName?: string;
  showDownload?: boolean;
  className?: string;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

export default function QRCodeSVG({
  value,
  size = 220,
  tableNumber,
  restaurantName = "ZCafe & Restro",
  showDownload = true,
  className = "",
}: QRCodeSVGProps) {
  const [svgContent, setSvgContent] = useState("");

  useEffect(() => {
    let active = true;
    setSvgContent("");
    generateQRCodeSVG(value, { size, margin: 4 }).then((svg) => {
      if (active) setSvgContent(svg);
    }).catch(() => {
      if (active) setSvgContent("");
    });
    return () => { active = false; };
  }, [value, size]);

  const downloadSVG = () => {
    if (!svgContent) return;
    const blob = new Blob([svgContent], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `QR_${tableNumber ? tableNumber.replace(/\s+/g, "_") : "table"}.svg`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const printTentCard = () => {
    const printWindow = window.open("", "_blank");
    if (!printWindow || !svgContent) return;
    const safeRestName = escapeHtml(restaurantName);
    const safeTableNum = escapeHtml(tableNumber || "Table");
    const safeUrl = escapeHtml(value);

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Table Standee - ${safeTableNum} - ${safeRestName}</title>
          <link rel="preconnect" href="https://fonts.googleapis.com">
          <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
          <link href="https://fonts.googleapis.com/css2?family=Outfit:wght@400;600;700;800;900&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap" rel="stylesheet">
          <style>
            @page { size: A5 portrait; margin: 10mm; }
            * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
            body {
              font-family: 'Plus Jakarta Sans', -apple-system, sans-serif;
              text-align: center;
              padding: 24px;
              color: #242424;
              background: #ffffff;
              display: flex;
              align-items: center;
              justify-content: center;
              min-height: 95vh;
            }
            .standee-card {
              width: 100%;
              max-width: 380px;
              margin: 0 auto;
              background: #ffffff;
              border: 2px solid #ff7a00;
              border-radius: 28px;
              padding: 36px 28px;
              box-shadow: 0 10px 40px rgba(0,0,0,0.06);
              position: relative;
            }
            .standee-card::before {
              content: "";
              position: absolute;
              inset: 6px;
              border: 1px dashed #ff7a00;
              border-radius: 22px;
              pointer-events: none;
            }
            .brand-badge {
              display: inline-flex;
              align-items: center;
              gap: 8px;
              font-family: 'Outfit', sans-serif;
              font-size: 11px;
              letter-spacing: 3px;
              text-transform: uppercase;
              color: #ff7a00;
              font-weight: 800;
              margin-bottom: 8px;
            }
            .rest-name {
              font-family: 'Outfit', sans-serif;
              font-size: 26px;
              font-weight: 900;
              margin: 0 0 14px;
              color: #ff7a00;
              letter-spacing: -0.5px;
            }
            .table-badge {
              display: inline-block;
              background: #ff7a00;
              color: #ffffff;
              padding: 8px 24px;
              border-radius: 999px;
              font-family: 'Outfit', sans-serif;
              font-size: 16px;
              font-weight: 800;
              letter-spacing: 0.5px;
              margin-bottom: 24px;
              box-shadow: 0 4px 14px rgba(27, 94, 75, 0.25);
            }
            .qr-wrapper {
              position: relative;
              display: inline-block;
              padding: 16px;
              background: #ffffff;
              border-radius: 20px;
              border: 1px solid #e7e7e7;
              box-shadow: 0 4px 20px rgba(0,0,0,0.04);
            }
            .instructions {
              margin-top: 24px;
              font-size: 13px;
              color: #5b5b5b;
              line-height: 1.5;
            }
            .instructions strong {
              color: #ff7a00;
              font-size: 14px;
              display: block;
              margin-bottom: 4px;
            }
            .steps {
              display: flex;
              justify-content: center;
              gap: 12px;
              margin-top: 18px;
              padding-top: 18px;
              border-top: 1px solid #e7e7e7;
              font-size: 11px;
              color: #707070;
            }
            .step-item {
              display: flex;
              flex-direction: column;
              align-items: center;
              gap: 4px;
            }
            .step-num {
              width: 22px;
              height: 22px;
              border-radius: 50%;
              background: #fff3e8;
              color: #ff7a00;
              font-weight: 800;
              display: flex;
              align-items: center;
              justify-content: center;
              font-size: 11px;
            }
            .url-hint {
              margin-top: 18px;
              font-size: 9px;
              color: #9b9b9b;
              word-break: break-all;
              font-family: monospace;
            }
          </style>
        </head>
        <body>
          <div class="standee-card">
            <div class="brand-badge">✦ Direct Table Ordering ✦</div>
            <h1 class="rest-name">${safeRestName}</h1>
            <div class="table-badge">${safeTableNum}</div>
            
            <div class="qr-wrapper">
              ${svgContent}
            </div>

            <div class="instructions">
              <strong>Scan with Camera or Google Lens</strong>
              Instant access to our live menu, customize your order &amp; track preparation.
            </div>

            <div class="steps">
              <div class="step-item">
                <span class="step-num">1</span>
                <span>Scan QR</span>
              </div>
              <div class="step-item">
                <span class="step-num">2</span>
                <span>Order Food</span>
              </div>
              <div class="step-item">
                <span class="step-num">3</span>
                <span>Served at Table</span>
              </div>
            </div>

            <div class="url-hint">${safeUrl}</div>
          </div>
          <script>
            window.onload = function() { window.print(); }
          </script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  return (
    <div className={`flex flex-col items-center gap-3 ${className}`}>
      <div className="inline-flex min-h-[220px] min-w-[220px] items-center justify-center overflow-hidden rounded-2xl border border-[#e7e7e7] bg-white p-3 shadow-sm transition-transform hover:scale-[1.02]" aria-label={`QR code for ${tableNumber || "table"}`}>
        {svgContent ? <div dangerouslySetInnerHTML={{ __html: svgContent }} /> : <div className="h-8 w-8 animate-spin rounded-full border-2 border-stone-200 border-t-[#ff7a00]" aria-label="Generating QR code" />}
      </div>
      {showDownload && (
        <div className="flex items-center gap-2 text-xs">
          <button
            type="button"
            onClick={downloadSVG}
            className="px-3 py-1.5 bg-[#f1f1f1] hover:bg-[#e9e9e9] text-[#555555] rounded-xl font-bold transition flex items-center gap-1.5"
            title="Download QR Code as vector SVG"
          >
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
            </svg>
            <span>SVG</span>
          </button>
          <button
            type="button"
            onClick={printTentCard}
            className="px-3.5 py-1.5 bg-[#ff7a00] hover:bg-[#e96f00] text-white rounded-xl font-bold transition shadow-sm shadow-[#ff7a00]/20 flex items-center gap-1.5"
            title="Print table standee tent card"
          >
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
            </svg>
            <span>Print Standee</span>
          </button>
        </div>
      )}
    </div>
  );
}
