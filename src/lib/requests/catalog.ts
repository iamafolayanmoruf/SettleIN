import type { ServiceKind } from "./shared";

export const requestCategories = ["accommodation", "pickup", "job", "driving", "assistance"] as const;

export type RequestCategory = (typeof requestCategories)[number];

export type RequestField = { key: string; label: string };

export type RequestCategoryConfig = {
  kind: RequestCategory;
  label: string;
  historyLabel: string;
  desk: string;
  deskTitle: string;
  fields: RequestField[];
};

export const categoryCatalog: Record<RequestCategory, RequestCategoryConfig> = {
  accommodation: {
    kind: "accommodation",
    label: "Accommodation",
    historyLabel: "Accommodation history",
    desk: "/admin/accommodation",
    deskTitle: "Accommodation Requests",
    fields: [
      { key: "destination", label: "Destination" },
      { key: "area", label: "Area" },
      { key: "checkIn", label: "Check-in" },
      { key: "stay", label: "Stay" },
      { key: "guests", label: "Guests" },
      { key: "budget", label: "Budget" },
      { key: "type", label: "Accommodation type" },
      { key: "requirements", label: "Special requirements" },
    ],
  },
  pickup: {
    kind: "pickup",
    label: "Airport pickup",
    historyLabel: "Airport pickup history",
    desk: "/admin/pickups",
    deskTitle: "Airport Pickup Requests",
    fields: [
      { key: "pickupDate", label: "Pickup date" },
      { key: "pickupTime", label: "Pickup time" },
      { key: "airport", label: "Airport" },
      { key: "flight", label: "Flight" },
      { key: "dropOff", label: "Drop-off" },
      { key: "passengers", label: "Passengers" },
      { key: "luggage", label: "Luggage" },
    ],
  },
  job: {
    kind: "job",
    label: "Job support",
    historyLabel: "Job support history",
    desk: "/admin/jobs",
    deskTitle: "Job Requests",
    fields: [
      { key: "city", label: "City" },
      { key: "jobType", label: "Job type" },
      { key: "industry", label: "Industry" },
      { key: "experience", label: "Experience" },
      { key: "position", label: "Desired position" },
      { key: "cv", label: "CV" },
      { key: "requirements", label: "Application requirements" },
    ],
  },
  driving: {
    kind: "driving",
    label: "Driver lessons",
    historyLabel: "Driver lesson history",
    desk: "/admin/driving",
    deskTitle: "Driver Lesson Requests",
    fields: [
      { key: "city", label: "City" },
      { key: "license", label: "Licence type" },
      { key: "country", label: "Country" },
      { key: "experience", label: "Driving experience" },
      { key: "schedule", label: "Preferred schedule" },
      { key: "documents", label: "Documents" },
      { key: "training", label: "Training" },
    ],
  },
  assistance: {
    kind: "assistance",
    label: "Personal assistant",
    historyLabel: "Personal assistant history",
    desk: "/admin/assistance",
    deskTitle: "Personal Assistant Requests",
    fields: [
      { key: "service", label: "Requested service" },
      { key: "task", label: "Task" },
      { key: "priority", label: "Priority" },
      { key: "deadline", label: "Deadline" },
      { key: "contact", label: "Preferred contact" },
      { key: "city", label: "City" },
    ],
  },
};

export function isRequestCategory(kind: string): kind is RequestCategory {
  return requestCategories.includes(kind as RequestCategory);
}

export function categoryFor(kind: ServiceKind) {
  return isRequestCategory(kind) ? categoryCatalog[kind] : null;
}

export function deskFor(kind: ServiceKind) {
  return categoryFor(kind)?.desk ?? "/admin/messages";
}

const missing = "Not provided yet";

export function fieldValue(details: Record<string, string>, key: string) {
  const value = details[key]?.trim();
  return value || missing;
}

export function detailRecord(input: Record<string, string | number | boolean | null | undefined>) {
  const details: Record<string, string> = {};
  for (const [key, value] of Object.entries(input)) {
    if (value === null || value === undefined) continue;
    const text = String(value).trim();
    if (text) details[key] = text.slice(0, 500);
  }
  return details;
}
