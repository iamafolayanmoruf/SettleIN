import { randomBytes, randomUUID } from "node:crypto";
import { notifyAdmins } from "@/lib/admin/notify";
import { saveAccountNotice } from "@/lib/notifications/save";
import { sendPartnerMail } from "@/lib/partner/mail";
import { createServiceClient, createSupabaseServer } from "@/lib/supabase/server";
import { cityMatches, formatPounds, splitList, weekdayName } from "./catalog";

export type AssistanceRequest = {
  id: string;
  userId: string;
  email: string;
  city: string;
  task: string;
  date: string;
  notes: string;
  createdAt: string;
};

export type AssistantCard = {
  id: string;
  name: string;
  photoUrl: string;
  verified: boolean;
  rating: number;
  reviewCount: number;
  years: number;
  hourlyPence: number;
  availability: string;
  cities: string[];
};

export type AssistantBooking = {
  id: string;
  reference: string;
  userId: string;
  email: string;
  fullName: string;
  phone: string;
  city: string;
  address: string;
  preferredDate: string;
  taskDescription: string;
  source: string;
  status: string;
  paymentStatus: string;
  amountPence: number;
  assistantId: string | null;
  assistantName: string;
  assistantPhoto: string;
  assistantYears: number;
  appointmentTime: string;
  userNote: string;
  internalNotes: string;
  receiptNumber: string;
  paidAt: string | null;
  createdAt: string;
  updatedAt: string;
  assistantPhone: string;
  assistantEmail: string;
};

type PartnerPayload = {
  profilePhoto?: string;
  personal?: { firstName?: string; lastName?: string; email?: string; phone?: string; city?: string };
  professional?: { years?: string; cities?: string; areas?: string; days?: string[]; hourlyRate?: string; bio?: string };
};

async function db() {
  return createServiceClient() ?? (await createSupabaseServer());
}

function reference() {
  const day = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  return `PA-${day}-${randomBytes(3).toString("hex").toUpperCase()}`;
}

async function notifyPerson(userId: string, email: string, subject: string, body: string, href: string) {
  const supabase = await db();
  if (supabase && userId) await saveAccountNotice(supabase, { accountId: userId, title: subject, body, category: "System Update", href });
  if (email) await sendPartnerMail(email, subject, body);
}

function mapBooking(row: Record<string, unknown>, profile: { phone: string; email: string } | null, viewer: "member" | "assistant" | "admin"): AssistantBooking {
  const paid = String(row.payment_status ?? "") === "paid";
  const booking: AssistantBooking = {
    id: String(row.id),
    reference: String(row.reference ?? ""),
    userId: String(row.user_id ?? ""),
    email: String(row.email ?? ""),
    fullName: String(row.full_name ?? ""),
    phone: String(row.phone ?? ""),
    city: String(row.city ?? ""),
    address: String(row.address ?? ""),
    preferredDate: String(row.preferred_date ?? ""),
    taskDescription: String(row.task_description ?? ""),
    source: String(row.source ?? ""),
    status: String(row.status ?? ""),
    paymentStatus: String(row.payment_status ?? ""),
    amountPence: Number(row.amount_pence ?? 0),
    assistantId: row.assistant_id ? String(row.assistant_id) : null,
    assistantName: String(row.assistant_name ?? ""),
    assistantPhoto: String(row.assistant_photo ?? ""),
    assistantYears: Number(row.assistant_years ?? 0),
    appointmentTime: String(row.appointment_time ?? ""),
    userNote: String(row.user_note ?? ""),
    internalNotes: viewer === "admin" ? String(row.internal_notes ?? "") : "",
    receiptNumber: String(row.receipt_number ?? ""),
    paidAt: row.paid_at ? String(row.paid_at) : null,
    createdAt: String(row.created_at ?? ""),
    updatedAt: String(row.updated_at ?? ""),
    assistantPhone: paid ? String(row.assistant_phone || profile?.phone || "") : "",
    assistantEmail: paid ? String(row.assistant_email || profile?.email || "") : "",
  };
  if (viewer === "assistant" && !paid) {
    booking.phone = "";
    booking.email = "";
    booking.address = "";
    booking.fullName = "Customer";
    booking.taskDescription = "";
  }
  return booking;
}

async function profileContact(assistantId: string | null) {
  if (!assistantId) return null;
  const supabase = await db();
  if (!supabase) return null;
  const { data } = await supabase.from("assistant_profiles").select("phone, email").eq("partner_id", assistantId).maybeSingle();
  if (!data) return null;
  return { phone: String(data.phone ?? ""), email: String(data.email ?? "") };
}

async function decorate(row: Record<string, unknown>, viewer: "member" | "assistant" | "admin") {
  return mapBooking(row, await profileContact(row.assistant_id ? String(row.assistant_id) : null), viewer);
}

export async function syncAssistantProfiles() {
  const supabase = await db();
  if (!supabase) return;
  const { data } = await supabase.from("partner_applications").select("user_id, category, status, payload").eq("status", "approved");
  const rows = (data ?? []).filter((item) => String(item.category) === "personal_assistant");
  for (const row of rows) {
    const payload = (row.payload ?? {}) as PartnerPayload;
    const personal = payload.personal ?? {};
    const professional = payload.professional ?? {};
    const name = [personal.firstName, personal.lastName].filter(Boolean).join(" ") || "Personal Assistant";
    const hourly = Math.round(Number(String(professional.hourlyRate ?? "").replace(/[^\d.]/g, "")) * 100);
    const existing = await supabase.from("assistant_profiles").select("hourly_pence, rating_sum, rating_count").eq("partner_id", row.user_id).maybeSingle();
    await supabase.from("assistant_profiles").upsert({
      partner_id: row.user_id,
      display_name: name,
      photo_url: payload.profilePhoto || "",
      bio: professional.bio || "",
      years_experience: Number.parseInt(String(professional.years || "0"), 10) || 0,
      cities: splitList([professional.cities, personal.city].filter(Boolean).join(", ")),
      areas: splitList(professional.areas || ""),
      hourly_pence: existing.data?.hourly_pence || (Number.isFinite(hourly) ? hourly : 0),
      phone: personal.phone || "",
      email: personal.email || "",
      verified: true,
      active: true,
      rating_sum: existing.data?.rating_sum ?? 0,
      rating_count: existing.data?.rating_count ?? 0,
      updated_at: new Date().toISOString(),
    });
  }
}

export async function searchAssistants(city: string, date: string) {
  await syncAssistantProfiles();
  const supabase = await db();
  if (!supabase) return [] as AssistantCard[];
  const { data } = await supabase.from("assistant_profiles").select("partner_id, display_name, photo_url, years_experience, cities, areas, hourly_pence, verified, rating_sum, rating_count").eq("active", true);
  const day = weekdayName(date);
  const cards: AssistantCard[] = [];
  for (const row of data ?? []) {
    const places = [...((row.cities as string[]) ?? []), ...((row.areas as string[]) ?? [])];
    if (!cityMatches(city, places)) continue;
    const application = await supabase.from("partner_applications").select("payload").eq("user_id", row.partner_id).maybeSingle();
    const days = ((application.data?.payload as PartnerPayload | null)?.professional?.days ?? []).map((item) => item.toLowerCase());
    const available = !day || days.length === 0 || days.includes(day.toLowerCase());
    const count = Number(row.rating_count ?? 0);
    cards.push({
      id: String(row.partner_id),
      name: String(row.display_name || "Personal Assistant"),
      photoUrl: String(row.photo_url ?? ""),
      verified: row.verified === true,
      rating: count ? Number(row.rating_sum ?? 0) / count : 0,
      reviewCount: count,
      years: Number(row.years_experience ?? 0),
      hourlyPence: Number(row.hourly_pence ?? 0),
      availability: available ? (date || "Available") : "Ask for another day",
      cities: places,
    });
  }
  cards.sort((a, b) => Number(b.verified) - Number(a.verified) || b.rating - a.rating);
  return cards;
}

export async function loadAssistantCard(id: string) {
  await syncAssistantProfiles();
  const supabase = await db();
  if (!supabase) return null;
  const { data } = await supabase.from("assistant_profiles").select("partner_id, display_name, photo_url, years_experience, cities, areas, hourly_pence, verified, rating_sum, rating_count").eq("partner_id", id).eq("active", true).maybeSingle();
  if (!data) return null;
  const count = Number(data.rating_count ?? 0);
  return {
    id: String(data.partner_id),
    name: String(data.display_name || "Personal Assistant"),
    photoUrl: String(data.photo_url ?? ""),
    verified: data.verified === true,
    rating: count ? Number(data.rating_sum ?? 0) / count : 0,
    reviewCount: count,
    years: Number(data.years_experience ?? 0),
    hourlyPence: Number(data.hourly_pence ?? 0),
    availability: "Available",
    cities: [...((data.cities as string[]) ?? []), ...((data.areas as string[]) ?? [])],
  } satisfies AssistantCard;
}

export async function listAssignableAssistants() {
  await syncAssistantProfiles();
  const supabase = await db();
  if (!supabase) return [];
  const { data } = await supabase.from("assistant_profiles").select("partner_id, display_name, hourly_pence, cities, years_experience").eq("active", true).order("display_name");
  return (data ?? []).map((row) => ({
    id: String(row.partner_id),
    name: String(row.display_name || "Personal Assistant"),
    hourlyPence: Number(row.hourly_pence ?? 0),
    years: Number(row.years_experience ?? 0),
    cities: (row.cities as string[]) ?? [],
  }));
}

type BookingInput = {
  userId: string;
  email: string;
  fullName: string;
  phone: string;
  city: string;
  address: string;
  preferredDate: string;
  taskDescription: string;
  assistantId?: string;
};

export async function createAssistantBooking(input: BookingInput, source: "search" | "request") {
  const supabase = await db();
  if (!supabase) return { ok: false as const, message: "The request could not be saved." };
  const assistant = input.assistantId ? await loadAssistantCard(input.assistantId) : null;
  if (source === "search" && !assistant) return { ok: false as const, message: "That Personal Assistant could not be found." };
  const id = randomUUID();
  const ref = reference();
  const priced = source === "search" && (assistant?.hourlyPence ?? 0) >= 100;
  const { error } = await supabase.from("assistant_bookings").insert({
    id,
    reference: ref,
    user_id: input.userId,
    email: input.email.toLowerCase(),
    full_name: input.fullName.slice(0, 160),
    phone: input.phone.slice(0, 40),
    city: input.city.slice(0, 80),
    address: input.address.slice(0, 240),
    preferred_date: input.preferredDate,
    task_description: input.taskDescription.slice(0, 4000),
    source,
    status: priced ? "awaiting_payment" : "searching",
    payment_status: priced ? "payment_pending" : "",
    amount_pence: priced ? assistant!.hourlyPence : 0,
    assistant_id: assistant?.id ?? null,
    assistant_name: assistant?.name ?? "",
    assistant_photo: assistant?.photoUrl ?? "",
    assistant_years: assistant?.years ?? 0,
  });
  if (error) return { ok: false as const, message: error.message };
  if (source === "request") {
    await notifyAdmins({ kind: "assistance", title: `Personal Assistant request ${ref}`, body: `${input.fullName} · ${input.city}`, href: "/admin/assistance", requestId: id });
    await notifyPerson(input.userId, input.email, "Personal Assistant request received", "Your request has been received successfully. Our team is now searching for a suitable Personal Assistant in your area. You'll receive a notification once we've found one.", `/assistance/bookings/${id}`);
  } else if (priced) {
    await notifyPerson(input.userId, input.email, "Personal Assistant quotation", quotationBody(assistant!.name, assistant!.years, input.preferredDate, "", input.taskDescription, assistant!.hourlyPence), `/assistance/bookings/${id}`);
  } else {
    await notifyAdmins({ kind: "assistance", title: `Personal Assistant booking ${ref}`, body: `${input.fullName} booked ${assistant?.name || "an assistant"} in ${input.city}. Set the price.`, href: "/admin/assistance", requestId: id });
    await notifyPerson(input.userId, input.email, "Personal Assistant booking saved", `Your booking ${ref} is saved. SettlingIN will confirm the price before you pay.`, `/assistance/bookings/${id}`);
  }
  return { ok: true as const, id, reference: ref, priced };
}

function quotationBody(name: string, years: number, date: string, time: string, task: string, amountPence: number) {
  return `Personal Assistant: ${name}. Experience: ${years} years. Date and time: ${[date, time].filter(Boolean).join(" ")}. Service: ${task}. Total amount to pay: ${formatPounds(amountPence)}. Pay now to confirm the booking. Contact details are shared after payment is verified.`;
}

export async function listOwnAssistantBookings(userId: string) {
  const supabase = await createSupabaseServer();
  if (!supabase) return [] as AssistantBooking[];
  const { data } = await supabase.from("assistant_bookings").select("*").eq("user_id", userId).order("created_at", { ascending: false });
  return Promise.all((data ?? []).map((row) => decorate(row as Record<string, unknown>, "member")));
}

export async function loadAssistantBooking(id: string, viewer: "member" | "assistant" | "admin" = "member") {
  const supabase = await db();
  if (!supabase) return null;
  const { data } = await supabase.from("assistant_bookings").select("*").eq("id", id).maybeSingle();
  if (!data) return null;
  return decorate(data as Record<string, unknown>, viewer);
}

export async function listAdminAssistantBookings() {
  const supabase = await db();
  if (!supabase) return [] as AssistantBooking[];
  const { data } = await supabase.from("assistant_bookings").select("*").order("created_at", { ascending: false });
  return Promise.all((data ?? []).map((row) => decorate(row as Record<string, unknown>, "admin")));
}

export async function listAssistantJobs(assistantId: string) {
  const supabase = await db();
  if (!supabase) return [] as AssistantBooking[];
  const { data } = await supabase.from("assistant_bookings").select("*").eq("assistant_id", assistantId).eq("payment_status", "paid").order("created_at", { ascending: false });
  return Promise.all((data ?? []).map((row) => decorate(row as Record<string, unknown>, "assistant")));
}

export async function quoteAssistantBooking(id: string, input: { assistantId: string; amountPence: number; date: string; time: string; note: string; internalNotes: string }) {
  const current = await loadAssistantBooking(id, "admin");
  if (!current) return { ok: false as const, message: "That request could not be found." };
  if (current.paymentStatus === "paid") return { ok: false as const, message: "This booking is already paid." };
  if (input.amountPence < 100) return { ok: false as const, message: "Enter a total price of at least £1.00." };
  const assistant = input.assistantId ? await loadAssistantCard(input.assistantId) : null;
  if (!assistant) return { ok: false as const, message: "Assign a Personal Assistant before sending the quotation." };
  const supabase = await db();
  if (!supabase) return { ok: false as const, message: "The quotation could not be saved." };
  const { error } = await supabase.from("assistant_bookings").update({
    assistant_id: assistant.id,
    assistant_name: assistant.name,
    assistant_photo: assistant.photoUrl,
    assistant_years: assistant.years,
    amount_pence: input.amountPence,
    preferred_date: input.date || current.preferredDate,
    appointment_time: input.time,
    user_note: input.note.slice(0, 2000),
    internal_notes: input.internalNotes.slice(0, 4000),
    status: "awaiting_payment",
    payment_status: "payment_pending",
    updated_at: new Date().toISOString(),
  }).eq("id", id);
  if (error) return { ok: false as const, message: error.message };
  await notifyPerson(
    current.userId,
    current.email,
    "Personal Assistant quotation",
    quotationBody(assistant.name, assistant.years, input.date || current.preferredDate, input.time, current.taskDescription, input.amountPence),
    `/assistance/bookings/${id}`,
  );
  return { ok: true as const };
}

export async function markAssistantPaid(bookingId: string, transactionId: string) {
  const supabase = await db();
  if (!supabase) return { ok: false as const, message: "The booking could not be confirmed." };
  const current = await loadAssistantBooking(bookingId, "admin");
  if (!current) return { ok: false as const, message: "That booking could not be found." };
  if (current.paymentStatus === "paid") return { ok: true as const };
  if (current.amountPence < 100) return { ok: false as const, message: "This booking does not have a price yet." };
  const receipt = `PAR-${current.reference}`;
  const contact = current.assistantId ? await profileContact(current.assistantId) : null;
  const { error } = await supabase.from("assistant_bookings").update({
    payment_status: "paid",
    status: "booking_confirmed",
    receipt_number: receipt,
    assistant_phone: contact?.phone || "",
    assistant_email: contact?.email || "",
    paid_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  }).eq("id", bookingId).neq("payment_status", "paid");
  if (error) return { ok: false as const, message: error.message };
  await notifyPerson(current.userId, current.email, "Booking confirmed", `Your Personal Assistant booking ${current.reference} is confirmed. Receipt ${receipt}. Contact details are now in your booking.`, `/assistance/bookings/${bookingId}`);
  await notifyAdmins({ kind: "assistance", title: `Personal Assistant payment ${current.reference}`, body: `${current.fullName} paid ${formatPounds(current.amountPence)}.`, href: "/admin/assistance", requestId: bookingId });
  if (current.assistantId) {
    await notifyPerson(
      current.assistantId,
      contact?.email || "",
      "New Personal Assistant booking",
      `Booking ${current.reference} is paid. ${current.fullName} · ${current.phone} · ${current.address} · ${current.city} · ${current.preferredDate} ${current.appointmentTime}. ${current.taskDescription}`,
      "/assistance/jobs",
    );
  }
  void transactionId;
  return { ok: true as const };
}

function toLegacy(booking: AssistantBooking): AssistanceRequest {
  return {
    id: booking.id,
    userId: booking.userId,
    email: booking.email,
    city: booking.city,
    task: booking.taskDescription,
    date: booking.preferredDate,
    notes: booking.userNote,
    createdAt: booking.createdAt,
  };
}

export async function listAssistanceRequests(userId: string) {
  return (await listOwnAssistantBookings(userId)).map(toLegacy);
}

export async function listAllAssistanceRequests() {
  return (await listAdminAssistantBookings()).map(toLegacy);
}

export async function removeAssistanceForAccount(userId: string, email: string) {
  const supabase = await db();
  if (!supabase) return;
  await supabase.from("assistant_bookings").delete().eq("user_id", userId);
  if (email) await supabase.from("assistant_bookings").delete().eq("email", email.trim().toLowerCase());
}

export async function saveAssistanceRequest(request: AssistanceRequest) {
  const saved = await createAssistantBooking({
    userId: request.userId,
    email: request.email,
    fullName: request.email,
    phone: "",
    city: request.city,
    address: request.city,
    preferredDate: request.date,
    taskDescription: [request.task, request.notes].filter(Boolean).join(". "),
  }, "request");
  if (!saved.ok) throw new Error(saved.message);
  return { ...request, id: saved.id };
}
