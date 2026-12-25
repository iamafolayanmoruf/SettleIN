import { listGuides } from "@/lib/knowledge/repository";
import type { Guide } from "@/lib/knowledge/types";
import { knowledgeBase } from "./knowledge";
import { platformChunks } from "./platform";
import { topicChunks } from "./topics";
import type { KnowledgeChunk } from "./types";

function guideText(guide: Guide) {
  const sections = guide.sections.flatMap((section) => [section.title, ...section.paragraphs, section.tip ?? "", section.warning ?? "", ...(section.bullets ?? []), ...(section.checklist ?? [])]);
  const faqs = guide.faqs.flatMap((faq) => [faq.question, faq.answer]);
  return [guide.excerpt, ...sections, ...faqs].filter(Boolean).join(". ").replace(/\.\s*\./g, ".").slice(0, 1600);
}

export function chunksFromGuides(guides: Guide[]): KnowledgeChunk[] {
  return guides.filter((guide) => guide.published && !guide.archived).map((guide) => {
    const official = guide.sections.flatMap((section) => section.links ?? []).find((link) => link.href.startsWith("http"));
    return {
      id: `guide-${guide.slug}`,
      title: guide.title,
      topics: [guide.category, ...guide.keywords, ...guide.title.toLowerCase().split(/[^a-z0-9]+/).filter((word) => word.length > 3)],
      text: guideText(guide),
      source: official ?? { label: guide.title, href: `/knowledge/${guide.slug}` },
      action: { label: guide.title, href: `/knowledge/${guide.slug}` },
    };
  });
}

export async function assistantCorpus() {
  const guides = await listGuides(false).catch(() => []);
  return [...topicChunks, ...platformChunks(), ...knowledgeBase(), ...chunksFromGuides(guides)];
}
