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
  startHref: string;
  tint: string;
  icon: string;
  fields: RequestField[];
};

export const categoryCatalog: Record<RequestCategory, RequestCategoryConfig> = {
  accommodation: {
    kind: "accommodation",
    label: "Accommodation",
    historyLabel: "Accommodation history",
    desk: "/admin/accommodation",
    deskTitle: "Accommodation Requests",
    startHref: "/accommodation",
    tint: "bg-[#eaf2ff]",
    icon: "/dashboard/icons/95ae1c335291eefb.svg",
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
    startHref: "/airport-pickup",
    tint: "bg-[#fff3e5]",
    icon: "/dashboard/icons/1b04697303b23287.svg",
    fields: [
      { key: "pickupDate", label: "Pickup date" },
      { key: "pickupTime", label: "Pickup time" },
      { key: "airport", label: "Airport" },
      { key: "flight", label: "Flight" },
      { key: "dropOff", label: "Drop-off" },
      { key: "passengers", label: "Passengers" },
      { key: "luggage", label: "Luggage" },
      { key: "driverName", label: "Driver partner" },
      { key: "driverPhone", label: "Driver phone" },
      { key: "driverPlate", label: "Number plate" },
      { key: "fare", label: "Fare" },
      { key: "rideStatus", label: "Ride status" },
      { key: "rideStartedAt", label: "Ride started" },
      { key: "driverCompletedAt", label: "Driver completed" },
      { key: "memberConfirmedAt", label: "Member confirmed" },
      { key: "earningStatus", label: "Driver funds" },
    ],
  },
  job: {
    kind: "job",
    label: "Job Support",
    historyLabel: "Job Support history",
    desk: "/admin/jobs",
    deskTitle: "Job Requests",
    startHref: "/recruitment",
    tint: "bg-[#e8f8f1]",
    icon: "/dashboard/icons/5334b0af52859d2d.svg",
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
    label: "Driving Lesson Assistant",
    historyLabel: "Driving lesson history",
    desk: "/admin/driving",
    deskTitle: "Driving Lesson Requests",
    startHref: "/driving-lessons",
    tint: "bg-[#eaf2ff]",
    icon: "/dashboard/icons/6001e314a802771e.svg",
    fields: [
      { key: "name", label: "Name" },
      { key: "email", label: "Email" },
      { key: "city", label: "City" },
      { key: "postcode", label: "Preferred postcode" },
      { key: "days", label: "Preferred lesson days" },
      { key: "times", label: "Preferred lesson times" },
      { key: "transmission", label: "Transmission" },
      { key: "lessonCount", label: "Number of lessons" },
      { key: "notes", label: "Additional notes" },
    ],
  },
  assistance: {
    kind: "assistance",
    label: "Personal assistant",
    historyLabel: "Personal assistant history",
    desk: "/admin/assistance",
    deskTitle: "Personal Assistant Requests",
    startHref: "/assistance",
    tint: "bg-[#fdeef0]",
    icon: "/dashboard/icons/765cdce5b3de1988.svg",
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
