import { randomUUID } from "node:crypto";
import { hideRemovalsDriverContact, priceLabel, removalsStatusLabel } from "@/lib/removals/workflow";
import { detailRecord } from "@/lib/requests/catalog";
import { localServiceBySlug } from "@/lib/requests/local-services";
import { fromServiceRow, recordServiceRequest } from "@/lib/requests/store";
import { createSupabaseServer } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

async function signedInUser() {
  const supabase = await createSupabaseServer();
  if (!supabase) return null;
  const { data } = await supabase.auth.getUser();
  const user = data.user;
  if (!user?.email || !user.email_confirmed_at) return null;
  return user;
}

export async function GET(request: Request) {
  const user = await signedInUser();
  if (!user?.email) return Response.json({ message: "Sign in to see your requests." }, { status: 401 });
  const service = localServiceBySlug(new URL(request.url).searchParams.get("service") ?? "");
  if (!service) return Response.json({ message: "Choose a service." }, { status: 400 });
  const supabase = await createSupabaseServer();
  const stored = supabase
    ? await supabase.from("service_requests").select("id, user_id, email, full_name, kind, title, summary, status, admin_reply, replied_at, created_at, details").eq("user_id", user.id).eq("kind", service.kind).order("created_at", { ascending: false })
    : { data: [] };
  const requests = (stored.data ?? []).map((row) => {
    const request = hideRemovalsDriverContact(fromServiceRow(row));
    return {
      id: request.id,
      summary: request.summary,
      createdAt: request.createdAt,
      adminReply: request.adminReply,
      status: request.status,
      statusLabel: service.kind === "removals" ? removalsStatusLabel(request.status) : request.status,
      price: service.kind === "removals" ? priceLabel(request.details.pricePence || "") : "",
      driverName: service.kind === "removals" ? request.details.driverName || "" : "",
      driverPhone: service.kind === "removals" ? request.details.driverPhone || "" : "",
    };
  });
  return Response.json({ requests });
}

export async function POST(request: Request) {
  const user = await signedInUser();
  if (!user?.email) return Response.json({ message: "Create an account and confirm your email before sending this request." }, { status: 401 });
  const body = (await request.json().catch(() => null)) as { service?: unknown; fields?: unknown } | null;
  const service = localServiceBySlug(typeof body?.service === "string" ? body.service : "");
  if (!service) return Response.json({ message: "Choose a service." }, { status: 400 });
  if (service.slug === "citizenship") return Response.json({ message: "This service is no longer offered." }, { status: 410 });
  const input = body?.fields && typeof body.fields === "object" && !Array.isArray(body.fields) ? body.fields as Record<string, unknown> : {};
  const fields: Record<string, string> = {};
  for (const field of service.fields) {
    const value = input[field.key];
    const raw = typeof value === "string" ? value.trim() : "";
    if (field.type === "number") {
      if (field.required && !/^[1-9]\d{0,2}$/.test(raw)) return Response.json({ message: "Enter the number of luggage." }, { status: 400 });
      if (raw) fields[field.key] = raw;
      continue;
    }
    if (field.required && raw.length < 2 && field.type !== "select") return Response.json({ message: `Enter ${field.label.toLowerCase()}.` }, { status: 400 });
    if (field.type === "select") {
      const options = "options" in field ? field.options : [];
      if (!(options as readonly string[]).includes(raw)) return Response.json({ message: `Choose ${field.label.toLowerCase()}.` }, { status: 400 });
    }
    if (field.type === "date" && raw && !/^\d{4}-\d{2}-\d{2}$/.test(raw)) return Response.json({ message: "Choose a valid date." }, { status: 400 });
    if (field.type === "text" && raw.length > (field.key === "from" || field.key === "to" ? 240 : 160)) return Response.json({ message: `Keep ${field.label.toLowerCase()} under ${field.key === "from" || field.key === "to" ? 240 : 160} characters.` }, { status: 400 });
    if (field.type === "textarea" && raw.length > 1000) return Response.json({ message: "Keep the note under 1,000 characters." }, { status: 400 });
    if (raw) fields[field.key] = raw;
  }
  const summary = service.fields.map((field) => fields[field.key]).filter(Boolean).join(" · ");
  const id = randomUUID();
  const details = detailRecord(fields);
  if (service.kind === "removals") {
    const supabase = await createSupabaseServer();
    const profile = supabase ? await supabase.from("profiles").select("first_name, last_name, phone").eq("id", user.id).maybeSingle() : { data: null };
    details.memberName = [profile.data?.first_name, profile.data?.last_name].filter(Boolean).join(" ");
    details.memberPhone = profile.data?.phone || "";
  }
  const saved = await recordServiceRequest({
    id,
    userId: user.id,
    email: user.email,
    kind: service.kind,
    title: service.title,
    summary,
    details,
  });
  if (!saved.ok) return Response.json({ message: saved.message }, { status: 500 });
  return Response.json({ request: { id, summary, createdAt: new Date().toISOString(), status: "submitted", statusLabel: service.kind === "removals" ? "Request Pending" : "submitted" } });
}
