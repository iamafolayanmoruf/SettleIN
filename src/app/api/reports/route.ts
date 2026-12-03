import { openReport } from "@/lib/admin/desk";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const kinds = new Set(["user", "partner", "booking", "payment", "abuse", "fake-profile", "fraud", "behaviour", "technical", "content"]);

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as Record<string, string> | null;
  const description = body?.description?.trim() ?? "";
  const email = body?.email?.trim().toLowerCase() ?? "";
  if (description.length < 12 || !email.includes("@")) return NextResponse.json({ message: "Add your email and a short description." }, { status: 400 });
  const kind = kinds.has(body?.kind ?? "") ? body!.kind : "technical";
  const saved = await openReport({
    kind,
    reporterName: (body?.name ?? "").slice(0, 80),
    reporterEmail: email,
    reportedName: (body?.reportedName ?? "").slice(0, 80),
    description: description.slice(0, 2000),
    evidenceUrl: (body?.evidenceUrl ?? "").startsWith("https://") ? body!.evidenceUrl.slice(0, 300) : "",
  });
  if (!saved) return NextResponse.json({ message: "The report could not be saved just now." }, { status: 503 });
  return NextResponse.json({ message: "Report received. The team can see it in the admin desk." });
}
