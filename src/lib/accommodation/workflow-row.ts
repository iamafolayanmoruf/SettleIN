import type { AccommodationRequest } from "./types";
import { readWorkflow, type StayWorkflow } from "./workflow";

export type WorkflowRow = Record<string, unknown>;

export function fromRowLike(row: WorkflowRow): AccommodationRequest & { workflow: StayWorkflow } {
  const createdAt = String(row.created_at ?? "");
  return {
    id: String(row.id ?? ""),
    userId: String(row.user_id ?? ""),
    fullName: String(row.full_name ?? ""),
    email: String(row.email ?? ""),
    phone: String(row.phone ?? ""),
    city: String(row.city ?? ""),
    area: String(row.area ?? ""),
    postcodeDistrict: String(row.postcode_district ?? ""),
    accommodationType: String(row.accommodation_type ?? ""),
    budget: String(row.budget ?? ""),
    moveInDate: String(row.move_in_date ?? "").slice(0, 10),
    stayLength: String(row.stay_length ?? ""),
    occupants: String(row.occupants ?? ""),
    furnished: String(row.furnished ?? ""),
    billsIncluded: Boolean(row.bills_included),
    student: Boolean(row.student),
    university: String(row.university ?? ""),
    pets: row.pets === "yes" ? "yes" : "no",
    parking: row.parking === "yes" ? "yes" : "no",
    roommate: row.roommate === "yes" ? "yes" : "no",
    notes: String(row.notes ?? ""),
    status: (row.status as AccommodationRequest["status"]) || "submitted",
    partnerId: String(row.partner_id ?? ""),
    partnerName: String(row.partner_name ?? ""),
    internalNotes: String(row.internal_notes ?? ""),
    createdAt,
    workflow: readWorkflow(row.workflow, createdAt),
  };
}
