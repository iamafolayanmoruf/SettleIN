import { randomUUID } from "node:crypto";
import { detailRecord } from "@/lib/requests/catalog";
import { recordServiceRequest } from "@/lib/requests/store";
import { createSupabaseServer } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const lessons = new Set(["Beginner course", "Refresher", "Automatic", "Manual", "Intensive block"]);

export async function POST(request: Request) {
  const supabase = await createSupabaseServer();
  const user = supabase ? (await supabase.auth.getUser()).data.user : null;
  if (!user?.email || !user.email_confirmed_at) return Response.json({ message: "Confirm your email before requesting driving lessons." }, { status: 401 });
  const body = (await request.json().catch(() => null)) as { city?: unknown; lesson?: unknown; date?: unknown; notes?: unknown; license?: unknown; country?: unknown; experience?: unknown; documents?: unknown } | null;
  const city = typeof body?.city === "string" ? body.city.trim() : "";
  const lesson = typeof body?.lesson === "string" ? body.lesson : "";
  const date = typeof body?.date === "string" ? body.date : "";
  const notes = typeof body?.notes === "string" ? body.notes.trim() : "";
  const license = typeof body?.license === "string" ? body.license.trim() : "";
  const country = typeof body?.country === "string" ? body.country.trim() : "";
  const experience = typeof body?.experience === "string" ? body.experience.trim() : "";
  const documents = typeof body?.documents === "string" ? body.documents.trim() : "";
  if (city.length < 2 || city.length > 80) return Response.json({ message: "Enter the city where you want lessons." }, { status: 400 });
  if (!lessons.has(lesson)) return Response.json({ message: "Choose the kind of lesson." }, { status: 400 });
  if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) return Response.json({ message: "Choose a valid date." }, { status: 400 });
  if (notes.length > 1000) return Response.json({ message: "Keep the note under 1,000 characters." }, { status: 400 });
  const saved = await recordServiceRequest({
    id: randomUUID(),
    userId: user.id,
    email: user.email,
    kind: "driving",
    summary: [lesson, city, date, notes].filter(Boolean).join(" · "),
    details: detailRecord({ city, license, country, experience, schedule: date, documents, training: lesson, notes }),
  });
  if (!saved.ok) return Response.json({ message: saved.message }, { status: 400 });
  return Response.json({ ok: true });
}
