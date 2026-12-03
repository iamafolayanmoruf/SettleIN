export const categoryIds = [
  "getting-started",
  "airport",
  "accommodation",
  "jobs",
  "banking",
  "government",
  "transport",
  "healthcare",
  "driving",
  "shopping",
  "food",
  "community",
  "utilities",
  "career",
  "assistant",
] as const;

export type CategoryId = (typeof categoryIds)[number];

export const audiences = ["everyone", "student", "worker", "family", "tourist"] as const;
export type Audience = (typeof audiences)[number];

export type GuideSection = {
  id: string;
  title: string;
  paragraphs: string[];
  tip?: string;
  warning?: string;
  checklist?: string[];
};

export type GuideFaq = { question: string; answer: string };

export type GuideService = { href: string; title: string; body: string };

export type Guide = {
  slug: string;
  title: string;
  excerpt: string;
  category: CategoryId;
  audiences: Audience[];
  minutes: number;
  updated: string;
  author: string;
  featured: boolean;
  popular: boolean;
  published: boolean;
  keywords: string[];
  imageUrl: string;
  sections: GuideSection[];
  faqs: GuideFaq[];
  services: GuideService[];
};

export type KnowledgeEvent = "view" | "helpful" | "not_helpful" | "bookmark" | "complete" | "search" | "report";
