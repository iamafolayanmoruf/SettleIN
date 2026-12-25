import { formatHelpAnswer, mistakesFrom, quickFrom, requirementsFrom, stepsFrom, tipsFrom } from "./format";
import { knowledgeBase, localPlaceNote } from "./knowledge";
import type { AssistantProfile, AssistantReply, ChatTurn, KnowledgeChunk, Source } from "./types";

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
};

const helpByTopic: Record<string, string[]> = {
  jobs: ["We can help you build a UK-standard CV.", "We can help you prepare for interviews.", "We can connect you with recruitment support for your job search."],
  rent: ["We can assist you in finding accommodation."],
  arrival: ["We can arrange airport pickup."],
  driving: ["We can connect you with affordable driving instructors."],
  healthcare: [],
  banking: [],
  transport: [],
  systems: [],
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
    quick: "I do not have a reliable answer for that, so I will not guess. Use the official guidance, or open a support ticket if you still need help.",
    explanation,
    text: explanation,
    sources: [
      { label: "GOV.UK", href: "https://www.gov.uk/" },
      { label: "SettlingIN help", href: "/help" },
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

export function reply(messages: ChatTurn[], profile: AssistantProfile): AssistantReply {
  const query = retrievalQuery(messages);
  if (/\b(suicid|kill myself|end my life|self-harm|want to die)\b/i.test(query)) return crisisReply();
  if (/\bvisa\b/i.test(query) && /\b(grant|granted|approve|approved|chance|guarantee)\b/i.test(query)) {
    const explanation = `${opening(profile, true)} No. SettlingIN is not a law firm and does not assess visa applications. Whether a visa is granted is a decision for the Home Office on your own evidence. Use the current GOV.UK guidance, or a regulated adviser if the question is about your case. ${note}`.trim();
    return structured({
      quick: "No. SettlingIN cannot tell you whether a visa will be granted. That decision belongs to the Home Office, based on your own evidence.",
      explanation,
      text: explanation,
      sources: [{ label: "GOV.UK visas and immigration", href: "https://www.gov.uk/browse/visas-immigration" }],
      topic: "systems",
      help: [],
      steps: ["Read the current GOV.UK visa guidance for your route.", "Check the decision and conditions on your own record.", "Speak to a regulated adviser if the question is about your case."],
      requirements: ["Your own visa decision or application evidence", "The current GOV.UK guidance for your route"],
      tips: ["Keep copies of your immigration documents.", "Read the official page before you rely on a forum answer."],
      mistakes: ["Treating a general chat as a visa decision.", "Assuming a classmate's visa conditions are the same as yours."],
    });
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
  return structured({
    quick: quickFrom(lead.chunk.text),
    explanation,
    text: `${lead.chunk.text} ${extra?.chunk.text ?? ""}`,
    sources: uniqueOfficial.length > 0 ? uniqueOfficial : [...sources.values()],
    topic,
    query,
    ...(lead.chunk.id === "driving-licence" ? drivingGuide(query) : {}),
  });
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
  if (/\b(driv|theory|provisional|instructor|dvsa|lesson)\b/.test(text)) return "driving";
  if (/\b(gp|nhs|doctor|pharmacy|111|999)\b/.test(text)) return "healthcare";
  if (/\b(bank|account|proof of address)\b/.test(text)) return "banking";
  if (/\b(job|cv|interview|recruit|share code|work)\b/.test(text)) return "jobs";
  if (/\b(rent|flat|accommodation|deposit|tenancy)\b/.test(text)) return "rent";
  if (/\b(bus|train|oyster|contactless|railcard|transport)\b/.test(text)) return "transport";
  if (/\b(national insurance|tax|hmrc|ni number|evisa)\b/.test(text)) return "systems";
  return chunk.topics.find((item) => followUpByTopic[item]) ?? "arrival";
}
