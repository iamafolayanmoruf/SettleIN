import { randomUUID } from "node:crypto";
import { detailRecord } from "@/lib/requests/catalog";
import { recordServiceRequest } from "@/lib/requests/store";
import { createSupabaseServer } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const weekdays = new Set(["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]);
const lessonTimes = new Set(["Morning", "Afternoon", "Evening", "Flexible"]);
const transmissions = new Set(["Manual", "Automatic"]);

function list(value: unknown, allowed: Set<string>) {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter((item): item is string => typeof item === "string" && allowed.has(item)))];
}

export async function POST(request: Request) {
  const supabase = await createSupabaseServer();
  const user = supabase ? (await supabase.auth.getUser()).data.user : null;
  if (!supabase || !user?.email || !user.email_confirmed_at) return Response.json({ message: "Confirm your email before requesting driving lessons." }, { status: 401 });
  const body = (await request.json().catch(() => null)) as {
    city?: unknown;
    postcode?: unknown;
    days?: unknown;
    times?: unknown;
    transmission?: unknown;
    lessonCount?: unknown;
    notes?: unknown;
  } | null;
  const city = typeof body?.city === "string" ? body.city.trim() : "";
  const postcode = typeof body?.postcode === "string" ? body.postcode.trim().toUpperCase().replace(/\s+/g, " ") : "";
  const days = list(body?.days, weekdays);
  const times = list(body?.times, lessonTimes);
  const transmission = typeof body?.transmission === "string" ? body.transmission : "";
  const lessonCount = typeof body?.lessonCount === "string" ? body.lessonCount.trim() : "";
  const notes = typeof body?.notes === "string" ? body.notes.trim() : "";
  const profile = await supabase.from("profiles").select("first_name, other_name, last_name").eq("id", user.id).maybeSingle();
  const name = [profile.data?.first_name, profile.data?.other_name, profile.data?.last_name].filter(Boolean).join(" ") || user.email;
  if (city.length < 2 || city.length > 80) return Response.json({ message: "Enter the city where you want the instructor." }, { status: 400 });
  if (!/^[A-Z]{1,2}\d[A-Z\d]?\s?\d[A-Z]{2}$/.test(postcode)) return Response.json({ message: "Enter a UK postcode, such as SW1A 1AA." }, { status: 400 });
  if (days.length === 0) return Response.json({ message: "Choose at least one preferred lesson day." }, { status: 400 });
  if (times.length === 0) return Response.json({ message: "Choose at least one preferred lesson time." }, { status: 400 });
  if (!transmissions.has(transmission)) return Response.json({ message: "Choose manual or automatic." }, { status: 400 });
  if (lessonCount && (!/^\d{1,3}$/.test(lessonCount) || Number(lessonCount) < 1 || Number(lessonCount) > 100)) {
    return Response.json({ message: "Enter the number of lessons as a number from 1 to 100, or leave it blank." }, { status: 400 });
  }
  if (notes.length > 1000) return Response.json({ message: "Keep the note under 1,000 characters." }, { status: 400 });
  const id = randomUUID();
  const summary = [name, user.email, city, postcode, transmission, days.join(", "), times.join(", "), lessonCount ? `${lessonCount} lessons` : "", notes].filter(Boolean).join(" · ");
  const saved = await recordServiceRequest({
    id,
    userId: user.id,
    email: user.email,
    fullName: name,
    kind: "driving",
    title: "Driving Lesson Assistant",
    summary,
    details: {
      ...detailRecord({
        name,
        email: user.email,
        city,
        postcode,
        days: days.join(", "),
        times: times.join(", "),
        transmission,
        lessonCount,
      }),
      ...(notes ? { notes: notes.slice(0, 1000) } : {}),
    },
  });
  if (!saved.ok) return Response.json({ message: saved.message }, { status: 400 });
  return Response.json({ ok: true, id });
}
