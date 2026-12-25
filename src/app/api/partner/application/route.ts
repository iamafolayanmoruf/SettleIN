import { sendPartnerMail } from "@/lib/partner/mail";
import { applicationReady, mergeApplication } from "@/lib/partner/model";
import { createSupabaseServer } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function POST() {
  const supabase = await createSupabaseServer();
  if (!supabase) return Response.json({ message: "Supabase is not connected." }, { status: 503 });
  const { data } = await supabase.auth.getUser();
  const user = data.user;
  if (!user?.email || !user.email_confirmed_at) return Response.json({ message: "Confirm your email before submitting." }, { status: 401 });
  const { data: row } = await supabase.from("partner_applications").select("payload, status").eq("user_id", user.id).maybeSingle();
  const profile = {
    id: user.id,
    firstName: "",
    otherName: "",
    lastName: "",
    email: user.email,
    phone: "",
    countryIso: "GB",
    marketing: false,
    emailVerified: true,
    accountType: "partner" as const,
    partnerRole: "",
    onboardingComplete: false,
    dateOfBirth: "",
    postcode: "",
    avatarUrl: "",
    citiesCovered: "",
    areasCovered: "",
    nationalInsurance: "",
    verificationStatus: "not_submitted",
    createdAt: "",
  };
  const form = mergeApplication(profile, row?.payload ?? null);
  const bank = await supabase.rpc("read_partner_bank", { account: user.id });
  if (bank.data && typeof bank.data === "object") {
    const saved = bank.data as { bankName?: string; accountHolder?: string; accountNumber?: string; sortCode?: string };
    form.bank.accountNumber = saved.accountNumber || "";
    form.bank.sortCode = saved.sortCode || "";
    form.bank.bankName = saved.bankName || form.bank.bankName;
    form.bank.accountHolder = saved.accountHolder || form.bank.accountHolder;
  }
  if (!applicationReady(form)) return Response.json({ message: "Finish every required section before submitting." }, { status: 400 });
  const submitted = await supabase.from("partner_applications").update({
    status: "pending",
    category: form.category,
    submitted_at: new Date().toISOString(),
    review_note: "",
  }).eq("user_id", user.id);
  if (submitted.error) return Response.json({ message: submitted.error.message }, { status: 500 });
  await supabase.rpc("sync_partner_documents", { account: user.id });
  await supabase.from("profiles").update({ verification_status: "pending", partner_role: form.category }).eq("id", user.id);
  const subject = "Your SettlingIN application is under review";
  const body = "Thank you for applying to become a SettlingIN Partner. Our Support Team is reviewing your application and documents. You'll receive a notification once it has been reviewed. Your partner dashboard stays locked until the application is approved.";
  await supabase.from("account_notices").insert({ account_id: user.id, channel: "in_app", subject, body });
  await supabase.rpc("notify_admins", {
    kind: "partner",
    title: "Partner application submitted",
    body: `${user.email} submitted a partner application.`,
    href: "/admin/verification",
  });
  const mail = await sendPartnerMail(user.email, subject, body);
  return Response.json({ ok: true, message: mail.sent ? "Your application is under review. We emailed you a confirmation." : "Your application is under review. A confirmation is in your notifications." });
}
