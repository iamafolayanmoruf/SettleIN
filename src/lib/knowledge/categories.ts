import type { CategoryId } from "./types";

export const categories: { id: CategoryId; title: string; description: string }[] = [
  { id: "getting-started", title: "Getting Started", description: "The order of the first fortnight, before the forms pile up." },
  { id: "airport", title: "Airport & Travel", description: "Landing, the ride you booked, and the first night." },
  { id: "accommodation", title: "Accommodation", description: "Viewings, deposits, and a tenancy you have actually read." },
  { id: "jobs", title: "Jobs & Careers", description: "Right to work, agencies, and a CV that belongs here." },
  { id: "banking", title: "Banking & Finance", description: "An account in your name, and the documents that unlock it." },
  { id: "government", title: "Government Services", description: "National Insurance, share codes, and the pages that are official." },
  { id: "transport", title: "Transport", description: "Buses, trains, caps, and the first commute." },
  { id: "healthcare", title: "Healthcare", description: "A GP near home, and which number is not 999." },
  { id: "driving", title: "Driving", description: "Licences, lessons, and the rules for the country that issued yours." },
  { id: "shopping", title: "Shopping & Groceries", description: "A first shop you can reach, and what a UK supermarket run costs." },
  { id: "food", title: "Food & Restaurants", description: "Eating well in a new city without guessing the street." },
  { id: "community", title: "Community & Volunteering", description: "People, libraries, faith spaces, and a way to be useful." },
  { id: "utilities", title: "Utilities & Bills", description: "Council Tax, energy, water, and what the tenancy already includes." },
  { id: "career", title: "Career Growth", description: "Interviews, workplace habits, and the step after the first job." },
  { id: "assistant", title: "AI Assistance", description: "How to use SettlingAI, and where a person should take over." },
];

export function categoryTitle(id: CategoryId) {
  return categories.find((item) => item.id === id)?.title ?? "Guide";
}
