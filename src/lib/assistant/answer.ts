import { assistantCorpus } from "./corpus";
import { formatHelpAnswer, mistakesFrom, quickFrom, requirementsFrom, stepsFrom, tipsFrom } from "./format";
import { knowledgeBase, localPlaceNote } from "./knowledge";
import { findPlatformFeature } from "./platform";
import type { AssistantProfile, AssistantReply, ChatTurn, KnowledgeChunk, Source } from "./types";

const stop = new Set(["the", "and", "for", "with", "that", "this", "from", "your", "you", "how", "what", "when", "where", "can", "does", "are", "about", "have", "need", "please", "tell", "explain", "help", "work", "best", "which", "near", "buy", "use", "find", "should", "after", "will"]);

const expansions: Record<string, string> = {
  arriving: "arrival airport landing",
  arrived: "arrival airport landing",
  landing: "arrival airport",
  drive: "driving licence theory provisional instructor lessons",
  driver: "driving instructor lessons",
  gp: "gp doctor nhs surgery healthcare",
  ni: "national insurance",
  nhs: "nhs gp healthcare",
  oyster: "oyster contactless transport london",
  tube: "underground transport london",
  cv: "cv resume job interview",
  visa: "visa immigration evisa share code",
  driving: "driving licence theory provisional instructor",
  theory: "theory driving licence provisional",
  instructor: "driving instructor lessons",
  hmrc: "hmrc tax paye code",
  paye: "paye tax code hmrc",
  sim: "sim phone mobile",
  rent: "rent flat tenancy deposit accommodation",
  flat: "flat rent tenancy accommodation",
};

const followUpByTopic: Record<string, string[]> = {
  healthcare: ["How do I register with a GP?", "What number do I call if I am unwell?", "What documents do I take to a GP?", "When should I call NHS 111?", "Can a pharmacy help with a minor illness?"],
  banking: ["How do I open a UK bank account?", "What counts as proof of address?", "Does SettlingIN hold my money?", "Which bank should I choose?", "What documents do starter accounts usually ask for?"],
  jobs: ["Find recruitment agencies near me.", "What should a UK CV include?", "Do you guarantee a job?", "What is a share code?", "How should I prepare for a UK interview?"],
  rent: ["How do I find accommodation?", "What documents do I need to rent a flat?", "How do I spot a fake listing?", "Will SettlingIN rent me a flat?", "What should I check before I pay a deposit?"],
  transport: ["How do I use buses and trains?", "Oyster or contactless in London?", "Is a railcard worth it?", "How do I plan a route?", "Are trains cheaper if I buy before I travel?"],
  systems: ["Explain National Insurance.", "Help me understand my tax code.", "What is a share code?", "Is National Insurance the same as income tax?", "What should I do if my tax code looks wrong?"],
  arrival: ["What should I do after arriving in the UK?", "How do I book an airport pickup?", "When should I book a pickup?", "How do I get a UK SIM?", "What should I do in my first week?"],
  driving: ["How do I apply for a Provisional Driving Licence?", "How much does the Theory Test cost?", "How do I book Practical Driving Lessons?", "How do I find an affordable driving instructor?", "What happens if I fail my Theory Test?"],
  platform: ["Where do I find Job Support?", "Where do I find Accommodation Assistant?", "Where do I open a support ticket?", "Where is my booking history?", "Where do I update my profile?"],
  immigration: ["What is an eVisa?", "What is a share code?", "What is the right to work?", "What is the right to rent?", "Can SettlingIN tell me if my visa will be granted?"],
};

const helpByTopic: Record<string, string[]> = {
  jobs: ["Open Job Support from Dashboard Quick Actions.", "Use UK CV Assistant to build a UK-standard CV.", "Ask for interview preparation and recruitment agency support.", "Request a CV review through Job Support."],
  rent: ["Open Accommodation Assistant from Dashboard Quick Actions.", "Use the renting guide as a rental checklist.", "Compare the rent and bills before you commit.", "Read the moving guidance before you pay a deposit."],
  arrival: ["We can arrange airport pickup."],
  driving: ["Open Driving Lesson Assistant from Dashboard Quick Actions.", "Prepare for the Theory Test before you book it.", "Send a practical driving instructor request when you are ready for lessons."],
  healthcare: [],
  banking: [],
  transport: [],
  systems: [],
  platform: [],
  immigration: [],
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
  if (previous && last.split(/\s+/).length <= 8) return `${previous} ${last}`;
  return last;
}

const knownCities = ["london", "manchester", "birmingham", "leeds", "edinburgh", "glasgow", "cardiff", "belfast", "liverpool", "bristol", "sheffield", "nottingham"];

export function cityFromConversation(messages: ChatTurn[], profile: AssistantProfile) {
  if (profile.city.trim()) return profile.city.trim();
  const text = messages.filter((message) => message.role === "user").map((message) => message.content).join(" ").toLowerCase();
  const match = knownCities.find((city) => text.includes(city));
  return match ? match.charAt(0).toUpperCase() + match.slice(1) : "";
}

function scoreChunk(queryTokens: string[], chunk: KnowledgeChunk, profile: AssistantProfile) {
  const title = chunk.title.toLowerCase();
  const topicText = chunk.topics.join(" ");
  const body = chunk.text.toLowerCase();
  const unique = [...new Set(queryTokens)];
  let score = 0;
  let hits = 0;
  for (const token of unique) {
    const titleHit = hasTerm(title, token);
    const topicHit = hasTerm(topicText, token);
    const bodyHit = hasTerm(body, token);
    if (titleHit) score += 5;
    if (topicHit) score += 3;
    if (bodyHit) score += 1;
    if (titleHit || topicHit || bodyHit) hits += 1;
  }
  if (hits < 2 && score < 8) return 0;
  if (profile.reason === "Student" && chunk.topics.includes("student") && score >= 5) score += 2;
  if (profile.reason === "Joining Family" && chunk.topics.includes("family") && score >= 5) score += 2;
  if (profile.city && unique.some((token) => ["grocery", "groceries", "library", "park", "local", "restaurant", "shopping"].includes(token)) && (chunk.id === "local-places" || chunk.id === "groceries")) score += 2;
  if (score > 0 && !chunk.id.startsWith("guide-") && !chunk.id.startsWith("platform-") && !chunk.id.startsWith("faq-") && !chunk.id.startsWith("article-") && !chunk.id.startsWith("service-")) score += 4;
  if (chunk.id.startsWith("faq-") && score > 0) score -= 1;
  return score;
}

export function retrieve(query: string, profile: AssistantProfile, chunks: KnowledgeChunk[] = knowledgeBase()) {
  const queryTokens = tokens(query);
  return chunks
    .map((chunk) => ({ chunk, score: scoreChunk(queryTokens, chunk, profile) }))
    .filter((item) => item.score >= 6)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);
}

function hasTerm(haystack: string, token: string) {
  const escaped = token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?:^|[^a-z0-9])${escaped}`).test(haystack);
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

function structured(parts: {
  quick: string;
  explanation: string;
  text: string;
  sources: Source[];
  topic: string;
  query?: string;
  help?: string[];
  steps?: string[];
  requirements?: string[];
  tips?: string[];
  mistakes?: string[];
}): AssistantReply {
  const asked = (parts.query ?? "").trim().toLowerCase();
  const related = (followUpByTopic[parts.topic] ?? followUpByTopic.arrival)
    .filter((item) => item.trim().toLowerCase() !== asked)
    .slice(0, 5);
  const help = parts.help ?? helpByTopic[parts.topic] ?? [];
  return {
    content: formatHelpAnswer({
      quick: parts.quick,
      explanation: parts.explanation,
      steps: parts.steps ?? stepsFrom(parts.text),
      requirements: parts.requirements ?? requirementsFrom(parts.text),
      tips: parts.tips ?? tipsFrom(parts.text),
      mistakes: parts.mistakes ?? mistakesFrom(parts.text),
      resources: parts.sources.filter((source) => source.href.startsWith("http")),
      help,
      related,
    }),
    sources: parts.sources.slice(0, 4),
    followUps: related,
  };
}

function unsureReply(profile: AssistantProfile): AssistantReply {
  const city = profile.city ? ` I can use ${profile.city} when a question is about the place you are settling.` : "";
  const explanation = `I don't have a reliable SettlingIN answer for that, so I won't guess.${city} Ask about arriving, renting, a GP, a bank account, National Insurance, travel, driving, or finding a recruitment agency. For a decision about your own visa, tax record, or health, use the official service or a regulated adviser.`;
  return structured({
    quick: "I don't have enough reliable information to answer that confidently.",
    explanation: `${explanation} You can search the Help Centre, open a support ticket, or use the official GOV.UK page for the task.`,
    text: explanation,
    sources: [
      { label: "GOV.UK", href: "https://www.gov.uk/" },
      { label: "SettlingIN Help Centre", href: "/help" },
    ],
    topic: "arrival",
    help: [],
    steps: ["Ask the question again with the task you need to complete.", "Check the official GOV.UK, NHS, or HMRC page for your situation.", "Open a support ticket if the official page does not cover it."],
    requirements: [],
    tips: ["Use the official service for anything personal to your visa, tax, or health."],
    mistakes: ["Relying on a guessed answer for a visa, tax, or health decision."],
  });
}

function opening(profile: AssistantProfile, firstQuestion: boolean) {
  if (!firstQuestion || !profile.firstName) return "";
  return profile.city ? `${profile.firstName}, here is the practical version for someone heading to ${profile.city}.` : `${profile.firstName}, here is the practical version.`;
}

export async function answer(messages: ChatTurn[], profile: AssistantProfile): Promise<AssistantReply> {
  const chunks = await assistantCorpus();
  return reply(messages, { ...profile, city: cityFromConversation(messages, profile) }, chunks);
}

export function reply(messages: ChatTurn[], profile: AssistantProfile, chunks: KnowledgeChunk[] = knowledgeBase()): AssistantReply {
  const remembered = { ...profile, city: cityFromConversation(messages, profile) };
  profile = remembered;
  const last = messages.filter((message) => message.role === "user").at(-1)?.content ?? "";
  const brief = /\b(brief|short answer|in one sentence|quickly)\b/i.test(last);
  const query = retrievalQuery(messages);
  const feature = findPlatformFeature(last);
  if (feature) {
    const result = structured({
      quick: feature.where,
      explanation: `${feature.where} This is the current SettlingIN location for ${feature.title}.`,
      text: feature.where,
      sources: [],
      topic: "platform",
      query: last,
      help: [`Open [${feature.title}](${feature.href}).`],
      steps: [`Sign in if the page asks you to.`, `Open ${feature.title}.`, "Follow the steps on that page."],
      requirements: [],
      tips: ["Use the dashboard Quick Actions for the main settling-in services."],
      mistakes: ["Looking for a page that SettlingIN does not currently have."],
    });
    return brief ? { ...result, content: `## Quick Answer\n\n${feature.where}` } : result;
  }
  if (/\b(suicid|kill myself|end my life|self-harm|want to die)\b/i.test(query)) return crisisReply();
  if (/\bvisa\b/i.test(query) && /\b(grant|granted|approve|approved|chance|guarantee)\b/i.test(query)) {
    const explanation = `${opening(profile, true)} No. SettlingIN is not a law firm and does not assess visa applications. Whether a visa is granted is a decision for the Home Office on your own evidence. Use the current GOV.UK guidance, or a regulated adviser if the question is about your case. ${note}`.trim();
    return structured({
      quick: "No. SettlingIN cannot tell you whether a visa will be granted. That decision belongs to the Home Office, based on your own evidence.",
      explanation,
      text: explanation,
      sources: [{ label: "GOV.UK visas and immigration", href: "https://www.gov.uk/browse/visas-immigration" }],
      topic: "immigration",
      help: [],
      steps: ["Read the current GOV.UK visa guidance for your route.", "Check the decision and conditions on your own record.", "Speak to a regulated adviser if the question is about your case."],
      requirements: ["Your own visa decision or application evidence", "The current GOV.UK guidance for your route"],
      tips: ["Keep copies of your immigration documents.", "Read the official page before you rely on a forum answer."],
      mistakes: ["Treating a general chat as a visa decision.", "Assuming a classmate's visa conditions are the same as yours."],
    });
  }
  if (!query.trim()) return unsureReply(profile);
  const found = retrieve(query, profile, chunks.filter((chunk) => !chunk.id.startsWith("platform-")));
  const preferred = preferredChunk(query, chunks);
  if (found.length === 0 && !preferred) return unsureReply(profile);
  const lead = preferred ? { chunk: preferred, score: 99 } : found[0];
  if (!lead) return unsureReply(profile);
  const place = lead.chunk.id === "local-places" || lead.chunk.topics.includes("grocery") || lead.chunk.topics.includes("groceries") ? localPlaceNote(profile.city) : "";
  const airportLine = profile.airport && lead.chunk.topics.some((topic) => topic === "arrival" || topic === "airport") ? `Your settlement plan has ${profile.airport} as the arrival airport. Book the pickup against the flight and terminal, not against a message from someone in the hall.` : "";
  const hello = opening(profile, messages.filter((message) => message.role === "user").length <= 1);
  const cityLine = profile.city && !lead.chunk.text.toLowerCase().includes(profile.city.toLowerCase()) ? `You mentioned ${profile.city}, so I am using that for this conversation.` : "";
  const paragraphs = [hello, lead.chunk.text, place, airportLine, cityLine, note].filter(Boolean);
  const sources = new Map<string, { label: string; href: string }>();
  sources.set(lead.chunk.source.href, lead.chunk.source);
  if (lead.chunk.action) sources.set(lead.chunk.action.href, lead.chunk.action);
  const topic = topicFor(query, lead.chunk);
  const explanation = paragraphs.join("\n\n");
  const official = [...sources.values()].filter((source) => source.href.startsWith("http"));
  if (topic === "driving") {
    official.unshift(
      { label: "Apply for a provisional driving licence", href: "https://www.gov.uk/apply-first-provisional-driving-licence" },
      { label: "Book your theory test", href: "https://www.gov.uk/book-theory-test" },
    );
  }
  const uniqueOfficial = [...new Map(official.map((source) => [source.href, source])).values()];
  const driving = lead.chunk.id === "driving-licence" || lead.chunk.id === "guide-driving-in-the-uk" ? drivingGuide(query) : null;
  const structuredReply = structured({
    explanation,
    text: lead.chunk.text,
    sources: uniqueOfficial.length > 0 ? uniqueOfficial : [...sources.values()],
    topic,
    query,
    ...(driving ?? {}),
    quick: intentQuick(query) || driving?.quick || quickFrom(lead.chunk.text),
  });
  if (brief) return { ...structuredReply, content: `## Quick Answer\n\n${structuredReply.content.split("## Detailed Explanation")[0].replace("## Quick Answer", "").trim()}` };
  return structuredReply;
}

function intentQuick(query: string) {
  if (/\b(need a job|find a job|looking for (a )?job|looking for work)\b/i.test(query)) {
    return "Start with Job Support on your Dashboard. SettlingIN can help with a UK CV, interview preparation, and recruitment agencies. It cannot guarantee a job.";
  }
  if (/\b(need accommodation|need a (flat|home|place)|find accommodation|looking for (a )?(flat|home|accommodation)|need housing)\b/i.test(query)) {
    return "Start with Accommodation Assistant on your Dashboard. Use it with a rental checklist, a realistic budget, and the moving guidance before you pay a deposit.";
  }
  if (/\b(want to drive|learn to drive|need driving|find me driving|driving lessons?)\b/i.test(query)) {
    return "Start with Driving Lesson Assistant on your Dashboard. Apply for a provisional licence, prepare for the Theory Test, then request a practical driving instructor when you are ready.";
  }
  return "";
}

function preferredChunk(query: string, chunks: KnowledgeChunk[]) {
  const text = query.toLowerCase();
  const id = /\b(need a job|find a job|looking for (a )?job|looking for work)\b/.test(text)
    ? "jobs"
    : /\b(need accommodation|need a (flat|home|place)|find accommodation|looking for (a )?(flat|home|accommodation)|need housing)\b/.test(text)
      ? "renting"
      : /\b(want to drive|learn to drive|need driving|find me driving|driving lessons?)\b/.test(text)
        ? "driving-licence"
        : /\b(evisa|brp|share code|right to work|right to rent)\b/.test(text)
          ? "immigration-status"
          : "";
  return id ? chunks.find((chunk) => chunk.id === id) ?? null : null;
}

function drivingGuide(query: string) {
  const needsLicence = /\b(need|before|must|provisional)\b/i.test(query);
  const asksCost = /\b(cost|price|fee|how much)\b/i.test(query);
  return {
    quick: asksCost
      ? "The current Theory Test fee is shown on the official GOV.UK booking page. I will not quote a price that I cannot confirm there."
      : needsLicence
        ? "Yes. Before you can book your UK Theory Test, you must first apply for a UK Provisional Driving Licence. Once your application is approved, you can begin preparing for and booking your Theory Test."
        : "Apply for a UK Provisional Driving Licence before you book the official DVSA Theory Test. The current test fee and booking rules are on GOV.UK.",
    steps: [
      "Apply for your Provisional Driving Licence.",
      "Wait for your licence to be approved.",
      "Study for the Theory Test.",
      "Book your Theory Test on GOV.UK.",
      "Pass the Theory Test.",
      "Start Practical Driving Lessons.",
    ],
    requirements: ["UK provisional driving licence"],
    tips: [
      "Apply early to avoid delays.",
      "Study with an official theory test kit before you book.",
      "Book only on GOV.UK.",
      "Check the current fee and rules on the official page before you pay.",
    ],
    mistakes: [
      "Booking the Theory Test before you receive your Provisional Licence.",
      "Using an unofficial booking website.",
      "Quoting a test fee that is not on the official booking page.",
    ],
  };
}

function topicFor(query: string, chunk: KnowledgeChunk) {
  const text = query.toLowerCase();
  if (/\b(evisa|brp|share code|right to work|right to rent|citizenship|indefinite leave|visa)\b/.test(text)) return "immigration";
  if (/\b(drive|driving|theory|provisional|instructor|dvsa|lesson|mot)\b/.test(text)) return "driving";
  if (/\b(gp|nhs|doctor|pharmacy|111|999)\b/.test(text)) return "healthcare";
  if (/\b(bank|account|proof of address)\b/.test(text)) return "banking";
  if (/\b(job|cv|interview|recruit|work)\b/.test(text)) return "jobs";
  if (/\b(rent|flat|accommodation|deposit|tenancy|guarantor|housing)\b/.test(text)) return "rent";
  if (/\b(bus|train|oyster|contactless|railcard|transport)\b/.test(text)) return "transport";
  if (/\b(national insurance|tax|hmrc|ni number)\b/.test(text)) return "systems";
  return chunk.topics.find((item) => followUpByTopic[item]) ?? "arrival";
}
