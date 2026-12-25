export type ServiceKind = "accommodation" | "pickup" | "job" | "assistance" | "driving" | "support";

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
  return "/assistance";
}

export function requestKindLabel(kind: ServiceKind) {
  if (kind === "accommodation") return "Accommodation";
  if (kind === "pickup") return "Airport pickup";
  if (kind === "job") return "Job request";
  if (kind === "driving") return "Driving Lesson Assistant";
  if (kind === "support") return "Support";
  return "Personal assistance";
}
