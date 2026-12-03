export type Source = { label: string; href: string };

export type KnowledgeChunk = {
  id: string;
  title: string;
  topics: string[];
  text: string;
  source: Source;
  action?: Source;
};

export type ChatTurn = { role: "user" | "assistant"; content: string };

export type AssistantProfile = {
  firstName: string;
  city: string;
  airport: string;
  reason: string;
};

export type AssistantReply = {
  content: string;
  sources: Source[];
  followUps: string[];
};

export const starterPrompts = [
  "How do I register with a GP?",
  "How do I open a UK bank account?",
  "What should I do after arriving in the UK?",
  "How do I find accommodation?",
  "Explain National Insurance.",
  "Help me understand my tax code.",
  "Find recruitment agencies near me.",
  "Where can I buy affordable groceries?",
  "What documents do I need to rent a flat?",
  "How do I use buses and trains?",
] as const;
