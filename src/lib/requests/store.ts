import { notifyAdmins } from "@/lib/admin/notify";
import { createSupabaseServer } from "@/lib/supabase/server";

export type ServiceKind = "accommodation" | "pickup" | "job" | "assistance";

export type ServiceRequest = {
  id: string;
  userId: string;
  email: string;
  kind: ServiceKind;
  title: string;
  summary: string;
  status: string;
  adminReply: string;
  repliedAt: string;
  createdAt: string;
};

const titles: Record<ServiceKind, string> = {
  accommodation: "Accommodation",
  pickup: "Airport pickup",
  job: "Job support",
  assistance: "Personal assistance",
};

const desks: Record<ServiceKind, string> = {
  accommodation: "/admin/accommodation",
  pickup: "/admin/pickups",
  job: "/admin/jobs",
  assistance: "/admin/assistance",
};

type Row = {
  id: string;
  user_id: string | null;
  email: string;
  kind: ServiceKind;
  title: string;
  summary: string;
  status: string;
  admin_reply: string;
  replied_at: string | null;
  created_at: string;
};

export function fromServiceRow(row: Row): ServiceRequest {
  return {
    id: row.id,
    userId: row.user_id ?? "",
    email: row.email,
    kind: row.kind,
    title: row.title,
    summary: row.summary,
    status: row.status,
    adminReply: row.admin_reply ?? "",
    repliedAt: row.replied_at ?? "",
    createdAt: row.created_at,
  };
}

export async function recordServiceRequest(input: { id: string; userId: string; email: string; kind: ServiceKind; summary: string }) {
  const supabase = await createSupabaseServer();
  if (!supabase) return { ok: false as const, message: "The request could not be stored." };
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { ok: false as const, message: "Sign in again before sending this request." };
  const title = titles[input.kind];
  const { error } = await supabase.from("service_requests").insert({
    id: input.id,
    user_id: input.userId,
    email: input.email.toLowerCase(),
    kind: input.kind,
    title,
    summary: input.summary.slice(0, 500),
    status: "submitted",
  });
  if (error && !/duplicate|unique/i.test(error.message)) return { ok: false as const, message: error.message };
  if (!error) await notifyAdmins({ kind: input.kind, title: `${title} request from ${input.email}`, body: input.summary, href: desks[input.kind] });
  return { ok: true as const, message: "" };
}

export function continueHref(kind: ServiceKind) {
  if (kind === "accommodation") return "/accommodation";
  if (kind === "pickup") return "/airport-pickup";
  if (kind === "job") return "/recruitment";
  return "/assistance";
}
