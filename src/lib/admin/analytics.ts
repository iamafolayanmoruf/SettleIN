import { loadAccountSummaries } from "@/lib/admin/accounts";
import { money } from "@/lib/admin/snapshot";
import { adminToken } from "@/lib/pickup/admin-auth";
import { quoteFinance } from "@/lib/pickup/finance";
import { listBookings } from "@/lib/pickup/store";
import { listAdminServiceRequests } from "@/lib/requests/admin-list";
import { requestIsOpen, requestKindLabel, type ServiceKind } from "@/lib/requests/shared";
import { createSupabaseServer } from "@/lib/supabase/server";

export type AnalyticsRange = "today" | "yesterday" | "7d" | "30d" | "90d" | "month" | "last-month" | "custom";

export type Trend = {
  value: number;
  previous: number;
  change: number;
  direction: "up" | "down" | "flat";
};

export type Point = { label: string; value: number };

export type AdminAnalytics = {
  connected: boolean;
  updatedAt: string;
  range: AnalyticsRange;
  from: string;
  to: string;
  users: Trend & { total: number };
  newUsers: { today: number; week: number; month: number; trend: Point[] };
  activeUsers: number;
  partners: { approved: number; pending: number; change: Trend };
  activePartners: number;
  pendingAmount: { pence: number; count: number; change: Trend };
  revenue: { today: number; week: number; month: number; lifetime: number; change: Trend };
  pickups: { total: number; waiting: number; assigned: number; progress: number; completed: number; cancelled: number };
  services: { total: number; open: number; assigned: number; completed: number };
  userGrowth: { daily: Point[]; weekly: Point[]; monthly: Point[] };
  partnerGrowth: { daily: Point[]; weekly: Point[]; monthly: Point[] };
  serviceShare: Point[];
  revenueShare: Point[];
  revenueDays: Point[];
  growthCompare: { label: string; users: number; partners: number }[];
  activities: { id: string; title: string; detail: string; at: string; href: string }[];
  recentRequests: { id: string; name: string; service: string; date: string; status: string; href: string; summary: string }[];
  finance: { revenue: number; pending: number; paid: number; outstanding: number; refunds: number; average: number; profit: number; commission: number; completedTrips: number };
  badges: { label: string; count: number; href: string }[];
  desks: { href: string; label: string; value: number }[];
};

const deskHref: Record<string, string> = {
  accommodation: "/admin/accommodation",
  pickup: "/admin/pickups",
  job: "/admin/jobs",
  driving: "/admin/driving",
  assistance: "/admin/assistance",
  removals: "/admin/removals",
  translation: "/admin/translation",
  citizenship: "/admin/citizenship",
  cleaning: "/admin/cleaning",
  remote_software: "/admin/remote-it-support",
  career_transition: "/admin/career-transition",
  skills: "/admin/skills",
  support: "/admin/messages",
};

const serviceNames: { kind: string; label: string }[] = [
  { kind: "pickup", label: "Airport Pickup" },
  { kind: "accommodation", label: "Accommodation Assistant" },
  { kind: "job", label: "Job Support" },
  { kind: "cv", label: "UK CV Assistant" },
  { kind: "driving", label: "Driving Assistant" },
  { kind: "cleaning", label: "Cleaning" },
  { kind: "assistance", label: "Personal Assistant" },
  { kind: "translation", label: "Translation" },
  { kind: "career_transition", label: "Career Transition" },
  { kind: "remote_software", label: "IT Support" },
  { kind: "skills", label: "Skill Development" },
  { kind: "removals", label: "Removals" },
];

function londonParts(date: Date) {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(date);
  const read = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return { year: Number(read("year")), month: Number(read("month")), day: Number(read("day")) };
}

function londonStart(year: number, month: number, day: number) {
  const guess = new Date(Date.UTC(year, month - 1, day, 0, 0, 0));
  const shown = londonParts(guess);
  const drift = Date.UTC(shown.year, shown.month - 1, shown.day) - Date.UTC(year, month - 1, day);
  return new Date(guess.getTime() - drift);
}

function addDays(date: Date, days: number) {
  return new Date(date.getTime() + days * 86_400_000);
}

export function rangeBounds(range: AnalyticsRange, from = "", to = "", now = new Date()) {
  const today = londonParts(now);
  const startToday = londonStart(today.year, today.month, today.day);
  if (range === "yesterday") return { start: addDays(startToday, -1), end: startToday };
  if (range === "7d") return { start: addDays(startToday, -6), end: addDays(startToday, 1) };
  if (range === "30d") return { start: addDays(startToday, -29), end: addDays(startToday, 1) };
  if (range === "90d") return { start: addDays(startToday, -89), end: addDays(startToday, 1) };
  if (range === "month") return { start: londonStart(today.year, today.month, 1), end: addDays(startToday, 1) };
  if (range === "last-month") {
    const month = today.month === 1 ? 12 : today.month - 1;
    const year = today.month === 1 ? today.year - 1 : today.year;
    return { start: londonStart(year, month, 1), end: londonStart(today.year, today.month, 1) };
  }
  if (range === "custom" && from && to) {
    const start = new Date(`${from}T00:00:00`);
    const end = addDays(new Date(`${to}T00:00:00`), 1);
    if (!Number.isNaN(start.getTime()) && !Number.isNaN(end.getTime()) && start < end) return { start, end };
  }
  return { start: startToday, end: addDays(startToday, 1) };
}

function inRange(iso: string, start: Date, end: Date) {
  if (!iso) return false;
  const time = new Date(iso).getTime();
  return time >= start.getTime() && time < end.getTime();
}

function trend(value: number, previous: number): Trend {
  const change = previous === 0 ? (value === 0 ? 0 : 100) : Math.round(((value - previous) / previous) * 100);
  return { value, previous, change, direction: change > 0 ? "up" : change < 0 ? "down" : "flat" };
}

function dayKey(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const parts = londonParts(date);
  return `${parts.year}-${String(parts.month).padStart(2, "0")}-${String(parts.day).padStart(2, "0")}`;
}

function seriesDays(start: Date, end: Date, dates: string[]) {
  const counts = new Map<string, number>();
  for (const iso of dates) {
    const key = dayKey(iso);
    if (key) counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const points: Point[] = [];
  for (let cursor = new Date(start); cursor < end && points.length < 92; cursor = addDays(cursor, 1)) {
    const key = dayKey(cursor.toISOString());
    points.push({ label: key.slice(5), value: counts.get(key) ?? 0 });
  }
  return points;
}

function weekSeries(dates: string[], now: Date) {
  const points: Point[] = [];
  const today = londonParts(now);
  const startToday = londonStart(today.year, today.month, today.day);
  for (let index = 7; index >= 0; index -= 1) {
    const start = addDays(startToday, -index * 7);
    const end = addDays(start, 7);
    points.push({
      label: dayKey(start.toISOString()).slice(5),
      value: dates.filter((iso) => inRange(iso, start, end)).length,
    });
  }
  return points;
}

function monthSeries(dates: string[], now: Date) {
  const today = londonParts(now);
  return Array.from({ length: 6 }, (_, index) => {
    const monthIndex = today.month - (5 - index);
    const year = today.year + Math.floor((monthIndex - 1) / 12);
    const month = ((monthIndex - 1 + 12) % 12) + 1;
    const start = londonStart(year, month, 1);
    const nextMonth = month === 12 ? 1 : month + 1;
    const nextYear = month === 12 ? year + 1 : year;
    const end = londonStart(nextYear, nextMonth, 1);
    return { label: `${year}-${String(month).padStart(2, "0")}`.slice(5), value: dates.filter((iso) => inRange(iso, start, end)).length };
  });
}

function online(seen: string, now: number) {
  if (!seen) return false;
  return now - new Date(seen).getTime() <= 5 * 60_000;
}

type PaymentRow = { service: string; amount: number; status: string; paidAt: string; refund: number; createdAt: string };

function pickupProfit(bookings: Awaited<ReturnType<typeof listBookings>>) {
  return bookings.filter((booking) => booking.status === "completed" && booking.paidAt).reduce((sum, booking) => {
    const finance = booking.finance ?? quoteFinance(booking);
    return sum + finance.profitPence;
  }, 0);
}

export async function loadAdminAnalytics(range: AnalyticsRange = "today", from = "", to = ""): Promise<AdminAnalytics> {
  const now = new Date();
  const bounds = rangeBounds(range, from, to, now);
  const span = bounds.end.getTime() - bounds.start.getTime();
  const previous = { start: new Date(bounds.start.getTime() - span), end: bounds.start };
  const supabase = await createSupabaseServer();
  if (supabase) {
    await supabase.auth.getUser();
    const token = adminToken();
    if (token) await supabase.rpc("remember_admin_token", { token });
  }
  const [accounts, requestDesk, bookings, profiles, payments, cvPayments, earnings, refunds, documents] = await Promise.all([
    loadAccountSummaries(),
    listAdminServiceRequests("", { messages: false }).catch(() => ({ requests: [], message: "" })),
    listBookings().catch(() => []),
    supabase ? supabase.from("profiles").select("id, account_type, account_status, verification_status, partner_online, partner_role, created_at, last_seen_at") : Promise.resolve({ data: null }),
    supabase ? supabase.from("platform_payments").select("service, amount_pence, status, paid_at, refund_amount_pence, created_at") : Promise.resolve({ data: null }),
    supabase ? supabase.from("cv_payments").select("amount_pence, status, paid_at, refund_amount_pence, created_at, failed_at") : Promise.resolve({ data: null }),
    supabase ? supabase.from("driver_earnings").select("amount_pence, status, paid_at, completed_at") : Promise.resolve({ data: null }),
    supabase ? supabase.from("cv_refunds").select("status, created_at") : Promise.resolve({ data: null }),
    supabase ? supabase.from("account_documents").select("status, kind") : Promise.resolve({ data: null }),
  ]);

  const profileRows = (profiles.data ?? []) as { id: string; account_type: string | null; account_status: string | null; verification_status: string | null; partner_online: boolean | null; partner_role: string | null; created_at: string | null; last_seen_at: string | null }[];
  const people = accounts.accounts;
  const individuals = people.filter((item) => item.accountType !== "partner");
  const partners = people.filter((item) => item.accountType === "partner");
  const requests = requestDesk.requests;
  const paymentRows: PaymentRow[] = [
    ...((payments.data ?? []) as { service: string; amount_pence: number; status: string; paid_at: string | null; refund_amount_pence: number | null; created_at: string }[]).map((row) => ({
      service: row.service || "other",
      amount: Number(row.amount_pence) || 0,
      status: row.status,
      paidAt: row.paid_at || "",
      refund: Number(row.refund_amount_pence) || 0,
      createdAt: row.created_at,
    })),
    ...((cvPayments.data ?? []) as { amount_pence: number; status: string; paid_at: string | null; refund_amount_pence: number | null; created_at: string }[]).map((row) => ({
      service: "cv",
      amount: Number(row.amount_pence) || 0,
      status: row.status,
      paidAt: row.paid_at || "",
      refund: Number(row.refund_amount_pence) || 0,
      createdAt: row.created_at,
    })),
  ];
  if (paymentRows.length === 0) {
    for (const booking of bookings) {
      if (!booking.paidAt) continue;
      paymentRows.push({ service: "pickup", amount: booking.totalPence, status: "paid", paidAt: booking.paidAt, refund: 0, createdAt: booking.createdAt });
    }
  }
  const paid = paymentRows.filter((row) => row.status === "paid" || Boolean(row.paidAt));
  const earningRows = (earnings.data ?? []) as { amount_pence: number; status: string; paid_at: string | null; completed_at: string | null }[];
  const unpaidEarnings = earningRows.filter((row) => row.status !== "paid");
  const pendingPayments = paymentRows.filter((row) => row.status !== "paid" && row.status !== "failed" && row.status !== "refunded");
  const pendingRefunds = ((refunds.data ?? []) as { status: string }[]).filter((row) => row.status !== "approved" && row.status !== "rejected" && row.status !== "refunded");
  const pendingPence = unpaidEarnings.reduce((sum, row) => sum + (Number(row.amount_pence) || 0), 0) + pendingPayments.reduce((sum, row) => sum + row.amount, 0);
  const pendingCount = unpaidEarnings.length + pendingPayments.length + pendingRefunds.length;
  const paidPence = earningRows.filter((row) => row.status === "paid").reduce((sum, row) => sum + (Number(row.amount_pence) || 0), 0);
  const refundPence = paid.reduce((sum, row) => sum + row.refund, 0);
  const lifetime = paid.reduce((sum, row) => sum + row.amount, 0);
  const todayBounds = rangeBounds("today", "", "", now);
  const weekBounds = rangeBounds("7d", "", "", now);
  const monthBounds = rangeBounds("month", "", "", now);
  const revenueIn = (start: Date, end: Date) => paid.filter((row) => inRange(row.paidAt || row.createdAt, start, end)).reduce((sum, row) => sum + row.amount, 0);
  const usersIn = (start: Date, end: Date) => individuals.filter((item) => inRange(item.registeredAt, start, end)).length;
  const partnersIn = (start: Date, end: Date) => partners.filter((item) => inRange(item.registeredAt, start, end)).length;
  const seenNow = now.getTime();
  const activeUsers = profileRows.filter((row) => (row.account_type ?? "individual") !== "partner" && (row.account_status ?? "active") === "active" && online(row.last_seen_at ?? "", seenNow)).length;
  const activePartners = profileRows.filter((row) => row.account_type === "partner" && row.verification_status === "approved" && (row.account_status ?? "active") === "active" && row.partner_online && online(row.last_seen_at ?? "", seenNow)).length;
  const pickupStatus = (status: string) => bookings.filter((booking) => booking.status === status).length;
  const assignedPickups = bookings.filter((booking) => ["assignment_pending", "driver_assigned", "preparing"].includes(booking.status)).length;
  const progressPickups = bookings.filter((booking) => booking.status === "en_route" || booking.status === "picked_up").length;
  const openRequests = requests.filter((item) => requestIsOpen(item.status));
  const assignedRequests = openRequests.filter((item) => Boolean(item.assignee));
  const completedRequests = requests.filter((item) => !requestIsOpen(item.status));
  const kindCount = (kind: string) => requests.filter((item) => item.kind === kind).length + (kind === "pickup" ? bookings.length : 0);
  const share = serviceNames.map((item) => ({ label: item.label, value: kindCount(item.kind) })).filter((item) => item.value > 0);
  const revenueByService = new Map<string, number>();
  for (const row of paid) revenueByService.set(row.service, (revenueByService.get(row.service) ?? 0) + row.amount);
  const revenueShare = [...revenueByService.entries()].map(([service, value]) => ({
    label: serviceNames.find((item) => item.kind === service)?.label ?? service,
    value,
  })).filter((item) => item.value > 0);
  const userDates = individuals.map((item) => item.registeredAt);
  const partnerDates = partners.map((item) => item.registeredAt);
  const activities = [
    ...individuals.slice().sort((a, b) => b.registeredAt.localeCompare(a.registeredAt)).slice(0, 8).map((item) => ({ id: `user-${item.id}`, title: "New user registered", detail: item.name || item.email, at: item.registeredAt, href: `/admin/users/${item.id}` })),
    ...partners.filter((item) => item.verification === "approved").slice(0, 6).map((item) => ({ id: `partner-${item.id}`, title: "Partner approved", detail: item.name || item.email, at: item.registeredAt, href: `/admin/partners/${item.id}` })),
    ...bookings.filter((booking) => booking.driver?.name).slice(0, 6).map((booking) => ({ id: `accept-${booking.id}`, title: "Driver accepted booking", detail: `${booking.driver?.name} · ${booking.reference}`, at: booking.rideStartedAt || booking.createdAt, href: "/admin/pickups" })),
    ...bookings.filter((booking) => booking.status === "completed").slice(0, 6).map((booking) => ({ id: `done-${booking.id}`, title: "Airport Pickup completed", detail: booking.reference, at: booking.tripCompletedAt || booking.memberConfirmedAt || booking.createdAt, href: "/admin/pickups" })),
    ...paid.slice(0, 6).map((row, index) => ({ id: `pay-${index}-${row.paidAt}`, title: "New payment received", detail: money(row.amount), at: row.paidAt || row.createdAt, href: "/admin/payments" })),
    ...requests.filter((item) => item.kind === "support").slice(0, 6).map((item) => ({ id: `ticket-${item.id}`, title: "Support ticket opened", detail: item.fullName || item.email, at: item.createdAt, href: "/admin/messages" })),
  ].filter((item) => item.at).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 12);

  const recentRequests = [
    ...requests.map((item) => ({
      id: item.id,
      name: item.fullName || item.email || "Member",
      service: requestKindLabel(item.kind as ServiceKind),
      date: item.createdAt,
      status: item.status.replaceAll("_", " "),
      href: deskHref[item.kind] ?? "/admin",
      summary: item.summary || item.title,
    })),
    ...bookings.map((booking) => ({
      id: booking.id,
      name: `${booking.passenger.firstName} ${booking.passenger.lastName}`.trim() || booking.passenger.email,
      service: "Airport Pickup",
      date: booking.createdAt,
      status: booking.status.replaceAll("_", " "),
      href: "/admin/pickups",
      summary: `${booking.flight.airportLabel} to ${booking.destination.label || booking.destination.city}`,
    })),
  ].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8);

  const failedPayments = paymentRows.filter((row) => row.status === "failed").length + ((cvPayments.data ?? []) as { failed_at: string | null }[]).filter((row) => row.failed_at).length;
  const expiredDocuments = ((documents.data ?? []) as { status: string }[]).filter((row) => row.status === "expired").length;
  const unassigned = bookings.filter((booking) => booking.status === "pending_driver").length;
  const newToday = usersIn(todayBounds.start, todayBounds.end);

  return {
    connected: accounts.connected,
    updatedAt: now.toISOString(),
    range,
    from: bounds.start.toISOString(),
    to: bounds.end.toISOString(),
    users: { total: individuals.length, ...trend(usersIn(bounds.start, bounds.end), usersIn(previous.start, previous.end)) },
    newUsers: {
      today: newToday,
      week: usersIn(weekBounds.start, weekBounds.end),
      month: usersIn(monthBounds.start, monthBounds.end),
      trend: seriesDays(weekBounds.start, weekBounds.end, userDates),
    },
    activeUsers,
    partners: {
      approved: partners.filter((item) => item.verification === "approved").length,
      pending: partners.filter((item) => item.verification === "pending").length,
      change: trend(partnersIn(bounds.start, bounds.end), partnersIn(previous.start, previous.end)),
    },
    activePartners,
    pendingAmount: { pence: pendingPence, count: pendingCount, change: trend(pendingPence, pendingPence) },
    revenue: {
      today: revenueIn(todayBounds.start, todayBounds.end),
      week: revenueIn(weekBounds.start, weekBounds.end),
      month: revenueIn(monthBounds.start, monthBounds.end),
      lifetime,
      change: trend(revenueIn(bounds.start, bounds.end), revenueIn(previous.start, previous.end)),
    },
    pickups: {
      total: bookings.length,
      waiting: pickupStatus("pending_driver"),
      assigned: assignedPickups,
      progress: progressPickups,
      completed: pickupStatus("completed"),
      cancelled: pickupStatus("cancelled"),
    },
    services: { total: requests.length, open: openRequests.length, assigned: assignedRequests.length, completed: completedRequests.length },
    userGrowth: {
      daily: seriesDays(addDays(todayBounds.start, -89), todayBounds.end, userDates),
      weekly: weekSeries(userDates, now),
      monthly: monthSeries(userDates, now),
    },
    partnerGrowth: {
      daily: seriesDays(addDays(todayBounds.start, -89), todayBounds.end, partnerDates),
      weekly: weekSeries(partnerDates, now),
      monthly: monthSeries(partnerDates, now),
    },
    serviceShare: share.length ? share : [{ label: "No bookings yet", value: 0 }],
    revenueShare: revenueShare.length ? revenueShare : [{ label: "No payments yet", value: 0 }],
    revenueDays: seriesDays(addDays(todayBounds.start, -89), todayBounds.end, paid.map((row) => row.paidAt || row.createdAt)).map((point, index, all) => {
      const day = addDays(addDays(todayBounds.start, -89), index);
      const key = dayKey(day.toISOString());
      const value = paid.filter((row) => dayKey(row.paidAt || row.createdAt) === key).reduce((sum, row) => sum + row.amount, 0);
      return { label: point.label, value: all.length ? value : 0 };
    }),
    growthCompare: monthSeries(userDates, now).map((point, index) => ({ label: point.label, users: point.value, partners: monthSeries(partnerDates, now)[index]?.value ?? 0 })),
    activities,
    recentRequests,
    finance: {
      revenue: lifetime,
      pending: pendingPence,
      paid: paidPence,
      outstanding: unpaidEarnings.reduce((sum, row) => sum + (Number(row.amount_pence) || 0), 0),
      refunds: refundPence,
      average: paid.length ? Math.round(lifetime / paid.length) : 0,
      profit: pickupProfit(bookings) + paid.filter((row) => row.service !== "pickup" && row.service !== "airport_pickup" && row.service !== "airport_pickup_tip").reduce((sum, row) => sum + row.amount - row.refund, 0),
      commission: bookings.filter((booking) => booking.status === "completed").reduce((sum, booking) => sum + (booking.finance?.commissionPence ?? quoteFinance(booking).commissionPence), 0),
      completedTrips: bookings.filter((booking) => booking.status === "completed").length,
    },
    badges: [
      { label: "New user registrations", count: newToday, href: "/admin/users" },
      { label: "Pending partner approvals", count: partners.filter((item) => item.verification === "pending").length, href: "/admin/verification" },
      { label: "New airport pickup requests", count: bookings.filter((booking) => inRange(booking.createdAt, todayBounds.start, todayBounds.end)).length, href: "/admin/pickups" },
      { label: "Unassigned bookings", count: unassigned, href: "/admin/pickups" },
      { label: "Open support tickets", count: requests.filter((item) => item.kind === "support" && requestIsOpen(item.status)).length, href: "/admin/messages" },
      { label: "Failed payments", count: failedPayments, href: "/admin/payments" },
      { label: "Expired driver documents", count: expiredDocuments, href: "/admin/verification" },
    ],
    desks: [
      { href: "/admin/accommodation", label: "Accommodation", value: kindCount("accommodation") },
      { href: "/admin/pickups", label: "Airport pickup", value: bookings.length },
      { href: "/admin/jobs", label: "Job support", value: kindCount("job") },
      { href: "/admin/driving", label: "Driver lessons", value: kindCount("driving") },
      { href: "/admin/assistance", label: "Personal assistant", value: kindCount("assistance") },
      { href: "/admin/removals", label: "Removals", value: kindCount("removals") },
      { href: "/admin/translation", label: "Document Translation Requests", value: kindCount("translation") },
      { href: "/admin/cleaning", label: "Cleaner Requests", value: kindCount("cleaning") },
      { href: "/admin/remote-it-support", label: "Remote IT Support & Device Assistance", value: kindCount("remote_software") },
      { href: "/admin/sponsorship-update", label: "Sponsorship Update", value: kindCount("remote_software") },
      { href: "/admin/career-transition", label: "Career Transition Support", value: kindCount("career_transition") },
      { href: "/admin/skills", label: "Skills Development", value: kindCount("skills") },
      { href: "/admin/cv", label: "UK CV Assistant", value: 0 },
    ],
  };
}
