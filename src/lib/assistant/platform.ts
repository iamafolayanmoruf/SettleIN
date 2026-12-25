import type { KnowledgeChunk } from "./types";

export type PlatformFeature = {
  id: string;
  names: string[];
  title: string;
  where: string;
  href: string;
};

export const platformFeatures: PlatformFeature[] = [
  { id: "dashboard", names: ["dashboard", "home", "quick actions"], title: "Dashboard", where: "After you sign in, open Dashboard. Quick Actions are on that home screen.", href: "/dashboard" },
  { id: "airport", names: ["airport pickup", "airport", "pickup"], title: "Airport Pickup", where: "Open Airport Pickup in the dashboard sidebar, or choose it under Quick Actions on the Dashboard.", href: "/airport-pickup" },
  { id: "accommodation", names: ["accommodation assistant", "accommodation", "housing"], title: "Accommodation Assistant", where: "Open Accommodation Assistant in the dashboard sidebar, or choose it under Quick Actions on the Dashboard.", href: "/accommodation" },
  { id: "jobs", names: ["job support", "jobs", "recruitment"], title: "Job Support", where: "Open Job Support in the dashboard sidebar, or choose it under Quick Actions on the Dashboard.", href: "/recruitment" },
  { id: "cv", names: ["uk cv assistant", "cv assistant", "cv", "curriculum vitae"], title: "UK CV Assistant", where: "Open Dashboard and choose UK CV Assistant under Quick Actions. Upload a CV or answer the questionnaire, then pay £3.00. Your requests are under My CV Requests.", href: "/uk-cv-assistant" },
  { id: "driving", names: ["driving lesson assistant", "driving lessons", "driving instructor"], title: "Driving Lesson Assistant", where: "You can find the Driving Lesson Assistant from your Dashboard under Quick Actions. Select Driving Lesson Assistant to begin preparing for your Theory Test or request a practical driving instructor.", href: "/driving-lessons" },
  { id: "removals", names: ["removals and relocation van services", "removals", "relocation van", "moving van"], title: "Removals and Relocation Van Services", where: "Open Dashboard and choose Removals and Relocation Van Services under Quick Actions.", href: "/removals" },
  { id: "translation", names: ["document translation", "document explanation", "translation", "translate documents"], title: "Document Translation & Document Explanation", where: "Open Dashboard and choose Document Translation & Explanation. Upload the document, pay £9.99, and track it under My Document Requests.", href: "/document-translation" },
  { id: "sponsorship-update", names: ["sponsorship update", "job sponsorship update"], title: "Sponsorship Update", where: "Open Dashboard and choose Sponsorship Update under Quick Actions. This premium service asks you to pay the price set by SettlingIN, then enter the one-time code you are given.", href: "/sponsorship-update" },
  { id: "cleaning", names: ["cleaning services", "cleaning", "cleaner"], title: "Cleaning Services", where: "Open Dashboard and choose Cleaning Services under Quick Actions. Enter the address, search for nearby cleaners, or request a cleaner if none are listed. Your bookings are under My Cleaning Bookings.", href: "/cleaning" },
  { id: "remote-software", names: ["remote it support", "device assistance", "remote software engineer", "laptop help", "computer help"], title: "Remote IT Support & Device Assistance", where: "Open Dashboard and choose Remote IT Support & Device Assistance under Quick Actions. Submit the device details, pay £20.00, and track the request under My Remote IT Support Requests.", href: "/remote-it-support" },
  { id: "sponsorship-update", names: ["sponsorship update", "job sponsorship"], title: "Sponsorship Update", where: "Open Dashboard and choose Sponsorship Update. This premium service asks you to pay the price set by SettlingIN, then enter the one-time code you are given.", href: "/sponsorship-update" },
  { id: "career-transition", names: ["career transition support", "career transition", "change career", "returning to work"], title: "Career Transition Support", where: "Open Dashboard and choose Career Transition Support under Quick Actions.", href: "/career-transition" },
  { id: "skills", names: ["skills development", "learn a new skill", "skills development and learn a new skill"], title: "Skills Development & Learn a New Skill", where: "Open Dashboard and choose Skills Development & Learn a New Skill under Quick Actions. Your reports are under My Skills Development Requests.", href: "/skills-development" },
  { id: "help", names: ["help centre", "help center", "help"], title: "Help Centre", where: "Open Help Centre in the website menu. You can search the questions there or ask a new one.", href: "/help" },
  { id: "support", names: ["support ticket", "support tickets", "open ticket", "support"], title: "Support Tickets", where: "Open a support ticket from your dashboard support page. Sign in first if you are asked to.", href: "/dashboard/support" },
  { id: "profile", names: ["user profile", "profile", "documents", "my documents"], title: "User Profile and documents", where: "Select your name in the top right of the dashboard. That opens your profile, where you can update your details and documents.", href: "/dashboard/profile" },
  { id: "notifications", names: ["notifications", "notification center", "notification bell"], title: "Notifications", where: "After you sign in, open the notification bell in the website header or the dashboard header. View all opens the Notification Center.", href: "/dashboard/notifications" },
  { id: "settings", names: ["settings"], title: "Settings", where: "Open Settings in the dashboard sidebar.", href: "/dashboard/settings" },
  { id: "requests", names: ["booking history", "my requests", "bookings", "request history"], title: "Booking History", where: "Open My Requests in the dashboard sidebar. That is where airport pickup, accommodation, job, and driving requests are listed.", href: "/dashboard/bookings" },
  { id: "assistant", names: ["settlingai", "assistant", "chat"], title: "SettlingAI", where: "Open SettlingAI in the dashboard sidebar, or choose Ask SettlingAI in the dashboard header.", href: "/dashboard/assistant" },
  { id: "knowledge", names: ["knowledge centre", "knowledge center", "guides"], title: "Knowledge Centre", where: "Open Knowledge Centre in the dashboard sidebar to read the settling-in guides.", href: "/knowledge" },
  { id: "saved", names: ["saved properties", "favourite jobs", "favorite jobs", "saved items", "saved jobs"], title: "Saved properties and favourite jobs", where: "SettlingIN does not currently have a separate Saved Properties or Favourite Jobs page. Accommodation and job requests are listed in My Requests.", href: "/dashboard/bookings" },
  { id: "plans", names: ["subscription", "subscription plans", "plans", "payments"], title: "Subscription plans and payments", where: "SettlingIN does not currently show a subscription plan page in the member dashboard. Service payments, such as an airport pickup, are handled in that booking. Your requests are listed in My Requests.", href: "/dashboard/bookings" },
];

export function findPlatformFeature(query: string) {
  const text = query.toLowerCase();
  const askingWhere = /\b(where|locate|which page|how do i get to|how do i open)\b/.test(text);
  if (!askingWhere) return null;
  return platformFeatures
    .map((feature) => ({ feature, score: feature.names.reduce((score, name) => score + (text.includes(name) ? name.length : 0), 0) }))
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)[0]?.feature ?? null;
}

export function platformChunks(): KnowledgeChunk[] {
  return platformFeatures.map((feature) => ({
    id: `platform-${feature.id}`,
    title: feature.title,
    topics: ["platform", ...feature.names],
    text: `${feature.where} Open ${feature.title} at ${feature.href}.`,
    source: { label: feature.title, href: feature.href },
    action: { label: feature.title, href: feature.href },
  }));
}
