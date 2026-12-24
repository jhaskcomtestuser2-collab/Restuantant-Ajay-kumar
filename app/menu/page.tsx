import type { Metadata } from "next";
import BrandLogo from "@/components/BrandLogo";
import MenuBrowser from "./MenuBrowser";
import sections from "./menu.json";

const url = "https://zcaferestro.in/menu";
const title = "Z Cafe & Restro Menu & Prices | Anisabad, Patna";
const description = "Browse Z Cafe & Restro’s menu in Anisabad, Patna. Find prices for kebabs, biryani, Chinese dishes, thalis and party packages, or download the full PDF.";

export const metadata: Metadata = {
  title, description,
  alternates: { canonical: url },
  openGraph: {
    title, description, url, locale: "en_IN", siteName: "Z Cafe & Restro",
    images: [{ url: "https://zcaferestro.in/food/tandoor-starters.jpg", alt: "Tandoor starters at Z Cafe & Restro" }],
  },
  twitter: { card: "summary_large_image", title, description, images: ["https://zcaferestro.in/food/tandoor-starters.jpg"] },
};

const restaurant = {
  "@context": "https://schema.org",
  "@type": "Restaurant",
  name: "Z Cafe & Restro",
  url: "https://zcaferestro.in/",
  telephone: "+918893011126",
  address: { "@type": "PostalAddress", streetAddress: "Beur Jail Road, Anisabad", addressLocality: "Patna", addressRegion: "Bihar", postalCode: "800002", addressCountry: "IN" },
  servesCuisine: ["Indian", "Chinese"],
  hasMenu: {
    "@type": "Menu", url, name: "Z Cafe & Restro Menu",
    hasMenuSection: sections.map(section => ({
      "@type": "MenuSection", name: section.title,
      hasMenuItem: section.items.map(item => ({
        "@type": "MenuItem", name: item.name, description: item.details || undefined,
        offers: item.price.split("/").map((price, i) => ({
          "@type": "Offer", price, priceCurrency: "INR",
          name: item.price.includes("/") ? item.details.split("/")[i]?.trim() : undefined,
        })),
      })),
    })),
  },
};

export default function MenuPage() {
  return (
    <main className="min-h-screen bg-[#faf7ef] text-[#193b40]">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(restaurant).replace(/</g, "\\u003c") }} />
      <header className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-4 sm:px-8">
        <BrandLogo size="sm" />
        <a href="tel:+918893011126" className="rounded-full border border-[#193b40]/30 px-4 py-2 text-sm font-bold">Call us</a>
      </header>
      <MenuBrowser />
      <footer className="bg-[#15363b] px-5 py-10 text-center text-sm leading-7 text-white">
        <strong>Z Cafe &amp; Restro</strong>
        <p>Beur Jail Road, Anisabad, Patna, Bihar 800002</p>
        <a href="tel:+918893011126">8893011126</a> · <a href="tel:+918809361802">8809361802</a>
      </footer>
    </main>
  );
}
