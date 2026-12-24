import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: "https://zcaferestro.in/" },
    {
      url: "https://zcaferestro.in/menu",
      images: Array.from({ length: 8 }, (_, i) => `https://zcaferestro.in/restaurant-menu/page-${i + 1}.webp`),
    },
  ];
}
