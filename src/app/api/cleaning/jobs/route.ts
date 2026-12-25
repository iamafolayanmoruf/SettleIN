import { signedInCleaningUser } from "@/lib/cleaning/auth";
import { listCleanerJobs, publicBooking, saveCleanerRate, updateCleanerJob } from "@/lib/cleaning/store";

export const dynamic = "force-dynamic";

function isCleaner(user: { accountType: string; partnerRole: string; verificationStatus: string }) {
  const role = user.partnerRole.toLowerCase();
  return user.accountType === "partner" && user.verificationStatus === "approved" && (role.includes("clean") || role === "cleaning");
}

export async function GET() {
  const user = await signedInCleaningUser();
  if (!user || !isCleaner(user)) return Response.json({ message: "Sign in as a verified cleaner." }, { status: 401 });
  const jobs = await listCleanerJobs(user.id);
  return Response.json({ jobs: jobs.map((item) => publicBooking(item, "cleaner")) });
}

export async function POST(request: Request) {
  const user = await signedInCleaningUser();
  if (!user || !isCleaner(user)) return Response.json({ message: "Sign in as a verified cleaner." }, { status: 401 });
  const body = (await request.json().catch(() => null)) as { id?: string; action?: string; notes?: string; hourlyPounds?: string } | null;
  if (body?.action === "rate") {
    const saved = await saveCleanerRate(user.id, Math.round(Number(body.hourlyPounds) * 100));
    if (!saved.ok) return Response.json({ message: saved.message }, { status: 400 });
    return Response.json({ ok: true, message: "Hourly rate saved." });
  }
  const updated = await updateCleanerJob(body?.id ?? "", user.id, body?.action ?? "", body?.notes ?? "");
  if (!updated.ok) return Response.json({ message: updated.message }, { status: 400 });
  return Response.json({ ok: true });
}
