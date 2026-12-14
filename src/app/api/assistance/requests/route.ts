import { randomUUID } from "node:crypto";
import { listAssistanceRequests, saveAssistanceRequest } from "@/lib/assistance/store";
import { detailRecord } from "@/lib/requests/catalog";
import { recordServiceRequest } from "@/lib/requests/store";
import { createSupabaseServer } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const tasks = new Set(["A property viewing", "Registering for services", "A first-week errand", "A school or GP appointment", "Something else"]);
const priorities = new Set(["Normal", "High", "Urgent"]);
const contacts = new Set(["Email", "Phone", "Chat"]);

async function signedInUser() {
  const supabase = await createSupabaseServer();
  if (!supabase) return null;
  const { data } = await supabase.auth.getUser();
  const user = data.user;
  if (!user?.email || !user.email_confirmed_at) return null;
  return user;
}

export async function GET() {
  const user = await signedInUser();
  if (!user?.email) return Response.json({ message: "Sign in to see your assistance requests." }, { status: 401 });
  const supabase = await createSupabaseServer();
  const stored = supabase ? await supabase.from("service_requests").select("id, summary, admin_reply, status, created_at").eq("user_id", user.id).eq("kind", "assistance").order("created_at", { ascending: false }) : { data: [] };
  const live = (stored.data ?? []).map((row) => {
    const [task, city, date] = String(row.summary).split(" · ");
    return { id: row.id, task: task || "Personal assistance", city: city || "", date: date || "", notes: "", createdAt: row.created_at, adminReply: row.admin_reply, status: row.status };
  });
  if (live.length) return Response.json({ requests: live });
  return Response.json({ requests: await listAssistanceRequests(user.id) });
}

export async function POST(request: Request) {
  const user = await signedInUser();
  if (!user?.email) return Response.json({ message: "Create an account and confirm your email before booking personal assistance." }, { status: 401 });
  const body = (await request.json().catch(() => null)) as { city?: unknown; task?: unknown; date?: unknown; notes?: unknown; priority?: unknown; contact?: unknown } | null;
  const city = typeof body?.city === "string" ? body.city.trim() : "";
  const task = typeof body?.task === "string" ? body.task : "";
  const date = typeof body?.date === "string" ? body.date : "";
  const notes = typeof body?.notes === "string" ? body.notes.trim() : "";
  const priority = typeof body?.priority === "string" && priorities.has(body.priority) ? body.priority : "Normal";
  const contact = typeof body?.contact === "string" && contacts.has(body.contact) ? body.contact : "Email";
  if (city.length < 2 || city.length > 80) return Response.json({ message: "Enter the city where you need help." }, { status: 400 });
  if (!tasks.has(task)) return Response.json({ message: "Choose the kind of help you need." }, { status: 400 });
  if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) return Response.json({ message: "Choose a valid date." }, { status: 400 });
  if (notes.length > 1000) return Response.json({ message: "Keep the note under 1,000 characters." }, { status: 400 });
  const saved = await saveAssistanceRequest({
    id: randomUUID(),
    userId: user.id,
    email: user.email,
    city,
    task,
    date,
    notes,
    createdAt: new Date().toISOString(),
  });
  await recordServiceRequest({
    id: saved.id,
    userId: user.id,
    email: user.email,
    kind: "assistance",
    summary: [task, city, date, notes].filter(Boolean).join(" · "),
    details: detailRecord({ service: task, task: notes, priority, deadline: date, contact, city }),
  });
  return Response.json({ request: saved });
}
