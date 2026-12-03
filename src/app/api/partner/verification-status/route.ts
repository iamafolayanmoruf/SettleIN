import { sendPartnerMail } from "@/lib/partner/mail";
import { createSupabaseServer } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const supabase = await createSupabaseServer();
  const user = supabase ? (await supabase.auth.getUser()).data.user : null;
  if (!supabase || !user) return Response.json({ message: "Sign in again." }, { status: 401 });
  const synced = await supabase.rpc("sync_partner_deadline");
  const state = (synced.data ?? {}) as { status?: string; deadline?: string; reviewNote?: string; outstanding?: string[]; reminders?: string[]; expired?: boolean };
  const email = user.email ?? "";
  const note = state.reviewNote || "";
  const names = (state.outstanding ?? []).join(", ");
  for (const reminder of state.reminders ?? []) {
    const subject = reminder === "final" ? "Final day to upload your documents" : "Reminder: documents still needed";
    const body = reminder === "final"
      ? `This is the final day to upload ${names || "the requested documents"}. ${note}`
      : reminder === "day4"
        ? `One day remains to upload ${names || "the requested documents"}. ${note}`
        : `Three days remain to upload ${names || "the requested documents"}. ${note}`;
    if (email) await sendPartnerMail(email, subject, body);
  }
  if (state.expired && email) {
    await sendPartnerMail(email, "Verification expired", `The 5 days to submit ${names || "the requested documents"} have ended. Your partner dashboard is temporarily restricted. Sign in and upload the outstanding documents to start the review again. ${note}`);
  }
  return Response.json({
    status: state.status || "draft",
    deadline: state.deadline || "",
    reviewNote: note,
    outstanding: state.outstanding ?? [],
    expired: Boolean(state.expired),
  });
}
