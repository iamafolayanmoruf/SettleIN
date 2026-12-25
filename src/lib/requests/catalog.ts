import type { ServiceKind } from "./shared";

export const requestCategories = ["accommodation", "pickup", "job", "driving", "assistance", "removals", "translation", "citizenship", "cleaning", "remote_software", "career_transition", "skills"] as const;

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
  removals: {
    kind: "removals",
    label: "Removals and Relocation Van Services",
    historyLabel: "Removals history",
    desk: "/admin/removals",
    deskTitle: "Removals Requests",
    startHref: "/removals",
    tint: "bg-[#eaf2ff]",
    icon: "/dashboard/icons/removals-van.svg",
    fields: [
      { key: "city", label: "City" },
      { key: "from", label: "Moving from (Collection Address)" },
      { key: "to", label: "Moving to (Delivery Address)" },
      { key: "luggage", label: "Number of luggage" },
      { key: "date", label: "Preferred date" },
      { key: "van", label: "Van size" },
      { key: "notes", label: "What needs moving" },
      { key: "price", label: "Price" },
      { key: "driverName", label: "Driver" },
      { key: "driverPhone", label: "Driver phone" },
    ],
  },
  translation: {
    kind: "translation",
    label: "Document Translation & Document Explanation",
    historyLabel: "Document request history",
    desk: "/admin/translation",
    deskTitle: "Document Translation Requests",
    startHref: "/document-translation",
    tint: "bg-[#f1ecff]",
    icon: "/dashboard/icons/document-translation.svg",
    fields: [
      { key: "city", label: "City" },
      { key: "document", label: "Document type" },
      { key: "fromLanguage", label: "Translate from" },
      { key: "toLanguage", label: "Translate into" },
      { key: "notes", label: "Notes" },
    ],
  },
  citizenship: {
    kind: "citizenship",
    label: "UK Citizenship & Life in the UK Test Preparation",
    historyLabel: "Citizenship preparation history",
    desk: "/admin/citizenship",
    deskTitle: "Citizenship Preparation Requests",
    startHref: "/citizenship-test",
    tint: "bg-[#eaf2ff]",
    icon: "/dashboard/icons/citizenship-test.svg",
    fields: [
      { key: "city", label: "City" },
      { key: "help", label: "Help needed" },
      { key: "date", label: "Preferred date" },
      { key: "notes", label: "Notes" },
    ],
  },
  cleaning: {
    kind: "cleaning",
    label: "Cleaning Services",
    historyLabel: "Cleaning history",
    desk: "/admin/cleaning",
    deskTitle: "Cleaning Requests",
    startHref: "/cleaning",
    tint: "bg-[#e8f8f1]",
    icon: "/dashboard/icons/cleaning-services.svg",
    fields: [
      { key: "city", label: "City" },
      { key: "property", label: "Property" },
      { key: "date", label: "Preferred date" },
      { key: "notes", label: "What needs cleaning" },
    ],
  },
  remote_software: {
    kind: "remote_software",
    label: "Remote Software Engineer",
    historyLabel: "Remote Software Engineer history",
    desk: "/admin/remote-software",
    deskTitle: "Remote Software Engineer Requests",
    startHref: "/remote-software-engineer",
    tint: "bg-[#eaf2ff]",
    icon: "/dashboard/icons/remote-software.svg",
    fields: [
      { key: "city", label: "City" },
      { key: "notes", label: "What you need" },
    ],
  },
  career_transition: {
    kind: "career_transition",
    label: "Career Transition Support",
    historyLabel: "Career Transition Support history",
    desk: "/admin/career-transition",
    deskTitle: "Career Transition Support Requests",
    startHref: "/career-transition",
    tint: "bg-[#e8f8f1]",
    icon: "/dashboard/icons/career-transition.svg",
    fields: [
      { key: "city", label: "City" },
      { key: "currentRole", label: "Current role" },
      { key: "targetRole", label: "Role you want" },
      { key: "help", label: "Help needed" },
      { key: "notes", label: "Notes" },
    ],
  },
  skills: {
    kind: "skills",
    label: "Skills Development & Learn a New Skill",
    historyLabel: "Skills Development history",
    desk: "/admin/skills",
    deskTitle: "Skills Development Requests",
    startHref: "/skills-development",
    tint: "bg-[#f1ecff]",
    icon: "/dashboard/icons/skills-development.svg",
    fields: [
      { key: "reference", label: "Reference" },
      { key: "profession", label: "Profession" },
      { key: "skill", label: "Skill" },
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
