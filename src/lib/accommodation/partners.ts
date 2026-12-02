import type { AccommodationPartner, AccommodationRequest } from "./types";

export const partners: AccommodationPartner[] = [
  { id: "harbour-lets", name: "Harbour Lets", kind: "letting_agency", cities: ["London", "Bristol", "Cardiff"], email: "partners@settlingin.uk" },
  { id: "north-line", name: "North Line Homes", kind: "letting_agency", cities: ["Manchester", "Leeds", "Liverpool", "Sheffield"], email: "partners@settlingin.uk" },
  { id: "midlands-keys", name: "Midlands Keys", kind: "estate_agent", cities: ["Birmingham", "Nottingham", "Leicester", "Coventry"], email: "partners@settlingin.uk" },
  { id: "campus-stay", name: "Campus Stay", kind: "student", cities: [], email: "partners@settlingin.uk" },
  { id: "quiet-rooms", name: "Quiet Rooms", kind: "landlord", cities: ["London", "Manchester", "Birmingham"], email: "partners@settlingin.uk" },
  { id: "first-month", name: "First Month Relocation", kind: "relocation", cities: [], email: "partners@settlingin.uk" },
  { id: "scotland-house", name: "Scotland House", kind: "letting_agency", cities: ["Edinburgh", "Glasgow"], email: "partners@settlingin.uk" },
  { id: "belfast-base", name: "Belfast Base", kind: "letting_agency", cities: ["Belfast"], email: "partners@settlingin.uk" },
];

export function partnersFor(request: Pick<AccommodationRequest, "city" | "student" | "accommodationType">) {
  return partners.filter((partner) => {
    const city = request.city.trim().toLowerCase();
    const coversCity = partner.cities.length === 0 || partner.cities.some((item) => item.toLowerCase() === city);
    if (!coversCity) return false;
    if (partner.kind === "student") return request.student || request.accommodationType === "Student Accommodation";
    return true;
  });
}
