import type { AccountProfile } from "@/lib/auth/types";
import { formatPence } from "@/lib/pickup/money";
import type { PickupBooking } from "@/lib/pickup/types";

export type ChecklistItem = { id: string; label: string; done: boolean };

export const individualTasks = [
  { id: "profile", label: "Account Created" },
  { id: "email", label: "Email Verified" },
  { id: "home", label: "Find Accommodation" },
  { id: "bank", label: "Open UK Bank Account" },
  { id: "ni", label: "National Insurance Number" },
  { id: "share", label: "Share Code" },
  { id: "gp", label: "GP Registration" },
  { id: "job", label: "Job Search" },
  { id: "tax", label: "Tax Understanding" },
  { id: "transport", label: "Public Transport" },
  { id: "drive", label: "Driving Licence" },
  { id: "career", label: "Career Growth" },
];

export const verificationSteps = [
  { id: "licence", label: "Driving licence uploaded" },
  { id: "dbs", label: "DBS check" },
  { id: "insurance", label: "Insurance" },
  { id: "vehicle", label: "Vehicle registration" },
  { id: "identity", label: "Identity verified" },
];

export type DashBooking = {
  id: string;
  service: string;
  status: "Waiting for Driver" | "Driver Assigned" | "Driver Preparing for Pickup" | "Journey in Progress" | "Passenger Picked Up" | "Trip Completed" | "Cancelled" | "Pending" | "Confirmed" | "Completed" | "Booking Confirmed";
  paymentStatus?: "Paid" | "Unpaid";
  date: string;
  amount: string;
  reference?: string;
  paymentReference?: string;
  airport?: string;
  destination?: string;
  vehicle?: string;
  departureCountry?: string;
};

export function customerStatus(status: string): DashBooking["status"] {
  if (status === "pending_driver" || status === "assignment_pending") return "Waiting for Driver";
  if (status === "driver_assigned") return "Driver Assigned";
  if (status === "preparing") return "Driver Preparing for Pickup";
  if (status === "en_route") return "Journey in Progress";
  if (status === "picked_up") return "Passenger Picked Up";
  if (status === "completed") return "Trip Completed";
  if (status === "cancelled") return "Cancelled";
  if (status === "awaiting_payment") return "Booking Confirmed";
  if (status === "Confirmed" || status === "Completed" || status === "Pending") return status;
  return "Pending";
}

export function toDashBooking(booking: PickupBooking): DashBooking {
  return {
    id: booking.id,
    service: "Airport pickup",
    status: customerStatus(booking.status),
    paymentStatus: booking.paidAt ? "Paid" : "Unpaid",
    date: `${booking.flight.arrivalDate} ${booking.flight.arrivalTime}`,
    amount: formatPence(booking.totalPence),
    reference: booking.reference,
    paymentReference: booking.paymentReference,
    airport: booking.flight.airportLabel,
    destination: booking.destination.label,
    vehicle: booking.vehicleName,
    departureCountry: booking.flight.departureCountry,
  };
}

export function greeting(date = new Date()) {
  const hour = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hourCycle: "h23", timeZone: "Europe/London" }).format(date));
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

export function todayLabel(date = new Date()) {
  return new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "Europe/London" }).format(date);
}

export function initials(account: AccountProfile) {
  const letters = `${account.firstName.charAt(0)}${account.lastName.charAt(0)}`.toUpperCase();
  return letters || "S";
}

export function percent(items: { done: boolean }[]) {
  if (items.length === 0) return 0;
  return Math.round((items.filter((item) => item.done).length / items.length) * 100);
}

function key(email: string, name: string) {
  return `settlingin.${name}.${email}`;
}

export function loadChecklist(email: string, seed: { id: string; label: string }[], doneIds: string[] = []): ChecklistItem[] {
  if (typeof window === "undefined") return seed.map((item) => ({ ...item, done: doneIds.includes(item.id) }));
  const raw = window.localStorage.getItem(key(email, "checklist"));
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as ChecklistItem[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        return seed.map((item) => ({ ...item, done: parsed.find((saved) => saved.id === item.id)?.done ?? doneIds.includes(item.id) }));
      }
    } catch {
      /* use the seed */
    }
  }
  return seed.map((item) => ({ ...item, done: doneIds.includes(item.id) }));
}

export function saveChecklist(email: string, items: ChecklistItem[]) {
  window.localStorage.setItem(key(email, "checklist"), JSON.stringify(items));
}

export function loadFlag(email: string, name: string, fallback = false) {
  if (typeof window === "undefined") return fallback;
  const value = window.localStorage.getItem(key(email, name));
  return value == null ? fallback : value === "true";
}

export function saveFlag(email: string, name: string, value: boolean) {
  window.localStorage.setItem(key(email, name), String(value));
}

export async function syncBookings(email: string) {
  const local = loadBookings(email);
  try {
    const response = await fetch(`/api/pickup/bookings?email=${encodeURIComponent(email)}`);
    if (!response.ok) return local;
    const body = (await response.json()) as { bookings?: PickupBooking[] };
    const remote = (body.bookings ?? []).map(toDashBooking);
    const ids = new Set(remote.map((booking) => booking.id));
    const merged = [...remote, ...local.filter((booking) => !ids.has(booking.id))].slice(0, 24);
    window.localStorage.setItem(key(email, "bookings"), JSON.stringify(merged));
    return merged;
  } catch {
    return local;
  }
}

export function loadBookings(email: string): DashBooking[] {
  if (typeof window === "undefined") return [];
  try {
    const parsed = JSON.parse(window.localStorage.getItem(key(email, "bookings")) || "[]") as DashBooking[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export type Notice = {
  id: string;
  title: string;
  body: string;
  category: "Account" | "Bookings" | "Updates";
  read: boolean;
};

const defaultNotices: Notice[] = [
  { id: "profile", title: "Complete your profile", body: "A phone number and arrival city unlock clearer recommendations.", category: "Account", read: false },
  { id: "stay", title: "Accommodation", body: "Matches appear once your city is saved.", category: "Updates", read: false },
  { id: "pickup", title: "Airport pickup", body: "Book a pickup and status updates will collect here.", category: "Bookings", read: true },
];

export function loadNotices(email: string) {
  if (typeof window === "undefined") return defaultNotices;
  const raw = window.localStorage.getItem(key(email, "notices"));
  if (!raw) {
    window.localStorage.setItem(key(email, "notices"), JSON.stringify(defaultNotices));
    return defaultNotices;
  }
  try {
    const parsed = JSON.parse(raw) as Notice[];
    return Array.isArray(parsed) ? parsed : defaultNotices;
  } catch {
    return defaultNotices;
  }
}

export function saveNotices(email: string, notices: Notice[]) {
  window.localStorage.setItem(key(email, "notices"), JSON.stringify(notices));
}

export function setBookingStatus(email: string, id: string, status: DashBooking["status"]) {
  const next = loadBookings(email).map((booking) => (booking.id === id ? { ...booking, status } : booking));
  window.localStorage.setItem(key(email, "bookings"), JSON.stringify(next));
  return next;
}

export function rememberBooking(email: string, booking: DashBooking) {
  const current = loadBookings(email).filter((item) => item.id !== booking.id);
  window.localStorage.setItem(key(email, "bookings"), JSON.stringify([booking, ...current].slice(0, 12)));
}

export const assistantPrompts = [
  { id: "bank", label: "How do I open a UK bank account?", answer: "Take your passport and visa. A tenancy, university letter, or employer letter can stand in while proof of address catches up. Compare starter accounts before you visit a branch." },
  { id: "ni", label: "How do I apply for a National Insurance number?", answer: "You apply after you have the right to work or study. Keep your passport and the address where post can reach you. Ignore anyone who offers to speed it up for a fee." },
  { id: "visa", label: "Can I work with my visa?", answer: "It depends on the visa. Read the work conditions on your decision letter before you apply for a job. A student visa is not the same as a skilled worker visa." },
  { id: "shops", label: "Find grocery stores near me", answer: "Start with a supermarket you can reach on foot or by one bus from your first address. A large shop is useful in week one. A local shop covers the days you are still learning the area." },
];
