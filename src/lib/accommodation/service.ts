import { writeAudit } from "@/lib/admin/audit";
import { notifyAdmins } from "@/lib/admin/notify";
import { createServiceClient, createSupabaseServer } from "@/lib/supabase/server";
import { requestStatuses } from "./options";
import { fileList, fileSave } from "./store";
import type { AccommodationRequest, RequestStatus } from "./types";

type Row = {
  id: string;
  user_id: string;
  full_name: string;
  email: string;
  phone: string;
  city: string;
  area: string;
  postcode_district: string;
  accommodation_type: string;
  budget: string;
  move_in_date: string;
  stay_length: string;
  occupants: string;
  furnished: string;
  bills_included: boolean;
  student: boolean;
  university: string;
  pets: "yes" | "no";
  parking: "yes" | "no";
  roommate: "yes" | "no";
  notes: string;
  status: RequestStatus;
  partner_id: string;
  partner_name: string;
  internal_notes: string;
  created_at: string;
};

function fromRow(row: Row): AccommodationRequest {
  return {
    id: row.id,
    userId: row.user_id,
    fullName: row.full_name,
    email: row.email,
    phone: row.phone,
    city: row.city,
    area: row.area,
    postcodeDistrict: row.postcode_district ?? "",
    accommodationType: row.accommodation_type,
    budget: row.budget,
    moveInDate: String(row.move_in_date).slice(0, 10),
    stayLength: row.stay_length,
    occupants: row.occupants,
    furnished: row.furnished,
    billsIncluded: row.bills_included,
    student: row.student,
    university: row.university,
    pets: row.pets,
    parking: row.parking,
    roommate: row.roommate === "yes" ? "yes" : "no",
    notes: row.notes,
    status: row.status,
    partnerId: row.partner_id,
    partnerName: row.partner_name,
    internalNotes: row.internal_notes,
    createdAt: row.created_at,
  };
}

function toRow(request: AccommodationRequest): Row {
  return {
    id: request.id,
    user_id: request.userId,
    full_name: request.fullName,
    email: request.email,
    phone: request.phone,
    city: request.city,
    area: request.area,
    postcode_district: request.postcodeDistrict,
    accommodation_type: request.accommodationType,
    budget: request.budget,
    move_in_date: request.moveInDate,
    stay_length: request.stayLength,
    occupants: request.occupants,
    furnished: request.furnished,
    bills_included: request.billsIncluded,
    student: request.student,
    university: request.university,
    pets: request.pets,
    parking: request.parking,
    roommate: request.roommate,
    notes: request.notes,
    status: request.status,
    partner_id: request.partnerId,
    partner_name: request.partnerName,
    internal_notes: request.internalNotes,
    created_at: request.createdAt,
  };
}

export function newRequestId() {
  const stamp = Date.now().toString(36).toUpperCase().slice(-4);
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `ACC-${stamp}${rand}`;
}

export async function createAccommodationRequest(request: AccommodationRequest) {
  const supabase = await createSupabaseServer();
  if (supabase && isUuid(request.userId)) {
    const { error } = await supabase.from("accommodation_requests").insert(toRow(request));
    if (!error) {
      await notifyAdmins({ kind: "accommodation", title: `Accommodation request from ${request.fullName}`, body: `${request.city} · ${request.accommodationType}`, href: "/admin/accommodation" });
      return request;
    }
  }
  await fileSave(request);
  return request;
}

export async function listMyAccommodationRequests(userId: string, email: string) {
  const supabase = await createSupabaseServer();
  if (supabase && isUuid(userId)) {
    const { data, error } = await supabase.from("accommodation_requests").select("*").eq("user_id", userId).order("created_at", { ascending: false });
    if (!error && data) return (data as Row[]).map(fromRow);
  }
  const all = await fileList();
  return all.filter((item) => item.userId === userId || item.email.toLowerCase() === email.toLowerCase());
}

export async function listAccommodationRequests() {
  const session = await createSupabaseServer();
  if (session) {
    await session.auth.getUser();
    const { data, error } = await session.from("accommodation_requests").select("*").order("created_at", { ascending: false });
    if (!error && data && data.length > 0) return (data as Row[]).map(fromRow);
  }
  const admin = createServiceClient();
  if (admin) {
    const { data, error } = await admin.from("accommodation_requests").select("*").order("created_at", { ascending: false });
    if (!error && data) return (data as Row[]).map(fromRow);
  }
  return fileList();
}

export async function updateAccommodationRequest(id: string, patch: { status?: RequestStatus; partnerId?: string; partnerName?: string; internalNotes?: string }) {
  if (patch.status && !requestStatuses.includes(patch.status)) throw new Error("Choose a valid status.");
  const changes: Record<string, string> = {};
  if (patch.status) changes.status = patch.status;
  if (patch.partnerId !== undefined) changes.partner_id = patch.partnerId;
  if (patch.partnerName !== undefined) changes.partner_name = patch.partnerName;
  if (patch.internalNotes !== undefined) changes.internal_notes = patch.internalNotes;
  const session = await createSupabaseServer();
  if (session) {
    const { data, error } = await session.from("accommodation_requests").update(changes).eq("id", id).select("*").maybeSingle();
    if (!error && data) {
      await writeAudit({ admin: "super-admin", action: "update-accommodation", target: id, ip: "server", status: "ok" });
      return fromRow(data as Row);
    }
  }
  const admin = createServiceClient();
  if (admin) {
    const { data, error } = await admin.from("accommodation_requests").update(changes).eq("id", id).select("*").maybeSingle();
    if (error) throw new Error(error.message);
    if (data) {
      await writeAudit({ admin: "super-admin", action: "update-accommodation", target: id, ip: "server", status: "ok" });
      return fromRow(data as Row);
    }
  }
  const all = await fileList();
  const current = all.find((item) => item.id === id);
  if (!current) throw new Error("That request could not be found.");
  const next = { ...current, ...patch };
  await fileSave(next);
  return next;
}

function isUuid(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}
