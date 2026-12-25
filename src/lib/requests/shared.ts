export type ServiceKind = "accommodation" | "pickup" | "job" | "assistance" | "driving" | "support" | "removals" | "translation" | "citizenship" | "cleaning" | "remote_software" | "career_transition" | "skills";

export type RequestMessage = {
  id: string;
  role: "user" | "admin";
  name: string;
  body: string;
  createdAt: string;
};

export type RequestHistory = {
  requestId: string;
  requestType: string;
  dateCreated: string;
  dateCompleted: string;
  finalStatus: string;
  conversation: RequestMessage[];
  documents: string[];
  payments: string[];
  notes: string;
  assignee: string;
  completionSummary: string;
};

export type ServiceRequest = {
  id: string;
  userId: string;
  email: string;
  fullName: string;
  kind: ServiceKind;
  title: string;
  summary: string;
  status: string;
  adminReply: string;
  repliedAt: string;
  closedAt: string;
  createdAt: string;
  details: Record<string, string>;
  assignee: string;
  completionSummary: string;
  history: RequestHistory | null;
  messages: RequestMessage[];
};

const finished = new Set(["closed", "completed", "cancelled"]);

export function requestIsOpen(status: string) {
  return !finished.has(status);
}

export function continueHref(kind: ServiceKind) {
  if (kind === "accommodation") return "/accommodation";
  if (kind === "pickup") return "/airport-pickup";
  if (kind === "job") return "/recruitment";
  if (kind === "driving") return "/driving-lessons";
  if (kind === "support") return "/dashboard/support";
  if (kind === "removals") return "/removals";
  if (kind === "translation") return "/document-translation";
  if (kind === "citizenship") return "/citizenship-test";
  if (kind === "cleaning") return "/cleaning";
  if (kind === "remote_software") return "/remote-it-support";
  if (kind === "career_transition") return "/career-transition";
  if (kind === "skills") return "/skills-development";
  return "/assistance";
}

export function requestKindLabel(kind: ServiceKind) {
  if (kind === "accommodation") return "Accommodation";
  if (kind === "pickup") return "Airport pickup";
  if (kind === "job") return "Job request";
  if (kind === "driving") return "Driving Lesson Assistant";
  if (kind === "support") return "Support";
  if (kind === "removals") return "Removals and Relocation Van Services";
  if (kind === "translation") return "Document Translation";
  if (kind === "citizenship") return "UK Citizenship & Life in the UK Test Preparation";
  if (kind === "cleaning") return "Cleaning Services";
  if (kind === "remote_software") return "Remote IT Support & Device Assistance";
  if (kind === "career_transition") return "Career Transition Support";
  if (kind === "skills") return "Skills Development & Learn a New Skill";
  return "Personal assistance";
}
