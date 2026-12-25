import { cleaningTypes, durations, propertyTypes, roomCounts, validUkPostcode } from "@/lib/cleaning/catalog";
import { signedInCleaningUser } from "@/lib/cleaning/auth";
import { createCleaningBooking, listOwnCleaningBookings, publicBooking } from "@/lib/cleaning/store";

export const dynamic = "force-dynamic";

function text(value: unknown, max: number) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

export async function GET() {
  const user = await signedInCleaningUser();
  if (!user) return Response.json({ message: "Sign in to see your cleaning bookings." }, { status: 401 });
  const bookings = await listOwnCleaningBookings(user.id);
  return Response.json({ bookings: bookings.map((item) => publicBooking(item, "member")) });
}

export async function POST(request: Request) {
  const user = await signedInCleaningUser();
  if (!user) return Response.json({ message: "Create an account and confirm your email before booking a cleaner." }, { status: 401 });
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const houseNumber = text(body?.houseNumber, 20);
  const street = text(body?.street, 120);
  const area = text(body?.area, 80);
  const city = text(body?.city, 80);
  const postcode = text(body?.postcode, 12);
  const propertyType = text(body?.propertyType, 40);
  const bedrooms = text(body?.bedrooms, 8);
  const bathrooms = text(body?.bathrooms, 8);
  const cleaningType = text(body?.cleaningType, 40);
  const preferredDate = text(body?.preferredDate, 12);
  const preferredTime = text(body?.preferredTime, 8);
  const durationHours = Number(body?.durationHours);
  const source = body?.source === "search" ? "search" : "request";
  const cleanerId = text(body?.cleanerId, 40);
  if (!houseNumber || street.length < 2 || area.length < 2 || city.length < 2) return Response.json({ message: "Enter the property address." }, { status: 400 });
  if (!validUkPostcode(postcode)) return Response.json({ message: "Enter a UK postcode, such as SW1A 1AA." }, { status: 400 });
  if (!propertyTypes.includes(propertyType as (typeof propertyTypes)[number])) return Response.json({ message: "Choose the property type." }, { status: 400 });
  if (!roomCounts.includes(bedrooms as (typeof roomCounts)[number]) || !roomCounts.includes(bathrooms as (typeof roomCounts)[number])) return Response.json({ message: "Choose the number of bedrooms and bathrooms." }, { status: 400 });
  if (!cleaningTypes.includes(cleaningType as (typeof cleaningTypes)[number])) return Response.json({ message: "Choose the cleaning type." }, { status: 400 });
  if (!/^\d{4}-\d{2}-\d{2}$/.test(preferredDate)) return Response.json({ message: "Choose the preferred cleaning date." }, { status: 400 });
  if (!/^\d{2}:\d{2}$/.test(preferredTime)) return Response.json({ message: "Choose the preferred time." }, { status: 400 });
  if (!durations.some((item) => item.hours === durationHours)) return Response.json({ message: "Choose the estimated cleaning duration." }, { status: 400 });
  if (source === "search" && !cleanerId) return Response.json({ message: "Choose a cleaner." }, { status: 400 });
  const saved = await createCleaningBooking({
    userId: user.id,
    email: user.email,
    fullName: user.name,
    phone: user.phone,
    houseNumber,
    street,
    flatNumber: text(body?.flatNumber, 20),
    area,
    city,
    county: text(body?.county, 80),
    postcode,
    propertyType,
    bedrooms,
    bathrooms,
    cleaningType,
    preferredDate,
    preferredTime,
    durationHours,
    instructions: text(body?.instructions, 2000),
    source,
    cleanerId: cleanerId || undefined,
  });
  if (!saved.ok) return Response.json({ message: saved.message }, { status: 400 });
  return Response.json({ booking: publicBooking(saved.booking, "member") });
}
