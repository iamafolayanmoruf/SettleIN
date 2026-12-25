import { randomBytes } from "node:crypto";
import { notifyAdmins } from "@/lib/admin/notify";
import { sendPartnerMail } from "@/lib/partner/mail";
import { createServiceClient, createSupabaseServer } from "@/lib/supabase/server";
import {
  cleaningStatusLabel,
  coversLocation,
  durationLabel,
  formatPounds,
  normalisePostcode,
  splitList,
  weekdayName,
  type CleaningStatus,
} from "./catalog";

export type CleaningCard = {
  id: string;
  name: string;
  businessName: string;
  photoUrl: string;
  verified: boolean;
  rating: number;
  reviewCount: number;
  years: number;
  services: string[];
  areas: string[];
  hourlyPence: number;
  earliest: string;
  distance: number;
  available: boolean;
};

export type CleaningBooking = {
  id: string;
  reference: string;
  userId: string;
  email: string;
  fullName: string;
  phone: string;
  houseNumber: string;
  street: string;
  flatNumber: string;
  area: string;
  city: string;
  county: string;
  postcode: string;
  propertyType: string;
  bedrooms: string;
  bathrooms: string;
  cleaningType: string;
  preferredDate: string;
  preferredTime: string;
  durationHours: number;
  instructions: string;
  source: string;
  status: string;
  paymentStatus: string;
  amountPence: number;
  cleanerId: string | null;
  cleanerName: string;
  companyName: string;
  quoteNote: string;
  arrivalTime: string;
  receiptNumber: string;
  internalNotes: string;
  completionNotes: string;
  cancelReason: string;
  paidAt: string | null;
  createdAt: string;
  updatedAt: string;
  address: string;
  cleanerPhone: string;
  cleanerEmail: string;
  cleanerPhoto: string;
  cleanerRating: number;
  review: { rating: number; body: string; issue: string } | null;
};

type PartnerPayload = {
  profilePhoto?: string;
  personal?: { firstName?: string; lastName?: string; phone?: string; email?: string; city?: string; postcode?: string };
  professional?: { years?: string; areas?: string; cities?: string; postcodes?: string; bio?: string; days?: string[]; companyName?: string; hourlyRate?: string };
};

async function db() {
  return createServiceClient() ?? (await createSupabaseServer());
}

function reference() {
  const day = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  return `CLN-${day}-${randomBytes(3).toString("hex").toUpperCase()}`;
}

function addressOf(row: Record<string, unknown>) {
  return [row.house_number, row.street, row.flat_number, row.area, row.city, row.county, row.postcode].filter(Boolean).join(", ");
}

function mapBooking(row: Record<string, unknown>, extra?: Partial<CleaningBooking>): CleaningBooking {
  return {
    id: String(row.id),
    reference: String(row.reference ?? ""),
    userId: String(row.user_id ?? ""),
    email: String(row.email ?? ""),
    fullName: String(row.full_name ?? ""),
    phone: String(row.phone ?? ""),
    houseNumber: String(row.house_number ?? ""),
    street: String(row.street ?? ""),
    flatNumber: String(row.flat_number ?? ""),
    area: String(row.area ?? ""),
    city: String(row.city ?? ""),
    county: String(row.county ?? ""),
    postcode: String(row.postcode ?? ""),
    propertyType: String(row.property_type ?? ""),
    bedrooms: String(row.bedrooms ?? ""),
    bathrooms: String(row.bathrooms ?? ""),
    cleaningType: String(row.cleaning_type ?? ""),
    preferredDate: String(row.preferred_date ?? ""),
    preferredTime: String(row.preferred_time ?? ""),
    durationHours: Number(row.duration_hours ?? 1),
    instructions: String(row.instructions ?? ""),
    source: String(row.source ?? ""),
    status: String(row.status ?? ""),
    paymentStatus: String(row.payment_status ?? ""),
    amountPence: Number(row.amount_pence ?? 0),
    cleanerId: row.cleaner_id ? String(row.cleaner_id) : null,
    cleanerName: String(row.cleaner_name ?? ""),
    companyName: String(row.company_name ?? ""),
    quoteNote: String(row.quote_note ?? ""),
    arrivalTime: String(row.arrival_time ?? ""),
    receiptNumber: String(row.receipt_number ?? ""),
    internalNotes: String(row.internal_notes ?? ""),
    completionNotes: String(row.completion_notes ?? ""),
    cancelReason: String(row.cancel_reason ?? ""),
    paidAt: row.paid_at ? String(row.paid_at) : null,
    createdAt: String(row.created_at ?? ""),
    updatedAt: String(row.updated_at ?? ""),
    address: addressOf(row),
    cleanerPhone: "",
    cleanerEmail: "",
    cleanerPhoto: "",
    cleanerRating: 0,
    review: null,
    ...extra,
  };
}

export function publicBooking(booking: CleaningBooking, viewer: "member" | "cleaner" | "admin") {
  const paid = booking.paymentStatus === "paid";
  if (viewer === "admin") return booking;
  if (viewer === "member") {
    return {
      ...booking,
      internalNotes: "",
      phone: booking.phone,
      cleanerPhone: paid ? booking.cleanerPhone : "",
      cleanerEmail: paid ? booking.cleanerEmail : "",
    };
  }
  return {
    ...booking,
    internalNotes: "",
    email: paid ? booking.email : "",
    phone: paid ? booking.phone : "",
    fullName: paid ? booking.fullName : "Customer",
    address: paid ? booking.address : `${booking.city} ${booking.postcode}`.trim(),
    houseNumber: paid ? booking.houseNumber : "",
    street: paid ? booking.street : "",
    flatNumber: paid ? booking.flatNumber : "",
    instructions: paid ? booking.instructions : "",
  };
}

async function notifyPerson(userId: string, email: string, subject: string, body: string, href: string) {
  const supabase = await db();
  if (supabase && userId) await supabase.from("account_notices").insert({ account_id: userId, channel: "in_app", subject, body, href });
  if (email) await sendPartnerMail(email, subject, body);
}

async function syncCleanerProfiles() {
  const supabase = await db();
  if (!supabase) return;
  const { data } = await supabase.from("partner_applications").select("user_id, category, status, payload").eq("status", "approved");
  const rows = (data ?? []).filter((item) => String(item.category) === "cleaning");
  for (const row of rows) {
    const payload = (row.payload ?? {}) as PartnerPayload;
    const personal = payload.personal ?? {};
    const professional = payload.professional ?? {};
    const name = [personal.firstName, personal.lastName].filter(Boolean).join(" ") || "Cleaner";
    const hourly = Math.round(Number(String(professional.hourlyRate ?? "").replace(/[^\d.]/g, "")) * 100);
    const existing = await supabase.from("cleaning_profiles").select("hourly_pence, rating_sum, rating_count").eq("partner_id", row.user_id).maybeSingle();
    await supabase.from("cleaning_profiles").upsert({
      partner_id: row.user_id,
      display_name: name,
      business_name: professional.companyName || "",
      photo_url: payload.profilePhoto || "",
      bio: professional.bio || "",
      years_experience: Number.parseInt(String(professional.years || "0"), 10) || 0,
      services: splitList(professional.bio || "").length ? [] : [],
      areas: splitList(professional.areas || ""),
      cities: splitList(professional.cities || personal.city || ""),
      postcodes: splitList(professional.postcodes || personal.postcode || ""),
      hourly_pence: existing.data?.hourly_pence || (Number.isFinite(hourly) ? hourly : 0),
      verified: true,
      active: true,
      rating_sum: existing.data?.rating_sum ?? 0,
      rating_count: existing.data?.rating_count ?? 0,
      updated_at: new Date().toISOString(),
    });
  }
}

export async function searchCleaners(input: { city: string; area: string; postcode: string; date: string; sort: string }) {
  await syncCleanerProfiles();
  const supabase = await db();
  if (!supabase) return [] as CleaningCard[];
  const { data } = await supabase.from("cleaning_profiles").select("*").eq("active", true);
  const day = weekdayName(input.date);
  const cards: CleaningCard[] = [];
  for (const row of data ?? []) {
    const distance = coversLocation(input, {
      cities: (row.cities as string[]) ?? [],
      areas: (row.areas as string[]) ?? [],
      postcodes: (row.postcodes as string[]) ?? [],
    });
    if (distance === null) continue;
    const application = await supabase.from("partner_applications").select("payload").eq("user_id", row.partner_id).maybeSingle();
    const days = ((application.data?.payload as PartnerPayload | null)?.professional?.days ?? []).map((item) => item.toLowerCase());
    const available = !day || days.length === 0 || days.includes(day.toLowerCase());
    const count = Number(row.rating_count ?? 0);
    cards.push({
      id: String(row.partner_id),
      name: String(row.display_name || row.business_name || "Cleaner"),
      businessName: String(row.business_name ?? ""),
      photoUrl: String(row.photo_url ?? ""),
      verified: row.verified === true,
      rating: count ? Number(row.rating_sum ?? 0) / count : 0,
      reviewCount: count,
      years: Number(row.years_experience ?? 0),
      services: ((row.services as string[]) ?? []).length ? (row.services as string[]) : ["Home cleaning"],
      areas: [...((row.areas as string[]) ?? []), ...((row.cities as string[]) ?? [])],
      hourlyPence: Number(row.hourly_pence ?? 0),
      earliest: available ? (input.date || "Available") : "Ask for another day",
      distance,
      available,
    });
  }
  const sort = input.sort || "distance";
  cards.sort((a, b) => {
    if (sort === "rating") return b.rating - a.rating || b.reviewCount - a.reviewCount;
    if (sort === "price") return (a.hourlyPence || 999999) - (b.hourlyPence || 999999);
    if (sort === "verified") return Number(b.verified) - Number(a.verified) || a.distance - b.distance;
    if (sort === "availability") return Number(b.available) - Number(a.available) || a.distance - b.distance;
    return a.distance - b.distance || Number(b.verified) - Number(a.verified);
  });
  return cards;
}

export async function loadCleanerCard(id: string) {
  await syncCleanerProfiles();
  const supabase = await db();
  if (!supabase) return null;
  const { data } = await supabase.from("cleaning_profiles").select("*").eq("partner_id", id).maybeSingle();
  if (!data) return null;
  const count = Number(data.rating_count ?? 0);
  return {
    id: String(data.partner_id),
    name: String(data.display_name || "Cleaner"),
    businessName: String(data.business_name ?? ""),
    photoUrl: String(data.photo_url ?? ""),
    verified: data.verified === true,
    rating: count ? Number(data.rating_sum ?? 0) / count : 0,
    reviewCount: count,
    years: Number(data.years_experience ?? 0),
    services: (data.services as string[]) ?? [],
    areas: [...((data.areas as string[]) ?? []), ...((data.cities as string[]) ?? [])],
    hourlyPence: Number(data.hourly_pence ?? 0),
    bio: String(data.bio ?? ""),
    cities: (data.cities as string[]) ?? [],
    postcodes: (data.postcodes as string[]) ?? [],
  };
}

type BookingInput = {
  userId: string;
  email: string;
  fullName: string;
  phone: string;
  houseNumber: string;
  street: string;
  flatNumber: string;
  area: string;
  city: string;
  county: string;
  postcode: string;
  propertyType: string;
  bedrooms: string;
  bathrooms: string;
  cleaningType: string;
  preferredDate: string;
  preferredTime: string;
  durationHours: number;
  instructions: string;
  source: "search" | "request";
  cleanerId?: string;
};

export async function createCleaningBooking(input: BookingInput) {
  const supabase = await db();
  if (!supabase) return { ok: false as const, message: "Cleaning bookings are not available right now." };
  let cleanerName = "";
  let companyName = "";
  let amount = 0;
  let status: CleaningStatus = input.source === "request" ? "searching" : "awaiting_payment";
  if (input.cleanerId) {
    const cleaner = await loadCleanerCard(input.cleanerId);
    if (!cleaner) return { ok: false as const, message: "That cleaner could not be found." };
    cleanerName = cleaner.name;
    companyName = cleaner.businessName;
    if (cleaner.hourlyPence > 0) {
      amount = cleaner.hourlyPence * input.durationHours;
      status = "awaiting_payment";
    } else {
      status = "cleaner_found";
    }
  }
  const id = crypto.randomUUID();
  const row = {
    id,
    reference: reference(),
    user_id: input.userId,
    email: input.email,
    full_name: input.fullName,
    phone: input.phone,
    house_number: input.houseNumber,
    street: input.street,
    flat_number: input.flatNumber,
    area: input.area,
    city: input.city,
    county: input.county,
    postcode: normalisePostcode(input.postcode),
    property_type: input.propertyType,
    bedrooms: input.bedrooms,
    bathrooms: input.bathrooms,
    cleaning_type: input.cleaningType,
    preferred_date: input.preferredDate,
    preferred_time: input.preferredTime,
    duration_hours: input.durationHours,
    instructions: input.instructions,
    source: input.source,
    status: input.source === "request" ? "searching" : status,
    payment_status: status === "awaiting_payment" ? "payment_pending" : "",
    amount_pence: amount,
    cleaner_id: input.cleanerId || null,
    cleaner_name: cleanerName,
    company_name: companyName,
  };
  const saved = await supabase.from("cleaning_bookings").insert(row);
  if (saved.error) return { ok: false as const, message: saved.error.message };
  if (input.source === "request") {
    await notifyPerson(input.userId, input.email, "Cleaner Request received", "Thank you! Your Cleaner Request has been received. Our team is now looking for a trusted cleaner in your area. We'll notify you once we've found a suitable cleaner.", `/cleaning/bookings/${id}`);
    await notifyAdmins({ kind: "cleaning", title: `Cleaner Request ${row.reference}`, body: `${input.fullName} · ${input.city} ${input.postcode}`, href: "/admin/cleaning", requestId: id });
  } else if (status === "awaiting_payment") {
    await notifyPerson(input.userId, input.email, "Cleaning booking saved", `Your booking ${row.reference} is saved. Pay ${formatPounds(amount)} to confirm ${cleanerName}.`, `/cleaning/pay/${id}`);
  } else {
    await notifyAdmins({ kind: "cleaning", title: `Cleaning price needed ${row.reference}`, body: `${cleanerName} · ${input.city}`, href: "/admin/cleaning", requestId: id });
    await notifyPerson(input.userId, input.email, "Cleaner selected", "Your cleaner is saved. SettlingIN will confirm the price before payment.", `/cleaning/bookings/${id}`);
  }
  const booking = await loadCleaningBooking(id, true);
  return booking ? { ok: true as const, booking } : { ok: false as const, message: "The booking could not be loaded." };
}

async function decorate(row: Record<string, unknown>) {
  const supabase = await db();
  const booking = mapBooking(row);
  if (!supabase) return booking;
  if (booking.cleanerId) {
    const profile = await supabase.from("cleaning_profiles").select("photo_url, rating_sum, rating_count, business_name, display_name").eq("partner_id", booking.cleanerId).maybeSingle();
    const application = await supabase.from("partner_applications").select("payload").eq("user_id", booking.cleanerId).maybeSingle();
    const personal = ((application.data?.payload ?? {}) as PartnerPayload).personal ?? {};
    const count = Number(profile.data?.rating_count ?? 0);
    booking.cleanerPhone = String(personal.phone ?? "");
    booking.cleanerEmail = String(personal.email ?? "");
    booking.cleanerPhoto = String(profile.data?.photo_url ?? "");
    booking.cleanerRating = count ? Number(profile.data?.rating_sum ?? 0) / count : 0;
    if (!booking.cleanerName) booking.cleanerName = String(profile.data?.display_name ?? "");
    if (!booking.companyName) booking.companyName = String(profile.data?.business_name ?? "");
  }
  const review = await supabase.from("cleaning_reviews").select("rating, body, issue").eq("booking_id", booking.id).maybeSingle();
  if (review.data) booking.review = { rating: Number(review.data.rating), body: String(review.data.body ?? ""), issue: String(review.data.issue ?? "") };
  return booking;
}

export async function loadCleaningBooking(id: string, admin = false) {
  const supabase = admin ? await db() : await createSupabaseServer();
  if (!supabase) return null;
  const { data } = await supabase.from("cleaning_bookings").select("*").eq("id", id).maybeSingle();
  if (!data) return null;
  return decorate(data as Record<string, unknown>);
}

export async function listOwnCleaningBookings(userId: string) {
  const supabase = await createSupabaseServer();
  if (!supabase) return [] as CleaningBooking[];
  const { data } = await supabase.from("cleaning_bookings").select("*").eq("user_id", userId).order("created_at", { ascending: false });
  return Promise.all((data ?? []).map((row) => decorate(row as Record<string, unknown>)));
}

export async function listAdminCleaningBookings() {
  const supabase = await db();
  if (!supabase) return [] as CleaningBooking[];
  const { data } = await supabase.from("cleaning_bookings").select("*").order("created_at", { ascending: false });
  return Promise.all((data ?? []).map((row) => decorate(row as Record<string, unknown>)));
}

export async function listCleanerJobs(cleanerId: string) {
  const supabase = await db();
  if (!supabase) return [] as CleaningBooking[];
  const { data } = await supabase.from("cleaning_bookings").select("*").eq("cleaner_id", cleanerId).eq("payment_status", "paid").order("created_at", { ascending: false });
  return Promise.all((data ?? []).map((row) => decorate(row as Record<string, unknown>)));
}

export async function listAssignableCleaners() {
  await syncCleanerProfiles();
  const supabase = await db();
  if (!supabase) return [];
  const { data } = await supabase.from("cleaning_profiles").select("partner_id, display_name, business_name, hourly_pence, cities, rating_sum, rating_count").eq("active", true).order("display_name");
  return (data ?? []).map((row) => ({
    id: String(row.partner_id),
    name: String(row.display_name || "Cleaner"),
    businessName: String(row.business_name ?? ""),
    hourlyPence: Number(row.hourly_pence ?? 0),
    cities: (row.cities as string[]) ?? [],
    rating: Number(row.rating_count) ? Number(row.rating_sum) / Number(row.rating_count) : 0,
  }));
}

async function setStatus(id: string, status: CleaningStatus, extra: Record<string, unknown> = {}) {
  const supabase = await db();
  if (!supabase) return { ok: false as const, message: "The booking could not be updated." };
  const current = await loadCleaningBooking(id, true);
  if (!current) return { ok: false as const, message: "That booking could not be found." };
  const updated = await supabase.from("cleaning_bookings").update({ status, updated_at: new Date().toISOString(), ...extra }).eq("id", id);
  if (updated.error) return { ok: false as const, message: updated.error.message };
  const label = cleaningStatusLabel(status);
  await notifyPerson(current.userId, current.email, `Cleaning booking ${label}`, `Your cleaning booking ${current.reference} is now ${label}.`, `/cleaning/bookings/${id}`);
  if (current.cleanerId && current.paymentStatus === "paid") {
    const cleaner = await supabase.from("partner_applications").select("payload").eq("user_id", current.cleanerId).maybeSingle();
    const email = String(((cleaner.data?.payload ?? {}) as PartnerPayload).personal?.email ?? "");
    await notifyPerson(current.cleanerId, email, `Cleaning job ${label}`, `Booking ${current.reference} is now ${label}.`, "/dashboard/requests");
  }
  return { ok: true as const };
}

export async function assignCleaner(id: string, input: { cleanerId: string; cleanerName: string; companyName: string; amountPence: number; durationHours: number; date: string; time: string; note: string; arrivalTime: string }) {
  const supabase = await db();
  if (!supabase) return { ok: false as const, message: "The booking could not be updated." };
  const current = await loadCleaningBooking(id, true);
  if (!current) return { ok: false as const, message: "That booking could not be found." };
  if (current.paymentStatus === "paid") return { ok: false as const, message: "This booking is already paid." };
  if (input.amountPence < 100) return { ok: false as const, message: "Enter a total price of at least £1.00." };
  const cleaner = input.cleanerId ? await loadCleanerCard(input.cleanerId) : null;
  const updated = await supabase.from("cleaning_bookings").update({
    cleaner_id: input.cleanerId || null,
    cleaner_name: input.cleanerName || cleaner?.name || "",
    company_name: input.companyName || cleaner?.businessName || "",
    amount_pence: input.amountPence,
    duration_hours: input.durationHours || current.durationHours,
    preferred_date: input.date || current.preferredDate,
    preferred_time: input.time || current.preferredTime,
    quote_note: input.note,
    arrival_time: input.arrivalTime,
    status: "awaiting_payment",
    payment_status: "payment_pending",
    updated_at: new Date().toISOString(),
  }).eq("id", id);
  if (updated.error) return { ok: false as const, message: updated.error.message };
  await supabase.from("cleaning_bookings").update({ status: "cleaner_found" }).eq("id", id);
  await supabase.from("cleaning_bookings").update({ status: "awaiting_payment", updated_at: new Date().toISOString() }).eq("id", id);
  const quote = `Good news! We've found a cleaner for your request. Please review the quotation below and complete payment to confirm your booking. ${input.cleanerName || cleaner?.name || "Cleaner"} · ${current.cleaningType} · ${input.date || current.preferredDate} · ${input.time || current.preferredTime} · ${durationLabel(input.durationHours || current.durationHours)} · ${formatPounds(input.amountPence)}.`;
  await notifyPerson(current.userId, current.email, "Cleaner found", quote, `/cleaning/pay/${id}`);
  return { ok: true as const };
}

export async function saveCleaningAdmin(id: string, input: { internalNotes?: string; status?: CleaningStatus }) {
  const supabase = await db();
  if (!supabase) return { ok: false as const, message: "The booking could not be updated." };
  if (input.internalNotes !== undefined) {
    const saved = await supabase.from("cleaning_bookings").update({ internal_notes: input.internalNotes, updated_at: new Date().toISOString() }).eq("id", id);
    if (saved.error) return { ok: false as const, message: saved.error.message };
  }
  if (input.status) return setStatus(id, input.status);
  return { ok: true as const };
}

export async function markCleaningPaid(bookingId: string, transactionId: string) {
  const supabase = await db();
  if (!supabase) return { ok: false as const, message: "The booking could not be confirmed." };
  const current = await loadCleaningBooking(bookingId, true);
  if (!current) return { ok: false as const, message: "That booking could not be found." };
  if (current.paymentStatus === "paid") return { ok: true as const };
  if (current.amountPence < 100) return { ok: false as const, message: "This booking does not have a price yet." };
  const receipt = `CLNR-${current.reference}`;
  const updated = await supabase.from("cleaning_bookings").update({
    payment_status: "paid",
    status: "booking_confirmed",
    receipt_number: receipt,
    paid_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  }).eq("id", bookingId);
  if (updated.error) return { ok: false as const, message: updated.error.message };
  await notifyPerson(current.userId, current.email, "Payment Confirmed", `Your cleaning booking ${current.reference} is confirmed. Receipt ${receipt}. Cleaner details are now in your booking.`, `/cleaning/bookings/${bookingId}`);
  await notifyAdmins({ kind: "cleaning", title: `Cleaning payment ${current.reference}`, body: `${current.fullName} paid ${formatPounds(current.amountPence)}.`, href: "/admin/cleaning", requestId: bookingId });
  if (current.cleanerId) {
    const cleaner = await supabase.from("partner_applications").select("payload").eq("user_id", current.cleanerId).maybeSingle();
    const email = String(((cleaner.data?.payload ?? {}) as PartnerPayload).personal?.email ?? "");
    await notifyPerson(
      current.cleanerId,
      email,
      "New cleaning job",
      `Booking ${current.reference} is paid. ${current.fullName} · ${current.address} · ${current.cleaningType} · ${current.preferredDate} ${current.preferredTime}. ${current.instructions}`,
      "/dashboard/requests",
    );
  }
  void transactionId;
  return { ok: true as const };
}

export async function cancelCleaningBooking(id: string, userId: string, reason: string) {
  const current = await loadCleaningBooking(id, true);
  if (!current || current.userId !== userId) return { ok: false as const, message: "That booking could not be found." };
  if (["cleaning_in_progress", "cleaning_completed", "cancelled"].includes(current.status)) {
    return { ok: false as const, message: "This booking can no longer be cancelled." };
  }
  return setStatus(id, "cancelled", { cancel_reason: reason.slice(0, 500) });
}

export async function updateCleanerJob(id: string, cleanerId: string, action: string, notes: string) {
  const current = await loadCleaningBooking(id, true);
  if (!current || current.cleanerId !== cleanerId) return { ok: false as const, message: "That job could not be found." };
  if (current.paymentStatus !== "paid") return { ok: false as const, message: "Customer details are released after payment." };
  if (action === "accept") return setStatus(id, "booking_confirmed");
  if (action === "arrive") return setStatus(id, "cleaner_en_route", { arrival_time: current.arrivalTime || current.preferredTime });
  if (action === "start") return setStatus(id, "cleaning_in_progress");
  if (action === "complete") return setStatus(id, "cleaning_completed", { completion_notes: notes.slice(0, 2000) });
  return { ok: false as const, message: "Choose a job action." };
}

export async function saveCleanerRate(cleanerId: string, hourlyPence: number) {
  const supabase = await db();
  if (!supabase) return { ok: false as const, message: "The rate could not be saved." };
  if (hourlyPence < 100) return { ok: false as const, message: "Enter an hourly rate of at least £1.00." };
  await syncCleanerProfiles();
  const saved = await supabase.from("cleaning_profiles").update({ hourly_pence: hourlyPence, updated_at: new Date().toISOString() }).eq("partner_id", cleanerId);
  if (saved.error) return { ok: false as const, message: saved.error.message };
  return { ok: true as const };
}

export async function saveCleaningReview(input: { bookingId: string; userId: string; rating: number; body: string; issue: string; photoPath: string }) {
  const current = await loadCleaningBooking(input.bookingId, true);
  if (!current || current.userId !== input.userId) return { ok: false as const, message: "That booking could not be found." };
  if (current.status !== "cleaning_completed") return { ok: false as const, message: "You can review the cleaner after the cleaning is completed." };
  if (!current.cleanerId) return { ok: false as const, message: "This booking has no cleaner to review." };
  if (input.rating < 1 || input.rating > 5) return { ok: false as const, message: "Choose a rating from 1 to 5." };
  const supabase = await db();
  if (!supabase) return { ok: false as const, message: "The review could not be saved." };
  const saved = await supabase.from("cleaning_reviews").insert({
    booking_id: input.bookingId,
    user_id: input.userId,
    cleaner_id: current.cleanerId,
    rating: input.rating,
    body: input.body.slice(0, 2000),
    issue: input.issue.slice(0, 1000),
    photo_path: input.photoPath,
  });
  if (saved.error) return { ok: false as const, message: saved.error.message };
  const profile = await supabase.from("cleaning_profiles").select("rating_sum, rating_count").eq("partner_id", current.cleanerId).maybeSingle();
  await supabase.from("cleaning_profiles").update({
    rating_sum: Number(profile.data?.rating_sum ?? 0) + input.rating,
    rating_count: Number(profile.data?.rating_count ?? 0) + 1,
  }).eq("partner_id", current.cleanerId);
  if (input.issue) await notifyAdmins({ kind: "cleaning", title: `Cleaning issue ${current.reference}`, body: input.issue, href: "/admin/cleaning", requestId: input.bookingId });
  return { ok: true as const };
}

export async function saveReviewPhoto(userId: string, file: File) {
  const supabase = await db();
  if (!supabase) return { ok: false as const, message: "The photo could not be uploaded." };
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) return { ok: false as const, message: "Upload a JPG, PNG, or WebP photo." };
  if (file.size > 5 * 1024 * 1024) return { ok: false as const, message: "The photo must be 5 MB or smaller." };
  const path = `${userId}/${crypto.randomUUID()}-${file.name.replace(/[^\w.\-]+/g, "_")}`;
  const uploaded = await supabase.storage.from("cleaning-reviews").upload(path, file, { contentType: file.type, upsert: false });
  if (uploaded.error) return { ok: false as const, message: uploaded.error.message };
  return { ok: true as const, path };
}
