import { knowledgeBase, localPlaceNote } from "./knowledge";
import type { AssistantProfile, AssistantReply, ChatTurn, KnowledgeChunk } from "./types";

const stop = new Set(["the", "and", "for", "with", "that", "this", "from", "your", "you", "how", "what", "when", "where", "can", "does", "are", "about", "have", "need", "please", "tell", "explain", "help", "work", "best", "which", "near", "buy", "use", "find", "should", "after", "will"]);

const expansions: Record<string, string> = {
  arriving: "arrival airport landing",
  arrived: "arrival airport landing",
  landing: "arrival airport",
  gp: "gp doctor nhs surgery healthcare",
  ni: "national insurance",
  nhs: "nhs gp healthcare",
  oyster: "oyster contactless transport london",
  tube: "underground transport london",
  cv: "cv resume job interview",
  visa: "visa immigration evisa share code",
  hmrc: "hmrc tax paye code",
  paye: "paye tax code hmrc",
  sim: "sim phone mobile",
  rent: "rent flat tenancy deposit accommodation",
  flat: "flat rent tenancy accommodation",
};

const followUpByTopic: Record<string, string[]> = {
  healthcare: ["What number do I call if I am unwell?", "What documents do I take to a GP?"],
  banking: ["What counts as proof of address?", "Does SettlingIN hold my money?"],
  jobs: ["Find recruitment agencies near me.", "What should a UK CV include?"],
  rent: ["What documents do I need to rent a flat?", "How do I spot a fake listing?"],
  transport: ["Oyster or contactless in London?", "Is a railcard worth it?"],
  systems: ["Explain National Insurance.", "Help me understand my tax code."],
  arrival: ["What should I do after arriving in the UK?", "How do I book an airport pickup?"],
};

const note = "This is general guidance from SettlingIN, not legal, immigration, tax, financial, or medical advice. Check the official source for your own situation.";

function tokens(value: string) {
  const expanded = value
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .flatMap((word) => (expansions[word] ? expansions[word].split(" ") : [word]));
  return expanded.filter((word) => word.length > 2 && !stop.has(word));
}

export function retrievalQuery(messages: ChatTurn[]) {
  const users = messages.filter((message) => message.role === "user").map((message) => message.content.trim()).filter(Boolean);
  const last = users.at(-1) ?? "";
  const previous = users.at(-2) ?? "";
  if (previous && last.split(/\s+/).length <= 5) return `${previous} ${last}`;
  return last;
}

function scoreChunk(queryTokens: string[], chunk: KnowledgeChunk, profile: AssistantProfile) {
  const title = chunk.title.toLowerCase();
  const topicText = chunk.topics.join(" ");
  const body = chunk.text.toLowerCase();
  const unique = [...new Set(queryTokens)];
  let score = 0;
  let hits = 0;
  for (const token of unique) {
    const titleHit = title.includes(token);
    const topicHit = topicText.includes(token);
    const bodyHit = body.includes(token);
    if (titleHit) score += 5;
    if (topicHit) score += 3;
    if (bodyHit) score += 1;
    if (titleHit || topicHit || bodyHit) hits += 1;
  }
  if (hits < 2 && score < 8) return 0;
  if (profile.reason === "Student" && chunk.topics.includes("student") && score >= 5) score += 2;
  if (profile.reason === "Joining Family" && chunk.topics.includes("family") && score >= 5) score += 2;
  if (profile.city && unique.some((token) => ["grocery", "groceries", "library", "park", "local", "restaurant", "shopping"].includes(token)) && (chunk.id === "local-places" || chunk.id === "groceries")) score += 2;
  return score;
}

export function retrieve(query: string, profile: AssistantProfile) {
  const queryTokens = tokens(query);
  return knowledgeBase()
    .map((chunk) => ({ chunk, score: scoreChunk(queryTokens, chunk, profile) }))
    .filter((item) => item.score >= 6)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);
}

function crisisReply(): AssistantReply {
  return {
    content: "If you are in immediate danger, call 999 now. The Samaritans are free to call on 116 123, at any time. NHS 111 can help when you need urgent health advice and it is not an emergency. SettlingAI cannot provide counselling, and you do not have to handle this alone.",
    sources: [
      { label: "NHS 111", href: "https://www.nhs.uk/nhs-services/urgent-and-emergency-care/nhs-111/" },
      { label: "Samaritans", href: "https://www.samaritans.org/" },
    ],
    followUps: [],
  };
}

function unsureReply(profile: AssistantProfile): AssistantReply {
  const city = profile.city ? ` I can use ${profile.city} when a question is about the place you are settling.` : "";
  return {
    content: `I don't have a reliable SettlingIN answer for that, so I won't guess.${city} Ask me about arriving, renting, a GP, a bank account, National Insurance, travel, or finding a recruitment agency. For a decision about your own visa, tax record, or health, use the official service or a regulated adviser.`,
    sources: [
      { label: "GOV.UK", href: "https://www.gov.uk/" },
      { label: "SettlingIN help", href: "/help" },
    ],
    followUps: ["What should I do after arriving in the UK?", "How do I register with a GP?", "How do I open a UK bank account?"],
  };
}

function opening(profile: AssistantProfile, firstQuestion: boolean) {
  if (!firstQuestion || !profile.firstName) return "";
  return profile.city ? `${profile.firstName}, here is the practical version for someone heading to ${profile.city}.` : `${profile.firstName}, here is the practical version.`;
}

export function reply(messages: ChatTurn[], profile: AssistantProfile): AssistantReply {
  const query = retrievalQuery(messages);
  if (/\b(suicid|kill myself|end my life|self-harm|want to die)\b/i.test(query)) return crisisReply();
  if (/\bvisa\b/i.test(query) && /\b(grant|granted|approve|approved|chance|guarantee)\b/i.test(query)) {
    return {
      content: `${opening(profile, true)} No. SettlingIN is not a law firm and does not assess visa applications. Whether a visa is granted is a decision for the Home Office on your own evidence. Use the current GOV.UK guidance, or a regulated adviser if the question is about your case.\n\n${note}`,
      sources: [{ label: "GOV.UK visas and immigration", href: "https://www.gov.uk/browse/visas-immigration" }, { label: "SettlingIN terms", href: "/terms" }],
      followUps: ["What should I do after arriving in the UK?"],
    };
  }
  if (!query.trim()) return unsureReply(profile);
  const found = retrieve(query, profile);
  if (found.length === 0) return unsureReply(profile);

  const relevant = found.filter((item, index) => index === 0 || item.score >= found[0].score - 2);
  const [lead, extra] = relevant;
  const place = lead.chunk.id === "local-places" || lead.chunk.topics.includes("grocery") || lead.chunk.topics.includes("groceries") ? localPlaceNote(profile.city) : "";
  const airportLine = profile.airport && lead.chunk.topics.some((topic) => topic === "arrival" || topic === "airport") ? `Your settlement plan has ${profile.airport} as the arrival airport. Book the pickup against the flight and terminal, not against a message from someone in the hall.` : "";
  const hello = opening(profile, messages.filter((message) => message.role === "user").length <= 1);
  const paragraphs = [hello, lead.chunk.text, extra && extra.score >= 6 ? extra.chunk.text : "", place, airportLine, note].filter(Boolean);
  const sources = new Map<string, { label: string; href: string }>();
  for (const item of relevant) {
    sources.set(item.chunk.source.href, item.chunk.source);
    if (item.chunk.action) sources.set(item.chunk.action.href, item.chunk.action);
  }
  const topic = lead.chunk.topics.find((item) => followUpByTopic[item]) ?? "arrival";
  return {
    content: paragraphs.join("\n\n"),
    sources: [...sources.values()].slice(0, 4),
    followUps: (followUpByTopic[topic] ?? followUpByTopic.arrival).slice(0, 2),
  };
}
