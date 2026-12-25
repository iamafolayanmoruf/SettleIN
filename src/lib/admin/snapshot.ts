import { partners } from "@/lib/accommodation/partners";
import { listAccommodationRequests } from "@/lib/accommodation/service";
import { listAllAssistanceRequests } from "@/lib/assistance/store";
import { listGuides } from "@/lib/knowledge/repository";
import { listBookings } from "@/lib/pickup/store";
import { loadAccountSummaries } from "@/lib/admin/accounts";
import { listAdminServiceRequests } from "@/lib/requests/admin-list";
import { type ServiceRequest } from "@/lib/requests/store";
import { createServiceClient, createSupabaseServer } from "@/lib/supabase/server";

export type AdminUser = {
  id: string;
  name: string;
  email: string;
  phone: string;
  city: string;
  registeredAt: string;
  lastLogin: string;
  verified: boolean;
  status: "active" | "suspended";
  accountType: "individual" | "partner";
  partnerRole: string;
  verification: string;
};

export type AdminJob = {
  id: string;
  userId: string;
  city: string;
  area: string;
  postcode: string;
  jobTypes: string[];
  experience: string;
  rightToWork: string;
  createdAt: string;
};

export type AdminPickup = {
  id: string;
  reference: string;
  passenger: string;
  email: string;
  airport: string;
  arrival: string;
  flightNumber: string;
  destination: string;
  driver: string;
  status: string;
  totalPence: number;
  paidAt: string | null;
  createdAt: string;
};

export type AdminGuide = {
  slug: string;
  title: string;
  category: string;
  published: boolean;
  featured: boolean;
  updated: string;
};

export type AdminThread = {
  id: string;
  title: string;
  updatedAt: string;
  messages: number;
};

export type AdminSnapshot = {
  accountsConnected: boolean;
  users: AdminUser[];
  jobs: AdminJob[];
  accommodation: Awaited<ReturnType<typeof listAccommodationRequests>>;
  assistance: Awaited<ReturnType<typeof listAllAssistanceRequests>>;
  pickups: AdminPickup[];
  guides: AdminGuide[];
  threads: AdminThread[];
  directoryPartners: { id: string; name: string; kind: string; cities: string[] }[];
  serviceRequests: ServiceRequest[];
  serviceRequestMessage: string;
};

export const blankSnapshot: AdminSnapshot = {
  accountsConnected: false,
  users: [],
  jobs: [],
  accommodation: [],
  assistance: [],
  pickups: [],
  guides: [],
  threads: [],
  directoryPartners: [],
  serviceRequests: [],
  serviceRequestMessage: "",
};

export async function loadDashboard(): Promise<AdminSnapshot> {
  const supabase = await createSupabaseServer();
  const [serviceDesk, directory, bookings, threads, homes] = await Promise.all([
    listAdminServiceRequests("", { messages: false }).catch(() => ({ requests: [] as ServiceRequest[], message: "" })),
    supabase ? supabase.rpc("admin_account_directory") : Promise.resolve({ data: null, error: { message: "offline" } }),
    listBookings().catch(() => []),
    supabase ? supabase.from("assistant_threads").select("id, title, updated_at").order("updated_at", { ascending: false }).limit(100) : Promise.resolve({ data: [] as { id: string; title: string; updated_at: string }[] }),
    supabase ? supabase.from("accommodation_requests").select("id, city, status, created_at") : Promise.resolve({ data: [] as { id: string; city: string; status: string; created_at: string }[] }),
  ]);
  const directoryRows = typeof directory.data === "string" ? JSON.parse(directory.data) as unknown : directory.data;
  const rows = Array.isArray(directoryRows) ? directoryRows as Record<string, unknown>[] : [];
  const users = rows.map(userFromDirectory);
  const requests = serviceDesk.requests;
  const jobs = requests.filter((item) => item.kind === "job").map((item) => ({
    id: item.id,
    userId: item.userId,
    city: item.summary,
    area: "",
    postcode: "",
    jobTypes: [item.title],
    experience: item.status,
    rightToWork: item.email,
    createdAt: item.createdAt,
  }));
  return {
    accountsConnected: !directory.error,
    users,
    jobs,
    serviceRequests: requests,
    serviceRequestMessage: serviceDesk.message,
    accommodation: (homes.data ?? []).map((row) => ({
      id: String(row.id),
      userId: "",
      fullName: "",
      email: "",
      phone: "",
      city: String(row.city ?? ""),
      area: "",
      postcodeDistrict: "",
      accommodationType: "",
      budget: "",
      moveInDate: "",
      stayLength: "",
      occupants: "",
      furnished: "",
      billsIncluded: false,
      student: false,
      university: "",
      pets: "no" as const,
      parking: "no" as const,
      roommate: "no" as const,
      notes: "",
      status: (row.status || "submitted") as AdminSnapshot["accommodation"][number]["status"],
      partnerId: "",
      partnerName: "",
      internalNotes: "",
      createdAt: String(row.created_at ?? ""),
    })),
    assistance: requests.filter((item) => item.kind === "assistance").map((item) => ({
      id: item.id,
      userId: item.userId,
      email: item.email,
      city: item.summary,
      task: item.title,
      date: "",
      notes: item.adminReply,
      createdAt: item.createdAt,
    })),
    pickups: bookings.map((booking) => ({
      id: booking.id,
      reference: booking.reference,
      passenger: `${booking.passenger.firstName} ${booking.passenger.lastName}`.trim(),
      email: booking.passenger.email,
      airport: booking.flight.airportLabel,
      arrival: `${booking.flight.arrivalDate} ${booking.flight.arrivalTime}`.trim(),
      flightNumber: booking.flight.flightNumber,
      destination: booking.destination.label || booking.destination.city,
      driver: booking.driver?.name || "",
      status: booking.status,
      totalPence: booking.totalPence,
      paidAt: booking.paidAt,
      createdAt: booking.createdAt,
    })),
    guides: [],
    threads: (threads.data ?? []).map((thread) => ({ id: thread.id, title: thread.title ?? "", updatedAt: thread.updated_at, messages: 0 })),
    directoryPartners: partners.map((partner) => ({ id: partner.id, name: partner.name, kind: partner.kind, cities: partner.cities })),
  };
}

function userFromDirectory(row: Record<string, unknown>): AdminUser {
  const name = [row.first_name, row.last_name].filter((part) => typeof part === "string" && part).join(" ");
  const status = row.account_status === "suspended" || row.account_status === "banned" ? "suspended" : "active";
  return {
    id: String(row.id ?? ""),
    name: name || String(row.email ?? ""),
    email: String(row.email ?? ""),
    phone: String(row.phone ?? ""),
    city: String(row.city ?? ""),
    registeredAt: String(row.created_at ?? ""),
    lastLogin: String(row.last_sign_in_at ?? ""),
    verified: Boolean(row.email_confirmed_at),
    status,
    accountType: row.account_type === "partner" ? "partner" : "individual",
    partnerRole: String(row.partner_role ?? ""),
    verification: String(row.verification_status ?? ""),
  };
}

export async function loadSnapshot(): Promise<AdminSnapshot> {
  const [accommodation, assistance, bookings, guides, remote, serviceDesk] = await Promise.all([
    listAccommodationRequests().catch(() => []),
    listAllAssistanceRequests().catch(() => []),
    listBookings().catch(() => []),
    listGuides(true).catch(() => []),
    loadRemote().catch(() => ({ connected: false, users: [] as AdminUser[], jobs: [] as AdminJob[], threads: [] as AdminThread[] })),
    listAdminServiceRequests("", { messages: false }).catch(() => ({ requests: [] as ServiceRequest[], message: "" })),
  ]);
  const serviceJobs = serviceDesk.requests.filter((item) => item.kind === "job");
  const jobs = remote.jobs.length > 0 ? remote.jobs : serviceJobs.map((item) => ({
    id: item.id,
    userId: item.userId,
    city: item.summary,
    area: "",
    postcode: "",
    jobTypes: [item.title],
    experience: item.status,
    rightToWork: item.email,
    createdAt: item.createdAt,
  }));

  return {
    accountsConnected: remote.connected,
    users: remote.users,
    jobs,
    serviceRequests: serviceDesk.requests,
    serviceRequestMessage: serviceDesk.message,
    accommodation,
    assistance: assistance.length > 0 ? assistance : serviceDesk.requests.filter((item) => item.kind === "assistance").map((item) => ({
      id: item.id,
      userId: item.userId,
      email: item.email,
      city: item.summary,
      task: item.title,
      date: "",
      notes: item.adminReply,
      createdAt: item.createdAt,
    })),
    pickups: bookings.map((booking) => ({
      id: booking.id,
      reference: booking.reference,
      passenger: `${booking.passenger.firstName} ${booking.passenger.lastName}`.trim(),
      email: booking.passenger.email,
      airport: booking.flight.airportLabel,
      arrival: `${booking.flight.arrivalDate} ${booking.flight.arrivalTime}`.trim(),
      flightNumber: booking.flight.flightNumber,
      destination: booking.destination.label || booking.destination.city,
      driver: booking.driver?.name || "",
      status: booking.status,
      totalPence: booking.totalPence,
      paidAt: booking.paidAt,
      createdAt: booking.createdAt,
    })),
    guides: guides.map((guide) => ({
      slug: guide.slug,
      title: guide.title,
      category: guide.category,
      published: guide.published,
      featured: guide.featured,
      updated: guide.updated,
    })),
    threads: remote.threads,
    directoryPartners: partners.map((partner) => ({ id: partner.id, name: partner.name, kind: partner.kind, cities: partner.cities })),
  };
}

async function loadRemote(): Promise<{ connected: boolean; users: AdminUser[]; jobs: AdminJob[]; threads: AdminThread[] }> {
  const admin = createServiceClient();
  if (!admin) {
    const { connected, accounts } = await loadAccountSummaries();
    return {
      connected,
      users: accounts.map((account) => ({
        id: account.id,
        name: account.name,
        email: account.email,
        phone: account.phone,
        city: account.city,
        registeredAt: account.registeredAt,
        lastLogin: account.lastLogin,
        verified: account.emailVerified,
        status: account.status === "active" ? "active" : "suspended",
        accountType: account.accountType,
        partnerRole: account.partnerRole,
        verification: account.verification,
      })),
      jobs: [],
      threads: [],
    };
  }
  const [profilesResult, listed, careersResult, threadsResult] = await Promise.all([
    admin.from("profiles").select("id, first_name, other_name, last_name, phone, account_type, partner_role, created_at, account_status, verification_status"),
    admin.auth.admin.listUsers({ perPage: 200 }).catch(() => ({ data: { users: [] } })),
    admin.from("career_activity").select("user_id, searches, updated_at"),
    admin.from("assistant_threads").select("id, title, messages, updated_at").order("updated_at", { ascending: false }).limit(100),
  ]);
  const profiles = profilesResult.data;
  const careers = careersResult.data;
  const threads = threadsResult.data;
  const authUsers = new Map((listed.data?.users ?? []).map((user) => [user.id, user]));
  const users: AdminUser[] = (profiles ?? []).map((row) => {
    const auth = authUsers.get(row.id);
    const name = [row.first_name, row.other_name, row.last_name].filter(Boolean).join(" ") || auth?.email || "Member";
    return {
      id: row.id,
      name,
      email: auth?.email ?? "",
      phone: row.phone ?? "",
      city: "",
      registeredAt: row.created_at ?? auth?.created_at ?? "",
      lastLogin: auth?.last_sign_in_at ?? "",
      verified: Boolean(auth?.email_confirmed_at),
      status: row.account_status === "suspended" || row.account_status === "banned" ? "suspended" : "active",
      accountType: row.account_type === "partner" ? "partner" : "individual",
      partnerRole: row.partner_role ?? "",
      verification: row.verification_status ?? "not_submitted",
    };
  });
  const jobs: AdminJob[] = [];
  for (const row of careers ?? []) {
    const searches = Array.isArray(row.searches) ? row.searches : [];
    for (const search of searches) {
      if (!search || typeof search !== "object") continue;
      const item = search as Record<string, unknown>;
      jobs.push({
        id: String(item.id ?? `${row.user_id}-${jobs.length}`),
        userId: row.user_id,
        city: String(item.city ?? ""),
        area: String(item.area ?? ""),
        postcode: String(item.postcode ?? ""),
        jobTypes: Array.isArray(item.jobTypes) ? item.jobTypes.map(String) : [],
        experience: String(item.experience ?? ""),
        rightToWork: String(item.rightToWork ?? ""),
        createdAt: String(item.createdAt ?? row.updated_at ?? ""),
      });
    }
  }
  return {
    connected: true,
    users,
    jobs,
    threads: (threads ?? []).map((thread) => ({
      id: thread.id,
      title: thread.title || "Conversation",
      updatedAt: thread.updated_at,
      messages: Array.isArray(thread.messages) ? thread.messages.length : 0,
    })),
  };
}

export function money(pence: number) {
  return new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP" }).format(pence / 100);
}

export function inMonth(iso: string, now = new Date()) {
  if (!iso) return false;
  const date = new Date(iso);
  return date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth();
}

export type OverviewPoint = { label: string; value: number };

export type AdminOverviewData = {
  connected: boolean;
  users: number;
  activeUsers: number;
  partners: number;
  verifiedPartners: number;
  pendingPartners: number;
  newUsers: number;
  newPartners: number;
  requests: number;
  openRequests: number;
  completedRequests: number;
  revenuePence: number;
  monthRevenuePence: number;
  aiToday: number;
  userGrowth: OverviewPoint[];
  partnerGrowth: OverviewPoint[];
  revenueTrend: OverviewPoint[];
  requestTrend: OverviewPoint[];
  services: OverviewPoint[];
  cities: OverviewPoint[];
  aiTrend: OverviewPoint[];
};

export async function loadOverview(): Promise<AdminOverviewData> {
  const supabase = await createSupabaseServer();
  const listed = supabase ? await supabase.rpc("admin_overview") : { data: null };
  const data = listed.data && typeof listed.data === "object" ? listed.data as Record<string, unknown> : null;
  return {
    connected: Boolean(data),
    users: numberValue(data?.users),
    activeUsers: numberValue(data?.activeUsers),
    partners: numberValue(data?.partners),
    verifiedPartners: numberValue(data?.verifiedPartners),
    pendingPartners: numberValue(data?.pendingPartners),
    newUsers: numberValue(data?.newUsers),
    newPartners: numberValue(data?.newPartners),
    requests: numberValue(data?.requests),
    openRequests: numberValue(data?.openRequests),
    completedRequests: numberValue(data?.completedRequests),
    revenuePence: numberValue(data?.revenuePence),
    monthRevenuePence: numberValue(data?.monthRevenuePence),
    aiToday: numberValue(data?.aiToday),
    userGrowth: monthPoints(data?.userMonths),
    partnerGrowth: monthPoints(data?.partnerMonths),
    revenueTrend: monthPoints(data?.revenueMonths),
    requestTrend: monthPoints(data?.requestMonths),
    services: [
      { label: "Homes", value: kindCount(data?.kinds, "accommodation") },
      { label: "Jobs", value: kindCount(data?.kinds, "job") },
      { label: "Pickups", value: kindCount(data?.kinds, "pickup") },
      { label: "Assist", value: kindCount(data?.kinds, "assistance") },
      { label: "Lessons", value: kindCount(data?.kinds, "driving") },
      { label: "Removals", value: kindCount(data?.kinds, "removals") },
      { label: "Translation", value: kindCount(data?.kinds, "translation") },
      { label: "Citizenship", value: kindCount(data?.kinds, "citizenship") },
      { label: "Cleaning", value: kindCount(data?.kinds, "cleaning") },
      { label: "Remote IT support", value: kindCount(data?.kinds, "remote_software") },
      { label: "Career transition", value: kindCount(data?.kinds, "career_transition") },
      { label: "Skills", value: kindCount(data?.kinds, "skills") },
      { label: "Tickets", value: kindCount(data?.kinds, "support") },
    ],
    cities: cityPoints(data?.cities),
    aiTrend: monthPoints(data?.aiMonths),
  };
}

function numberValue(value: unknown) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function monthPoints(value: unknown): OverviewPoint[] {
  const rows = Array.isArray(value) ? value : [];
  const counts = new Map(rows.map((row) => {
    const item = row as { month?: string; value?: number };
    return [String(item.month ?? ""), numberValue(item.value)] as const;
  }));
  const now = new Date();
  return Array.from({ length: 6 }, (_, index) => {
    const date = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (5 - index), 1));
    const key = date.toISOString().slice(0, 7);
    return { label: key.slice(5), value: counts.get(key) ?? 0 };
  });
}

function kindCount(value: unknown, kind: string) {
  if (!value || typeof value !== "object") return 0;
  return numberValue((value as Record<string, unknown>)[kind]);
}

function cityPoints(value: unknown): OverviewPoint[] {
  if (!Array.isArray(value)) return [];
  return value.map((row) => {
    const item = row as { label?: string; value?: number };
    return { label: String(item.label ?? "").slice(0, 3), value: numberValue(item.value) };
  }).filter((item) => item.label);
}

export function monthSeries(dates: string[], months = 6) {
  const now = new Date();
  const keys: string[] = [];
  for (let index = months - 1; index >= 0; index -= 1) {
    const date = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - index, 1));
    keys.push(date.toISOString().slice(0, 7));
  }
  const counts = new Map(keys.map((key) => [key, 0]));
  for (const iso of dates) {
    const key = iso.slice(0, 7);
    if (counts.has(key)) counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return keys.map((key) => ({ label: key.slice(5), value: counts.get(key) ?? 0 }));
}
