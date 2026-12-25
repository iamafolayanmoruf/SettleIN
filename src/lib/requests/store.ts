import { notifyAdmins } from "@/lib/admin/notify";
import { saveAccountNotice } from "@/lib/notifications/save";
import { createSupabaseServer } from "@/lib/supabase/server";
import { deskFor } from "./catalog";
import { type RequestHistory, type RequestMessage, type ServiceKind, type ServiceRequest } from "./shared";

export type { RequestMessage, ServiceKind, ServiceRequest } from "./shared";
export { continueHref } from "./shared";

const titles: Record<ServiceKind, string> = {
  accommodation: "Accommodation",
  pickup: "Airport pickup",
  job: "Job support",
  assistance: "Personal assistance",
  driving: "Driving lessons",
  support: "Support",
  removals: "Removals and Relocation Van Services",
  translation: "Document Translation",
  citizenship: "UK Citizenship & Life in the UK Test Preparation",
  cleaning: "Cleaning Services",
  remote_software: "Remote IT Support & Device Assistance",
  career_transition: "Career Transition Support",
  skills: "Skills Development & Learn a New Skill",
};

type MessageRow = {
  id?: string;
  author_role?: string;
  role?: string;
  author_name?: string;
  name?: string;
  body?: string;
  created_at?: string;
  createdAt?: string;
};

type Row = {
  id: string;
  user_id: string | null;
  email: string;
  full_name?: string;
  kind: ServiceKind;
  title: string;
  summary: string;
  status: string;
  admin_reply: string;
  replied_at: string | null;
  closed_at?: string | null;
  created_at: string;
  details?: unknown;
  assignee?: string | null;
  completion_summary?: string | null;
  history?: unknown;
  messages?: MessageRow[] | string | null;
  request_messages?: MessageRow[] | null;
};

function detailMap(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const details: Record<string, string> = {};
  for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
    if (typeof item === "string" || typeof item === "number" || typeof item === "boolean") details[key] = String(item);
  }
  return details;
}

function historyOf(value: unknown): RequestHistory | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const row = value as Record<string, unknown>;
  if (!row.requestId && !row.completionSummary && !row.dateCompleted) return null;
  const list = (input: unknown) => Array.isArray(input) ? input.map((item) => String(item)) : [];
  const conversation = Array.isArray(row.conversation) ? row.conversation.map((item) => {
    const message = item as Record<string, unknown>;
    return {
      id: String(message.id ?? ""),
      role: message.role === "admin" ? "admin" as const : "user" as const,
      name: String(message.name ?? ""),
      body: String(message.body ?? ""),
      createdAt: String(message.createdAt ?? ""),
    };
  }) : [];
  return {
    requestId: String(row.requestId ?? ""),
    requestType: String(row.requestType ?? ""),
    dateCreated: String(row.dateCreated ?? ""),
    dateCompleted: String(row.dateCompleted ?? ""),
    finalStatus: String(row.finalStatus ?? "completed"),
    conversation,
    documents: list(row.documents),
    payments: list(row.payments),
    notes: String(row.notes ?? ""),
    assignee: String(row.assignee ?? ""),
    completionSummary: String(row.completionSummary ?? ""),
  };
}

function messageList(row: Row): RequestMessage[] {
  const raw = row.messages ?? row.request_messages ?? [];
  let parsed: MessageRow[] | unknown = raw;
  if (typeof raw === "string") {
    try {
      parsed = JSON.parse(raw) as MessageRow[];
    } catch {
      return [];
    }
  }
  if (!Array.isArray(parsed)) return [];
  return parsed.map((item) => ({
    id: String(item.id ?? ""),
    role: item.author_role === "admin" || item.role === "admin" ? "admin" as const : "user" as const,
    name: item.author_name || item.name || (item.author_role === "admin" ? "SettlingIN" : "Member"),
    body: item.body ?? "",
    createdAt: item.created_at || item.createdAt || "",
  })).sort((left, right) => left.createdAt.localeCompare(right.createdAt));
}

export function fromServiceRow(row: Row): ServiceRequest {
  return {
    id: row.id,
    userId: row.user_id ?? "",
    email: row.email ?? "",
    fullName: row.full_name ?? "",
    kind: row.kind,
    title: row.title,
    summary: row.summary,
    status: row.status,
    adminReply: row.admin_reply ?? "",
    repliedAt: row.replied_at ?? "",
    closedAt: row.closed_at ?? "",
    createdAt: row.created_at,
    details: detailMap(row.details),
    assignee: row.assignee ?? "",
    completionSummary: row.completion_summary ?? "",
    history: historyOf(row.history),
    messages: messageList(row),
  };
}

export async function recordServiceRequest(input: { id: string; userId: string; email: string; fullName?: string; kind: ServiceKind; summary: string; title?: string; details?: Record<string, string> }) {
  const supabase = await createSupabaseServer();
  if (!supabase) return { ok: false as const, message: "The request could not be stored." };
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { ok: false as const, message: "Sign in again before sending this request." };
  const title = titles[input.kind];
  const { error } = await supabase.from("service_requests").insert({
    id: input.id,
    user_id: input.userId,
    email: input.email.toLowerCase(),
    full_name: (input.fullName ?? "").slice(0, 160),
    kind: input.kind,
    title: (input.title || title).slice(0, 120),
    summary: input.summary.slice(0, 500),
    status: "submitted",
    details: input.details ?? {},
  });
  if (error && !/duplicate|unique/i.test(error.message)) return { ok: false as const, message: error.message };
  if (!error) await notifyAdmins({ kind: input.kind, title: `${input.title || title} from ${input.fullName || input.email}`, body: input.summary, href: deskFor(input.kind), requestId: input.id });
  if (!error) {
    const received = input.kind === "driving"
      ? { title: "Practical lesson request received", body: "Your driving lesson request is with the SettlingIN team. Instructor details will appear in My Requests.", category: "Driving Lessons", href: "/dashboard/bookings" }
      : input.kind === "support"
        ? { title: "Support ticket received", body: "Your support ticket is with the team. Replies will appear in your support chat and Notification Center.", category: "Help Centre", href: "/dashboard/support" }
        : input.kind === "job"
          ? { title: /cv/i.test(input.summary) ? "CV review requested" : "Job request received", body: "Your job support request is with the team. Recommendations and updates will appear here.", category: /cv/i.test(`${input.title} ${input.summary}`) ? "UK CV Assistant" : "Job Support", href: "/dashboard/bookings?category=job" }
          : input.kind === "accommodation"
            ? { title: "Accommodation request received", body: "Your accommodation request is with the team. Property options and viewing updates will appear here.", category: "Accommodation", href: "/dashboard/bookings" }
            : input.kind === "pickup"
              ? { title: "Booking confirmed", body: "Your airport pickup request is saved. Driver and flight updates will appear here.", category: "Airport Pickup", href: "/dashboard/bookings" }
              : { title: "Request received", body: "Your request is with the SettlingIN team.", category: "System Update", href: "/dashboard/bookings" };
    await saveAccountNotice(supabase, { accountId: input.userId, ...received });
  }
  return { ok: true as const, message: "" };
}
