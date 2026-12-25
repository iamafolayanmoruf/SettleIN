export type DrivingInstructor = {
  id: string;
  name: string;
  school: string;
  location: string;
  transmission: "Manual" | "Automatic" | "Manual and automatic";
  pricePerHour: string;
  discount: string;
  phone: string;
  whatsapp: string;
  availability: string;
  experience: string;
  rating: string;
};

const transmissions = new Set(["Manual", "Automatic", "Manual and automatic"]);

export function parseDrivingInstructors(value: string | undefined) {
  if (!value?.trim()) return [] as DrivingInstructor[];
  try {
    const parsed = JSON.parse(value) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.flatMap((item) => {
      if (!item || typeof item !== "object") return [];
      const row = item as Record<string, unknown>;
      const name = String(row.name ?? "").trim();
      if (!name) return [];
      const transmission = String(row.transmission ?? "Manual");
      return [{
        id: String(row.id ?? name).slice(0, 80),
        name: name.slice(0, 120),
        school: String(row.school ?? "").trim().slice(0, 160),
        location: String(row.location ?? "").trim().slice(0, 160),
        transmission: transmissions.has(transmission) ? transmission as DrivingInstructor["transmission"] : "Manual",
        pricePerHour: String(row.pricePerHour ?? "").trim().slice(0, 40),
        discount: String(row.discount ?? "").trim().slice(0, 160),
        phone: String(row.phone ?? "").trim().slice(0, 40),
        whatsapp: String(row.whatsapp ?? "").trim().slice(0, 40),
        availability: String(row.availability ?? "").trim().slice(0, 200),
        experience: String(row.experience ?? "").trim().slice(0, 80),
        rating: String(row.rating ?? "").trim().slice(0, 80),
      }];
    });
  } catch {
    return [];
  }
}

export function cleanDrivingInstructors(value: unknown) {
  if (!Array.isArray(value)) return [] as DrivingInstructor[];
  return parseDrivingInstructors(JSON.stringify(value)).slice(0, 8);
}

export const drivingStatuses = ["submitted", "instructor_assigned", "in_progress", "completed"] as const;

export function drivingStatusLabel(status: string) {
  if (status === "instructor_assigned" || status === "matches_found") return "Instructor assigned";
  if (status === "in_progress" || status === "driver_assigned") return "In progress";
  if (status === "completed" || status === "closed") return "Completed";
  if (status === "cancelled") return "Cancelled";
  return "Pending";
}
