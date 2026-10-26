import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Z CAFE & RESTRO | Luxury Dining & Smart QR Orders",
  description: "Scan your table QR code, browse the gourmet menu, and send your order to the kitchen—Good Food • Great Vibes • Together.",
  icons: {
    icon: "/image.png",
    apple: "/image.png",
  },
};

export const viewport: Viewport = {
  themeColor: "#ff7a00",
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${inter.variable} h-full antialiased scroll-smooth`}>
      <body className="min-h-full flex flex-col bg-[#f7f7f7] text-[#242424] font-sans selection:bg-[#ffe4ca] selection:text-[#7a3900]">
        {children}
      </body>
    </html>
  );
}
