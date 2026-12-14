import { notifyAdmins } from "@/lib/admin/notify";
import { createServiceClient, createSupabaseServer } from "@/lib/supabase/server";
import type { AccommodationRequest } from "./types";
import { fromRowLike, type WorkflowRow } from "./workflow-row";
import { legacyStatus, type StayWorkflow } from "./workflow";

export async function loadOwnedStay(userId: string, id: string) {
  const supabase = await createSupabaseServer();
  if (!supabase) return null;
  const { data, error } = await supabase.from("accommodation_requests").select("*").eq("id", id).eq("user_id", userId).maybeSingle();
  if (error || !data) return null;
  return fromRowLike(data as WorkflowRow);
}

export async function loadAnyStay(id: string) {
  const admin = createServiceClient();
  const supabase = admin ?? (await createSupabaseServer());
  if (!supabase) return null;
  const { data, error } = await supabase.from("accommodation_requests").select("*").eq("id", id).maybeSingle();
  if (error || !data) return null;
  return fromRowLike(data as WorkflowRow);
}

export async function listStays() {
  const admin = createServiceClient();
  const supabase = admin ?? (await createSupabaseServer());
  if (!supabase) return [] as ReturnType<typeof fromRowLike>[];
  const { data, error } = await supabase.from("accommodation_requests").select("*").order("created_at", { ascending: false });
  if (error || !data) return [];
  return (data as WorkflowRow[]).map(fromRowLike);
}

export async function saveStay(request: AccommodationRequest, workflow: StayWorkflow, notice?: { subject: string; body: string }) {
  const admin = createServiceClient();
  const supabase = admin ?? (await createSupabaseServer());
  if (!supabase) throw new Error("The database is not connected.");
  const { error } = await supabase.from("accommodation_requests").update({ workflow, status: legacyStatus(workflow.stage) }).eq("id", request.id);
  if (error) throw new Error(error.message);
  await supabase.from("service_requests").update({ status: workflow.stage }).eq("id", request.id);
  if (notice && request.userId) {
    await supabase.from("account_notices").insert({ account_id: request.userId, channel: "in_app", subject: notice.subject, body: notice.body });
  }
  return workflow;
}

export async function deleteStay(id: string) {
  const admin = createServiceClient() ?? (await createSupabaseServer());
  if (!admin) throw new Error("The database is not connected.");
  const removed = await admin.rpc("delete_accommodation_request", { target_id: id });
  if (removed.error) {
    await admin.from("request_messages").delete().eq("request_id", id);
    await admin.from("admin_notifications").delete().eq("request_id", id);
    const service = await admin.from("service_requests").delete().eq("id", id);
    const stay = await admin.from("accommodation_requests").delete().eq("id", id);
    if (service.error) throw new Error(service.error.message);
    if (stay.error) throw new Error(stay.error.message);
  }
  const stillThere = await admin.from("service_requests").select("id").eq("id", id).maybeSingle();
  if (stillThere.error) throw new Error(stillThere.error.message);
  if (stillThere.data) throw new Error("The request is still on the member's dashboard.");
}

export async function tellSupport(title: string, body: string, requestId: string) {
  await notifyAdmins({ kind: "accommodation", title, body, href: "/admin/accommodation", requestId });
}
