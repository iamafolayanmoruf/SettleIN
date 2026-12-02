export const cities = [
  "London",
  "Manchester",
  "Birmingham",
  "Leeds",
  "Liverpool",
  "Nottingham",
  "Sheffield",
  "Bristol",
  "Leicester",
  "Coventry",
  "Edinburgh",
  "Glasgow",
  "Cardiff",
  "Belfast",
] as const;

export const accommodationTypes = [
  "Studio Apartment",
  "1 Bedroom Apartment",
  "2 Bedroom Apartment",
  "3 Bedroom Apartment",
  "Shared Apartment",
  "Student Accommodation",
  "Ensuite Room",
  "Single Room",
  "Double Room",
  "Family House",
  "Short Stay Apartment",
  "Airbnb / Temporary Accommodation",
  "Other",
] as const;

export const budgets = ["Under £500", "£500 – £700", "£700 – £900", "£900 – £1,200", "£1,200 – £1,500", "£1,500+"] as const;

export const stayLengths = ["Less than 1 Month", "1–3 Months", "3–6 Months", "6–12 Months", "More than 12 Months"] as const;

export const occupantOptions = ["1", "2", "3", "4", "5+"] as const;

export const furnishedOptions = ["Furnished", "Unfurnished", "No Preference"] as const;

export const requestStatuses = [
  "submitted",
  "under_review",
  "agency_contacted",
  "matches_found",
  "viewing_scheduled",
  "completed",
] as const;

export const statusLabels: Record<(typeof requestStatuses)[number], string> = {
  submitted: "Submitted",
  under_review: "Under Review",
  agency_contacted: "Agency Contacted",
  matches_found: "Property Matches Found",
  viewing_scheduled: "Viewing Scheduled",
  completed: "Completed",
};
