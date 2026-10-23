import QRCode from "qrcode";

type QrOptions = {
  size?: number;
  color?: string;
  bgColor?: string;
  margin?: number;
};

/** Generates an ISO-compliant QR code with Reed-Solomon error correction. */
export async function generateQRCodeSVG(text: string, options: QrOptions = {}) {
  const { size = 240, color = "#1a1a1a", bgColor = "#ffffff", margin = 4 } = options;
  return QRCode.toString(text, {
    type: "svg",
    width: size,
    margin,
    errorCorrectionLevel: "H",
    color: { dark: color, light: bgColor },
  });
}

export function qrSvgToDataUrl(svgString: string) {
  if (typeof window !== "undefined" && typeof window.btoa === "function") {
    return `data:image/svg+xml;base64,${window.btoa(unescape(encodeURIComponent(svgString)))}`;
  }
  return `data:image/svg+xml;utf8,${encodeURIComponent(svgString)}`;
}
