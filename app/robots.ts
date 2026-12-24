import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/api/", "/t/", "/invoice/", "/billing", "/kitchen", "/auth", "/orders", "/reports", "/settings", "/tables"] },
    sitemap: "https://zcaferestro.in/sitemap.xml",
  };
}
