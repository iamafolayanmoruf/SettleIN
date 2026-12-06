import { notifyAdmins } from "@/lib/admin/notify";
import { createSupabaseServer } from "@/lib/supabase/server";
import { type RequestMessage, type ServiceKind, type ServiceRequest } from "./shared";

export type { RequestMessage, ServiceKind, ServiceRequest } from "./shared";
export { continueHref } from "./shared";

const titles: Record<ServiceKind, string> = {
  accommodation: "Accommodation",
  pickup: "Airport pickup",
  job: "Job support",
  assistance: "Personal assistance",
  driving: "Driving lessons",
  support: "Support",
};

const desks: Record<ServiceKind, string> = {
  accommodation: "/admin/accommodation",
  pickup: "/admin/pickups",
  job: "/admin/jobs",
  assistance: "/admin/assistance",
  driving: "/admin/driving",
  support: "/admin/messages",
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
  messages?: MessageRow[] | string | null;
  request_messages?: MessageRow[] | null;
};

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
    messages: messageList(row),
  };
}

export async function recordServiceRequest(input: { id: string; userId: string; email: string; fullName?: string; kind: ServiceKind; summary: string; title?: string }) {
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
  });
  if (error && !/duplicate|unique/i.test(error.message)) return { ok: false as const, message: error.message };
  if (!error) await notifyAdmins({ kind: input.kind, title: `${input.title || title} from ${input.fullName || input.email}`, body: input.summary, href: desks[input.kind], requestId: input.id });
  return { ok: true as const, message: "" };
}
