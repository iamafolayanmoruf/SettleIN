import { categoryTitle } from "./categories";
import type { Guide } from "./types";

const stop = new Set(["the", "and", "for", "with", "that", "this", "from", "your", "you", "how", "what", "when", "where", "can", "does", "are", "about", "a"]);

export function searchGuides(guides: Guide[], query: string) {
  const tokens = query
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length > 1 && !stop.has(token));
  if (tokens.length === 0) return guides;
  return guides
    .map((guide) => {
      const haystack = [
        guide.title,
        guide.excerpt,
        categoryTitle(guide.category),
        guide.keywords.join(" "),
        guide.faqs.map((faq) => `${faq.question} ${faq.answer}`).join(" "),
        guide.sections.map((section) => `${section.title} ${section.paragraphs.join(" ")} ${section.tip ?? ""} ${section.warning ?? ""}`).join(" "),
      ]
        .join(" ")
        .toLowerCase();
      const score = tokens.reduce((total, token) => {
        if (guide.title.toLowerCase().includes(token)) return total + 5;
        if (guide.keywords.some((keyword) => keyword.includes(token))) return total + 3;
        if (haystack.includes(token)) return total + 1;
        return total;
      }, 0);
      return { guide, score };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((item) => item.guide);
}
