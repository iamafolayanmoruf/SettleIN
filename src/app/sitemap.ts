import type { MetadataRoute } from "next";
import { articles } from "@/content/site";
import { listGuides } from "@/lib/knowledge/repository";
import { siteUrl } from "@/lib/seo";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const paths = ["", "/about", "/features", "/services", "/airport-pickup", "/accommodation", "/recruitment", "/download", "/business", "/business/join", "/blog", "/knowledge", "/contact", "/help", "/resources", "/careers", "/privacy", "/terms", "/login", "/create-account", "/get-started"];
  const updated = new Date("2026-11-26");
  const guides = await listGuides(false).catch(() => []);
  return [
    ...paths.map((path) => ({
      url: `${siteUrl}${path || "/"}`,
      lastModified: updated,
    })),
    ...articles.map((article) => ({
      url: `${siteUrl}/blog/${article.slug}`,
      lastModified: updated,
    })),
    ...guides.map((guide) => ({
      url: `${siteUrl}/knowledge/${guide.slug}`,
      lastModified: new Date(guide.updated),
    })),
  ];
}
