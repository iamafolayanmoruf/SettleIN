import { listAccommodationRequests } from "@/lib/accommodation/service";
import { listAllAssistanceRequests } from "@/lib/assistance/store";
import { listBookings } from "@/lib/pickup/store";
import { createServiceClient, createSupabaseServer } from "@/lib/supabase/server";
import type { User } from "@supabase/supabase-js";

export type AccountStatus = "active" | "suspended" | "banned";
export type AccountKind = "individual" | "partner";

export type AccountSummary = {
  id: string;
  name: string;
  email: string;
  phone: string;
  city: string;
  area: string;
  postcode: string;
  nationality: string;
  registeredAt: string;
  lastLogin: string;
  emailVerified: boolean;
  status: AccountStatus;
  requests: number;
  completed: number;
  aiUses: number;
  tickets: number;
  referral: string;
  accountType: AccountKind;
  avatarUrl: string;
  logoUrl: string;
  businessName: string;
  partnerRole: string;
  verification: string;
  partnerVerified: boolean;
  partnerVerifiedAt: string;
  partnerVerifiedBy: string;
  memberVerified: boolean;
  memberVerifiedAt: string;
  memberVerifiedBy: string;
  featured: boolean;
  hidden: boolean;
  earningsPence: number;
  adminRole: string;
  adminStatus: string;
};

export type AccountRequest = {
  id: string;
  service: string;
  status: string;
  partner: string;
  createdAt: string;
  completedAt: string;
  customerNotes: string;
  partnerNotes: string;
  reference: string;
  details: { label: string; value: string }[];
  history: { at: string; label: string }[];
  paymentReference: string;
  paymentStatus: string;
  amountPence: number;
};

export type AccountMessage = {
  id: string;
  at: string;
  question: string;
  answer: string;
  rating: string;
};

export type AccountPayment = {
  id: string;
  label: string;
  status: string;
  amountPence: number;
  paidAt: string;
  createdAt: string;
  method: string;
  bookingReference: string;
  refunds: string;
  breakdown: { label: string; amountPence: number }[];
};

export type AccountReview = {
  bookingId: string;
  reference: string;
  customerName: string;
  rating: number;
  comment: string;
  reviewedAt: string;
};

export type AccountNote = {
  id: string;
  author: string;
  body: string;
  tags: string;
  followUp: string;
  createdAt: string;
  updatedAt: string;
};

export type AccountDocument = {
  id: string;
  kind: string;
  fileName: string;
  fileUrl: string;
  status: string;
  reviewNote: string;
  createdAt: string;
};

export type AccountNotice = {
  id: string;
  channel: string;
  subject: string;
  body: string;
  createdAt: string;
};

export type AccountAudit = {
  id: string;
  at: string;
  admin: string;
  action: string;
  previous: string;
  next: string;
  ip: string;
  device: string;
  status: string;
};

export type AccountTimeline = {
  at: string;
  label: string;
};

export type AccountDossier = {
  summary: AccountSummary;
  userCode: string;
  firstName: string;
  otherName: string;
  lastName: string;
  dateOfBirth: string;
  address: string;
  occupation: string;
  phoneVerified: boolean;
  emailConfirmedAt: string;
  profileCompletion: number;
  aiDisabled: boolean;
  suspicious: boolean;
  assignedAgent: string;
  accountManager: string;
  businessName: string;
  tradingName: string;
  companyNumber: string;
  vatNumber: string;
  website: string;
  description: string;
  socialLinks: string;
  servicesOffered: string;
  pricingNotes: string;
  availability: string;
  workingHours: string;
  citiesCovered: string;
  areasCovered: string;
  postcodesCovered: string;
  emergencyContact: string;
  commissionPercent: string;
  disabledServices: string;
  requests: AccountRequest[];
  messages: AccountMessage[];
  payments: AccountPayment[];
  notes: AccountNote[];
  documents: AccountDocument[];
  notices: AccountNotice[];
  audit: AccountAudit[];
  timeline: AccountTimeline[];
  reviews: AccountReview[];
  bank: { bankName: string; accountHolder: string; accountNumber: string; sortCode: string } | null;
  payouts: { bookingId: string; amountPence: number; status: string; paidAt: string }[];
};

type ProfileRow = Record<string, unknown>;

function directoryRows(data: unknown): ProfileRow[] {
  try {
    const parsed = typeof data === "string" ? JSON.parse(data) as unknown : data;
    return Array.isArray(parsed) ? parsed as ProfileRow[] : [];
  } catch {
    return [];
  }
}

const done = new Set(["completed", "picked_up"]);

export async function loadAccountSummaries(): Promise<{ connected: boolean; accounts: AccountSummary[] }> {
  const admin = createServiceClient();
  if (!admin) return sessionSummaries();
  const [profilesResult, authUsers, accommodation, threads, careers, assistance, bookings] = await Promise.all([
    admin.from("profiles").select("*"),
    listAuthUsers(admin),
    admin.from("accommodation_requests").select("user_id, status, email"),
    admin.from("assistant_threads").select("user_id, messages"),
    admin.from("career_activity").select("user_id, searches"),
    listAllAssistanceRequests().catch(() => []),
    listBookings().catch(() => []),
  ]);
  const auth = new Map(authUsers.map((user) => [user.id, user]));
  const requests = new Map<string, { total: number; completed: number }>();
  const add = (id: string, status: string) => {
    if (!id) return;
    const current = requests.get(id) ?? { total: 0, completed: 0 };
    current.total += 1;
    if (done.has(status)) current.completed += 1;
    requests.set(id, current);
  };
  for (const row of accommodation.data ?? []) add(String(row.user_id ?? ""), String(row.status ?? ""));
  for (const row of careers.data ?? []) {
    const searches = Array.isArray(row.searches) ? row.searches.length : 0;
    const current = requests.get(String(row.user_id)) ?? { total: 0, completed: 0 };
    current.total += searches;
    requests.set(String(row.user_id), current);
  }
  for (const item of assistance) add(item.userId, "submitted");
  const earnings = new Map<string, number>();
  for (const booking of bookings) {
    const email = booking.passenger.email.trim().toLowerCase();
    add(email, booking.status);
    if (booking.paidAt) earnings.set(email, (earnings.get(email) ?? 0) + booking.totalPence);
  }
  const ai = new Map<string, number>();
  for (const thread of threads.data ?? []) {
    const messages = Array.isArray(thread.messages) ? thread.messages : [];
    const questions = messages.filter((message) => message && typeof message === "object" && (message as { role?: string }).role === "user").length;
    const id = String(thread.user_id ?? "");
    ai.set(id, (ai.get(id) ?? 0) + questions);
  }
  const accounts = (profilesResult.data ?? []).map((row) => {
    const user = auth.get(String(row.id));
    const email = (user?.email ?? "").trim().toLowerCase();
    const byId = requests.get(String(row.id)) ?? { total: 0, completed: 0 };
    const byEmail = requests.get(email) ?? { total: 0, completed: 0 };
    return toSummary(row, user, {
      requests: byId.total + byEmail.total,
      completed: byId.completed + byEmail.completed,
      aiUses: ai.get(String(row.id)) ?? 0,
      earningsPence: earnings.get(email) ?? 0,
    });
  });
  return { connected: true, accounts };
}

async function sessionSummaries(): Promise<{ connected: boolean; accounts: AccountSummary[] }> {
  const supabase = await createSupabaseServer();
  if (!supabase) return { connected: false, accounts: [] };
  const [directory, accommodation, threads, careers, assistance, bookings] = await Promise.all([
    supabase.rpc("admin_account_directory"),
    supabase.from("accommodation_requests").select("user_id, status, email"),
    supabase.from("assistant_threads").select("user_id, messages"),
    supabase.from("career_activity").select("user_id, searches"),
    listAllAssistanceRequests().catch(() => []),
    listBookings().catch(() => []),
  ]);
  const rows = directoryRows(directory.data);
  if (directory.error || rows.length === 0) {
    const allowed = await supabase.rpc("is_dashboard_admin");
    if (allowed.data !== true) return { connected: false, accounts: [] };
  }
  const requests = new Map<string, { total: number; completed: number }>();
  const add = (id: string, status: string) => {
    if (!id) return;
    const current = requests.get(id) ?? { total: 0, completed: 0 };
    current.total += 1;
    if (done.has(status)) current.completed += 1;
    requests.set(id, current);
  };
  for (const row of accommodation.data ?? []) add(String(row.user_id ?? ""), String(row.status ?? ""));
  for (const row of careers.data ?? []) {
    const searches = Array.isArray(row.searches) ? row.searches.length : 0;
    const current = requests.get(String(row.user_id)) ?? { total: 0, completed: 0 };
    current.total += searches;
    requests.set(String(row.user_id), current);
  }
  for (const item of assistance) add(item.userId, "submitted");
  const earnings = new Map<string, number>();
  for (const booking of bookings) {
    const email = booking.passenger.email.trim().toLowerCase();
    add(email, booking.status);
    if (booking.paidAt) earnings.set(email, (earnings.get(email) ?? 0) + booking.totalPence);
  }
  const ai = new Map<string, number>();
  for (const thread of threads.data ?? []) {
    const messages = Array.isArray(thread.messages) ? thread.messages : [];
    const questions = messages.filter((message) => message && typeof message === "object" && (message as { role?: string }).role === "user").length;
    const id = String(thread.user_id ?? "");
    ai.set(id, (ai.get(id) ?? 0) + questions);
  }
  const accounts = rows.map((row) => {
    const email = String(row.email ?? "").trim().toLowerCase();
    const id = String(row.id ?? "");
    const byId = requests.get(id) ?? { total: 0, completed: 0 };
    const byEmail = requests.get(email) ?? { total: 0, completed: 0 };
    return toSummary(row, authShape(row), {
      requests: byId.total + byEmail.total,
      completed: byId.completed + byEmail.completed,
      aiUses: ai.get(id) ?? 0,
      earningsPence: earnings.get(email) ?? 0,
    });
  });
  return { connected: true, accounts };
}

function authShape(row: ProfileRow): User {
  return {
    email: String(row.email ?? ""),
    email_confirmed_at: typeof row.email_confirmed_at === "string" ? row.email_confirmed_at : null,
    last_sign_in_at: typeof row.last_sign_in_at === "string" ? row.last_sign_in_at : null,
    created_at: typeof row.created_at === "string" ? row.created_at : "",
  } as User;
}

async function partnerMoney(id: string) {
  const supabase = createServiceClient() ?? (await createSupabaseServer());
  if (!supabase) return { bank: null, payouts: [] as AccountDossier["payouts"] };
  const [bankResult, earningResult] = await Promise.all([
    supabase.rpc("read_partner_bank", { account: id }),
    supabase.from("driver_earnings").select("booking_id, amount_pence, status, paid_at").eq("partner_id", id).order("completed_at", { ascending: false }),
  ]);
  const row = bankResult.data && typeof bankResult.data === "object" ? bankResult.data as Record<string, unknown> : null;
  return {
    bank: row ? {
      bankName: String(row.bankName ?? ""),
      accountHolder: String(row.accountHolder ?? ""),
      accountNumber: String(row.accountNumber ?? ""),
      sortCode: String(row.sortCode ?? ""),
    } : null,
    payouts: (earningResult.data ?? []).map((item) => ({
      bookingId: String(item.booking_id),
      amountPence: Number(item.amount_pence) || 0,
      status: item.status === "paid" ? "Paid" : "Pending",
      paidAt: item.paid_at ? String(item.paid_at) : "",
    })),
  };
}

export async function loadAccountDossier(id: string): Promise<AccountDossier | null> {
  const admin = createServiceClient();
  if (!admin) return sessionDossier(id);
  await admin.rpc("sync_partner_documents", { account: id });
  const [profileResult, userResult, accommodation, threads, feedback, careers, notes, audit, documents, notices, assistance, bookings, reviewRows] = await Promise.all([
    admin.from("profiles").select("*").eq("id", id).maybeSingle(),
    admin.auth.admin.getUserById(id),
    listAccommodationRequests().catch(() => []),
    admin.from("assistant_threads").select("id, title, messages, updated_at").eq("user_id", id),
    admin.from("assistant_feedback").select("message_id, rating").eq("user_id", id),
    admin.from("career_activity").select("searches, updated_at").eq("user_id", id).maybeSingle(),
    admin.from("admin_notes").select("*").eq("account_id", id).order("created_at", { ascending: false }),
    admin.from("admin_audit").select("*").eq("account_id", id).order("at", { ascending: false }).limit(200),
    admin.from("account_documents").select("*").eq("account_id", id).order("created_at", { ascending: false }),
    admin.from("account_notices").select("*").eq("account_id", id).order("created_at", { ascending: false }),
    listAllAssistanceRequests().catch(() => []),
    listBookings().catch(() => []),
    admin.from("pickup_trip_reviews").select("booking_id, rating, comment, created_at").eq("driver_id", id).order("created_at", { ascending: false }),
  ]);
  const row = profileResult.data;
  if (!row) return null;
  const user = userResult.data.user ?? undefined;
  const email = (user?.email ?? "").trim().toLowerCase();
  const ratings = new Map((feedback.data ?? []).map((item) => [String(item.message_id), String(item.rating)]));
  const requests: AccountRequest[] = [];
  for (const item of accommodation) {
    if (item.userId !== id && item.email.trim().toLowerCase() !== email) continue;
    requests.push(requestRecord({
      id: item.id,
      service: "Accommodation",
      status: item.status,
      partner: item.partnerName || "Unassigned",
      createdAt: item.createdAt,
      completedAt: item.status === "completed" ? item.createdAt : "",
      customerNotes: item.notes,
      partnerNotes: item.internalNotes,
      details: [["City", item.city], ["Notes", item.notes]],
    }));
  }
  const searches = Array.isArray(careers.data?.searches) ? careers.data.searches : [];
  for (const search of searches) {
    if (!search || typeof search !== "object") continue;
    const item = search as Record<string, unknown>;
    requests.push(requestRecord({
      id: String(item.id ?? ""),
      service: "Job support",
      status: "submitted",
      partner: "Unassigned",
      createdAt: String(item.createdAt ?? careers.data?.updated_at ?? ""),
      completedAt: "",
      customerNotes: [item.city, item.area, item.postcode].filter(Boolean).join(", "),
      partnerNotes: "",
      details: [["City", String(item.city ?? "")], ["Area", String(item.area ?? "")], ["Postcode", String(item.postcode ?? "")]],
    }));
  }
  for (const item of assistance) {
    if (item.userId !== id && item.email.trim().toLowerCase() !== email) continue;
    requests.push(requestRecord({
      id: item.id,
      service: "Personal assistance",
      status: "submitted",
      partner: "Unassigned",
      createdAt: item.createdAt,
      completedAt: "",
      customerNotes: [item.task, item.notes].filter(Boolean).join(" — "),
      partnerNotes: "",
      details: [["Task", item.task], ["Notes", item.notes]],
    }));
  }
  const payments: AccountPayment[] = [];
  for (const booking of bookings) {
    if (!bookingForAccount(booking, id, email)) continue;
    requests.push(pickupRequest(booking));
    payments.push(pickupPayment(booking));
  }
  const messages: AccountMessage[] = [];
  for (const thread of threads.data ?? []) {
    const stored = Array.isArray(thread.messages) ? thread.messages : [];
    for (let index = 0; index < stored.length; index += 1) {
      const message = stored[index] as { id?: string; role?: string; content?: string; createdAt?: string; feedback?: string };
      if (message.role !== "user") continue;
      const answer = stored.slice(index + 1).find((item) => (item as { role?: string }).role === "assistant") as { content?: string } | undefined;
      messages.push({
        id: String(message.id ?? `${thread.id}-${index}`),
        at: String(message.createdAt ?? thread.updated_at ?? ""),
        question: String(message.content ?? ""),
        answer: String(answer?.content ?? ""),
        rating: ratings.get(String(message.id ?? "")) || message.feedback || "",
      });
    }
  }
  const summary = toSummary(row, user ?? undefined, {
    requests: requests.length,
    completed: requests.filter((item) => done.has(item.status)).length,
    aiUses: messages.length,
    earningsPence: payments.reduce((sum, item) => sum + (item.paidAt ? item.amountPence : 0), 0),
  });
  const notesOut = (notes.data ?? []).map(noteFrom);
  const auditOut = (audit.data ?? []).map(auditFrom);
  const documentsOut = (await openDocumentFiles(admin, documents.data ?? [])).map(documentFrom);
  const noticesOut = (notices.data ?? []).map(noticeFrom);
  return {
    summary,
    userCode: String(row.id),
    firstName: text(row, "first_name"),
    otherName: text(row, "other_name"),
    lastName: text(row, "last_name"),
    dateOfBirth: text(row, "date_of_birth"),
    address: text(row, "address_line"),
    occupation: text(row, "occupation"),
    phoneVerified: row.phone_verified === true,
    emailConfirmedAt: user?.email_confirmed_at ?? "",
    profileCompletion: completion(row, Boolean(user?.email_confirmed_at)),
    aiDisabled: row.ai_disabled === true,
    suspicious: row.suspicious === true,
    assignedAgent: text(row, "assigned_agent"),
    accountManager: text(row, "account_manager"),
    businessName: text(row, "business_name"),
    tradingName: text(row, "trading_name"),
    companyNumber: text(row, "company_number"),
    vatNumber: text(row, "vat_number"),
    website: text(row, "website"),
    description: text(row, "description"),
    socialLinks: text(row, "social_links"),
    servicesOffered: text(row, "services_offered"),
    pricingNotes: text(row, "pricing_notes"),
    availability: text(row, "availability"),
    workingHours: text(row, "working_hours"),
    citiesCovered: text(row, "cities_covered"),
    areasCovered: text(row, "areas_covered"),
    postcodesCovered: text(row, "postcodes_covered"),
    emergencyContact: text(row, "emergency_contact"),
    commissionPercent: row.commission_percent == null ? "" : String(row.commission_percent),
    disabledServices: text(row, "disabled_services"),
    requests: requests.sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    messages,
    payments,
    notes: notesOut,
    documents: documentsOut,
    notices: noticesOut,
    audit: auditOut,
    timeline: timeline(summary, requests, payments, noticesOut, auditOut, documentsOut),
    reviews: reviewsFor(reviewRows.data ?? [], bookings),
    ...(await partnerMoney(id)),
  };
}

async function sessionDossier(id: string): Promise<AccountDossier | null> {
  const supabase = await createSupabaseServer();
  if (!supabase) return null;
  const allowed = await supabase.rpc("is_dashboard_admin");
  if (allowed.data !== true) return null;
  await supabase.rpc("sync_partner_documents", { account: id });
  const directory = await supabase.rpc("admin_account_directory");
  const rows = Array.isArray(directory.data) ? directory.data as ProfileRow[] : [];
  const listed = rows.find((row) => String(row.id) === id);
  if (!listed) return null;
  const [profileResult, accommodation, threads, feedback, careers, notes, audit, documents, notices, assistance, bookings, reviewRows] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", id).maybeSingle(),
    listAccommodationRequests().catch(() => []),
    supabase.from("assistant_threads").select("id, title, messages, updated_at").eq("user_id", id),
    supabase.from("assistant_feedback").select("message_id, rating").eq("user_id", id),
    supabase.from("career_activity").select("searches, updated_at").eq("user_id", id).maybeSingle(),
    supabase.from("admin_notes").select("*").eq("account_id", id).order("created_at", { ascending: false }),
    supabase.from("admin_audit").select("*").eq("account_id", id).order("at", { ascending: false }).limit(200),
    supabase.from("account_documents").select("*").eq("account_id", id).order("created_at", { ascending: false }),
    supabase.from("account_notices").select("*").eq("account_id", id).order("created_at", { ascending: false }),
    listAllAssistanceRequests().catch(() => []),
    listBookings().catch(() => []),
    supabase.from("pickup_trip_reviews").select("booking_id, rating, comment, created_at").eq("driver_id", id).order("created_at", { ascending: false }),
  ]);
  const row = profileResult.data ?? listed;
  const user = authShape(listed);
  const email = (user.email ?? "").trim().toLowerCase();
  const ratings = new Map((feedback.data ?? []).map((item) => [String(item.message_id), String(item.rating)]));
  const requests: AccountRequest[] = [];
  for (const item of accommodation) {
    if (item.userId !== id && item.email.trim().toLowerCase() !== email) continue;
    requests.push(requestRecord({
      id: item.id,
      service: "Accommodation",
      status: item.status,
      partner: item.partnerName || "Unassigned",
      createdAt: item.createdAt,
      completedAt: item.status === "completed" ? item.createdAt : "",
      customerNotes: item.notes,
      partnerNotes: item.internalNotes,
      details: [["City", item.city], ["Notes", item.notes]],
    }));
  }
  const searches = Array.isArray(careers.data?.searches) ? careers.data.searches : [];
  for (const search of searches) {
    if (!search || typeof search !== "object") continue;
    const item = search as Record<string, unknown>;
    requests.push(requestRecord({
      id: String(item.id ?? ""),
      service: "Job support",
      status: "submitted",
      partner: "Unassigned",
      createdAt: String(item.createdAt ?? careers.data?.updated_at ?? ""),
      completedAt: "",
      customerNotes: [item.city, item.area, item.postcode].filter(Boolean).join(", "),
      partnerNotes: "",
      details: [["City", String(item.city ?? "")], ["Area", String(item.area ?? "")], ["Postcode", String(item.postcode ?? "")]],
    }));
  }
  for (const item of assistance) {
    if (item.userId !== id && item.email.trim().toLowerCase() !== email) continue;
    requests.push(requestRecord({
      id: item.id,
      service: "Personal assistance",
      status: "submitted",
      partner: "Unassigned",
      createdAt: item.createdAt,
      completedAt: "",
      customerNotes: [item.task, item.notes].filter(Boolean).join(" — "),
      partnerNotes: "",
      details: [["Task", item.task], ["Notes", item.notes]],
    }));
  }
  const payments: AccountPayment[] = [];
  for (const booking of bookings) {
    if (!bookingForAccount(booking, id, email)) continue;
    requests.push(pickupRequest(booking));
    payments.push(pickupPayment(booking));
  }
  const messages: AccountMessage[] = [];
  for (const thread of threads.data ?? []) {
    const stored = Array.isArray(thread.messages) ? thread.messages : [];
    for (let index = 0; index < stored.length; index += 1) {
      const message = stored[index] as { id?: string; role?: string; content?: string; createdAt?: string; feedback?: string };
      if (message.role !== "user") continue;
      const answer = stored.slice(index + 1).find((item) => (item as { role?: string }).role === "assistant") as { content?: string } | undefined;
      messages.push({
        id: String(message.id ?? `${thread.id}-${index}`),
        at: String(message.createdAt ?? thread.updated_at ?? ""),
        question: String(message.content ?? ""),
        answer: String(answer?.content ?? ""),
        rating: ratings.get(String(message.id ?? "")) || message.feedback || "",
      });
    }
  }
  const summary = toSummary(row, user, {
    requests: requests.length,
    completed: requests.filter((item) => done.has(item.status)).length,
    aiUses: messages.length,
    earningsPence: payments.reduce((sum, item) => sum + (item.paidAt ? item.amountPence : 0), 0),
  });
  const notesOut = (notes.data ?? []).map(noteFrom);
  const auditOut = (audit.data ?? []).map(auditFrom);
  const documentsOut = (await openDocumentFiles(supabase, documents.data ?? [])).map(documentFrom);
  const noticesOut = (notices.data ?? []).map(noticeFrom);
  return {
    summary,
    userCode: String(row.id ?? id),
    firstName: text(row, "first_name"),
    otherName: text(row, "other_name"),
    lastName: text(row, "last_name"),
    dateOfBirth: text(row, "date_of_birth"),
    address: text(row, "address_line"),
    occupation: text(row, "occupation"),
    phoneVerified: row.phone_verified === true,
    emailConfirmedAt: user.email_confirmed_at ?? "",
    profileCompletion: completion(row, Boolean(user.email_confirmed_at)),
    aiDisabled: row.ai_disabled === true,
    suspicious: row.suspicious === true,
    assignedAgent: text(row, "assigned_agent"),
    accountManager: text(row, "account_manager"),
    businessName: text(row, "business_name"),
    tradingName: text(row, "trading_name"),
    companyNumber: text(row, "company_number"),
    vatNumber: text(row, "vat_number"),
    website: text(row, "website"),
    description: text(row, "description"),
    socialLinks: text(row, "social_links"),
    servicesOffered: text(row, "services_offered"),
    pricingNotes: text(row, "pricing_notes"),
    availability: text(row, "availability"),
    workingHours: text(row, "working_hours"),
    citiesCovered: text(row, "cities_covered"),
    areasCovered: text(row, "areas_covered"),
    postcodesCovered: text(row, "postcodes_covered"),
    emergencyContact: text(row, "emergency_contact"),
    commissionPercent: row.commission_percent == null ? "" : String(row.commission_percent),
    disabledServices: text(row, "disabled_services"),
    requests: requests.sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    messages,
    payments,
    notes: notesOut,
    documents: documentsOut,
    notices: noticesOut,
    audit: auditOut,
    timeline: timeline(summary, requests, payments, noticesOut, auditOut, documentsOut),
    reviews: reviewsFor(reviewRows.data ?? [], bookings),
    ...(await partnerMoney(id)),
  };
}

function toSummary(row: ProfileRow, user: User | undefined, counts: { requests: number; completed: number; aiUses: number; earningsPence: number }): AccountSummary {
  const name = [text(row, "first_name"), text(row, "other_name"), text(row, "last_name")].filter(Boolean).join(" ") || user?.email || "Member";
  const status = text(row, "account_status");
  return {
    id: String(row.id),
    name,
    email: user?.email ?? "",
    phone: text(row, "phone"),
    city: text(row, "city"),
    area: text(row, "area"),
    postcode: text(row, "postcode"),
    nationality: text(row, "nationality"),
    registeredAt: text(row, "created_at") || user?.created_at || "",
    lastLogin: user?.last_sign_in_at ?? "",
    emailVerified: Boolean(user?.email_confirmed_at),
    status: status === "suspended" || status === "banned" ? status : "active",
    requests: counts.requests,
    completed: counts.completed,
    aiUses: counts.aiUses,
    tickets: 0,
    referral: text(row, "referral_source"),
    accountType: text(row, "account_type") === "partner" ? "partner" : "individual",
    avatarUrl: text(row, "avatar_url"),
    logoUrl: text(row, "logo_url"),
    businessName: text(row, "business_name"),
    partnerRole: text(row, "partner_role"),
    verification: text(row, "verification_status") || "not_submitted",
    partnerVerified: row.partner_verified === true,
    partnerVerifiedAt: text(row, "partner_verified_at"),
    partnerVerifiedBy: text(row, "partner_verified_by"),
    memberVerified: row.member_verified === true,
    memberVerifiedAt: text(row, "member_verified_at"),
    memberVerifiedBy: text(row, "member_verified_by"),
    featured: row.featured === true,
    hidden: row.hidden_from_search === true,
    earningsPence: counts.earningsPence,
    adminRole: text(row, "admin_role"),
    adminStatus: text(row, "admin_status"),
  };
}

function requestRecord(input: Omit<AccountRequest, "reference" | "details" | "history" | "paymentReference" | "paymentStatus" | "amountPence"> & { details?: [string, string][] }): AccountRequest {
  return {
    ...input,
    reference: input.id,
    details: (input.details ?? []).filter(([, value]) => value).map(([label, value]) => ({ label, value })),
    history: [
      { at: input.createdAt, label: "Submitted" },
      ...(input.completedAt ? [{ at: input.completedAt, label: "Completed" }] : []),
      { at: input.createdAt, label: `Status · ${input.status.replaceAll("_", " ")}` },
    ],
    paymentReference: "",
    paymentStatus: "",
    amountPence: 0,
  };
}

function pickupRequest(booking: Awaited<ReturnType<typeof listBookings>>[number]): AccountRequest {
  const history = [
    { at: booking.createdAt, label: "Booking created" },
    ...(booking.paidAt ? [{ at: booking.paidAt, label: "Payment received" }] : []),
    ...(booking.assignment?.assignedAt ? [{ at: booking.assignment.assignedAt, label: booking.assignment.assignedBy === "admin" ? "Assigned by Admin" : "Driver assigned" }] : []),
    ...(booking.rideStartedAt ? [{ at: booking.rideStartedAt, label: "Trip started" }] : []),
    ...(booking.driverCompletedAt ? [{ at: booking.driverCompletedAt, label: "Passenger picked up" }] : []),
    ...(booking.memberConfirmedAt || booking.tripCompletedAt ? [{ at: booking.memberConfirmedAt || booking.tripCompletedAt || "", label: "Trip completed" }] : []),
  ];
  return {
    id: booking.id,
    service: "Airport pickup",
    status: booking.status,
    partner: booking.driver?.name || "Unassigned",
    createdAt: booking.createdAt,
    completedAt: booking.status === "completed" ? booking.tripCompletedAt || booking.paidAt || booking.createdAt : "",
    customerNotes: booking.flight.notes,
    partnerNotes: "",
    reference: booking.reference || booking.id,
    details: [
      ["Passenger", `${booking.passenger.firstName} ${booking.passenger.lastName}`.trim()],
      ["Phone", booking.passenger.phone],
      ["Email", booking.passenger.email],
      ["Country travelling from", booking.flight.departureCountry],
      ["Airport", booking.flight.airportLabel],
      ["Destination", booking.destination.address || booking.destination.label],
      ["Postcode", booking.destination.postcode],
      ["Pickup date", booking.flight.arrivalDate],
      ["Pickup time", booking.flight.arrivalTime],
      ["Vehicle", booking.vehicleName],
      ["Notes", booking.flight.notes],
    ].filter(([, value]) => value).map(([label, value]) => ({ label, value })),
    history: history.filter((item) => item.at),
    paymentReference: booking.paymentReference,
    paymentStatus: booking.paidAt ? "Paid" : "Unpaid",
    amountPence: booking.totalPence,
  };
}

function bookingForAccount(booking: Awaited<ReturnType<typeof listBookings>>[number], id: string, email: string) {
  if (booking.passenger.email.trim().toLowerCase() === email) return true;
  return booking.driver?.partnerId === id;
}

function reviewsFor(rows: { booking_id?: unknown; rating?: unknown; comment?: unknown; created_at?: unknown }[], bookings: Awaited<ReturnType<typeof listBookings>>): AccountReview[] {
  const byId = new Map(bookings.map((booking) => [booking.id, booking]));
  return rows.map((row) => {
    const booking = byId.get(String(row.booking_id ?? ""));
    const customerName = booking ? `${booking.passenger.firstName} ${booking.passenger.lastName}`.trim() : "";
    return {
      bookingId: String(row.booking_id ?? ""),
      reference: booking?.reference || String(row.booking_id ?? ""),
      customerName: customerName || "Customer",
      rating: Number(row.rating) || 0,
      comment: String(row.comment ?? ""),
      reviewedAt: String(row.created_at ?? ""),
    };
  });
}

function pickupPayment(booking: Awaited<ReturnType<typeof listBookings>>[number]): AccountPayment {
  const fare = booking.quote.fares.find((item) => item.vehicleId === booking.vehicleId);
  const breakdown = [
    ...(fare ? [
      { label: "Base fare", amountPence: fare.basePence },
      { label: "Distance", amountPence: fare.distancePence },
      { label: "Time", amountPence: fare.timePence },
      { label: "Airport fee", amountPence: fare.airportPence },
      ...(fare.surchargePence ? [{ label: fare.surchargeLabel || "Surcharge", amountPence: fare.surchargePence }] : []),
      ...(fare.discountPence ? [{ label: fare.discountLabel || "Discount", amountPence: -fare.discountPence }] : []),
    ] : []),
    ...booking.quote.addons.filter((addon) => booking.addonIds.includes(addon.id)).map((addon) => ({ label: addon.name, amountPence: addon.pricePence })),
  ].filter((item) => item.amountPence !== 0);
  return {
    id: booking.paymentReference || booking.reference || booking.id,
    label: `${booking.flight.airportLabel} to ${booking.destination.label || booking.destination.city}`,
    status: booking.paidAt ? "paid" : booking.status,
    amountPence: booking.totalPence,
    paidAt: booking.paidAt ?? "",
    createdAt: booking.createdAt,
    method: booking.paymentMethod || "Demo Card",
    bookingReference: booking.reference || booking.id,
    refunds: "No refund recorded",
    breakdown: breakdown.length ? breakdown : [{ label: "Total", amountPence: booking.totalPence }],
  };
}

function timeline(summary: AccountSummary, requests: AccountRequest[], payments: AccountPayment[], notices: AccountNotice[], audit: AccountAudit[], documents: AccountDocument[]): AccountTimeline[] {
  const events: AccountTimeline[] = [];
  if (summary.registeredAt) events.push({ at: summary.registeredAt, label: "Registration" });
  if (summary.lastLogin) events.push({ at: summary.lastLogin, label: "Login history" });
  if (summary.emailVerified) events.push({ at: summary.registeredAt, label: "Email verification" });
  if (summary.partnerVerified && summary.partnerVerifiedAt) events.push({ at: summary.partnerVerifiedAt, label: `Verification badge awarded${summary.partnerVerifiedBy ? ` by ${summary.partnerVerifiedBy}` : ""}` });
  if (summary.memberVerified && summary.memberVerifiedAt) events.push({ at: summary.memberVerifiedAt, label: `Verification badge awarded${summary.memberVerifiedBy ? ` by ${summary.memberVerifiedBy}` : ""}` });
  for (const request of requests) {
    events.push({ at: request.createdAt, label: `${request.service} request ${request.status.replaceAll("_", " ")}` });
    if (request.partner && request.partner !== "Unassigned") events.push({ at: request.createdAt, label: `Driver assignment · ${request.partner}` });
    if (request.status === "completed" && request.completedAt) events.push({ at: request.completedAt, label: `Completed trip · ${request.reference}` });
  }
  for (const payment of payments.filter((item) => item.paidAt)) events.push({ at: payment.paidAt, label: `Payment · ${payment.label}` });
  for (const notice of notices) events.push({ at: notice.createdAt, label: `Account update · ${notice.subject || "Message"}` });
  for (const document of documents) events.push({ at: document.createdAt, label: `Verification event · ${document.kind} ${document.status}` });
  for (const entry of audit) {
    const action = entry.action.replaceAll("-", " ");
    const label = entry.action.includes("password") ? "Password change" : entry.action.includes("suspend") || entry.action.includes("ban") || entry.action.includes("activate") ? "Status change" : entry.action.includes("verified") || entry.action.includes("badge") ? "Verification badge" : "Admin action";
    events.push({ at: entry.at, label: `${label} · ${action}${entry.admin ? ` · ${entry.admin}` : ""}` });
  }
  return events.filter((event) => event.at).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 120);
}

function completion(row: ProfileRow, emailVerified: boolean) {
  const values = [
    text(row, "first_name"),
    text(row, "last_name"),
    text(row, "phone"),
    text(row, "city"),
    text(row, "area"),
    text(row, "postcode"),
    text(row, "address_line"),
    text(row, "nationality"),
    text(row, "occupation"),
    text(row, "date_of_birth"),
    emailVerified ? "yes" : "",
    row.phone_verified === true ? "yes" : "",
  ];
  if (text(row, "account_type") === "partner") {
    values.push(text(row, "business_name"), text(row, "services_offered"), text(row, "cities_covered"), text(row, "partner_role"));
  }
  const filled = values.filter(Boolean).length;
  return Math.round((filled / values.length) * 100);
}

function text(row: ProfileRow, key: string) {
  const value = row[key];
  return typeof value === "string" ? value : value == null ? "" : String(value);
}

function noteFrom(row: ProfileRow): AccountNote {
  return {
    id: text(row, "id"),
    author: text(row, "author"),
    body: text(row, "body"),
    tags: text(row, "tags"),
    followUp: text(row, "follow_up"),
    createdAt: text(row, "created_at"),
    updatedAt: text(row, "updated_at"),
  };
}

function auditFrom(row: ProfileRow): AccountAudit {
  return {
    id: text(row, "id"),
    at: text(row, "at"),
    admin: text(row, "admin_name"),
    action: text(row, "action"),
    previous: text(row, "previous_value"),
    next: text(row, "next_value"),
    ip: text(row, "ip"),
    device: text(row, "device"),
    status: text(row, "status"),
  };
}

function documentFrom(row: ProfileRow): AccountDocument {
  return {
    id: text(row, "id"),
    kind: text(row, "kind"),
    fileName: text(row, "file_name"),
    fileUrl: text(row, "file_url"),
    status: text(row, "status"),
    reviewNote: text(row, "review_note"),
    createdAt: text(row, "updated_at") || text(row, "created_at"),
  };
}

async function openDocumentFiles(client: { storage: { from: (bucket: string) => { createSignedUrl: (path: string, expires: number) => Promise<{ data: { signedUrl: string } | null }> } } }, rows: ProfileRow[]) {
  return Promise.all(rows.map(async (row) => {
    const url = text(row, "file_url");
    if (!url || url.startsWith("http")) return row;
    const signed = await client.storage.from("driver-documents").createSignedUrl(url, 60 * 60);
    return signed.data?.signedUrl ? { ...row, file_url: signed.data.signedUrl } : row;
  }));
}

function noticeFrom(row: ProfileRow): AccountNotice {
  return {
    id: text(row, "id"),
    channel: text(row, "channel"),
    subject: text(row, "subject"),
    body: text(row, "body"),
    createdAt: text(row, "created_at"),
  };
}

async function listAuthUsers(admin: NonNullable<ReturnType<typeof createServiceClient>>) {
  const users: User[] = [];
  for (let page = 1; page <= 25; page += 1) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (error || !data.users.length) break;
    users.push(...data.users);
    if (data.users.length < 200) break;
  }
  return users;
}
