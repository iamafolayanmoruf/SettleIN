import type { MetadataRoute } from "next";
import { articles } from "@/content/site";
import { siteUrl } from "@/lib/seo";

export default function sitemap(): MetadataRoute.Sitemap {
  const paths = ["", "/about", "/features", "/services", "/airport-pickup", "/accommodation", "/recruitment", "/download", "/partner", "/partner/join", "/blog", "/contact", "/help", "/resources", "/careers", "/privacy", "/terms", "/login", "/create-account", "/get-started"];
  const updated = new Date("2026-11-26");
  return [
    ...paths.map((path) => ({
      url: `${siteUrl}${path || "/"}`,
      lastModified: updated,
    })),
    ...articles.map((article) => ({
      url: `${siteUrl}/blog/${article.slug}`,
      lastModified: updated,
    })),
  ];
}
