import { adminAccess } from "@/lib/admin/permissions";
import { createSupabaseServer } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const supabase = await createSupabaseServer();
  const user = supabase ? (await supabase.auth.getUser()).data.user : null;
  if (!supabase || !user) return Response.json({ message: "Sign in to continue." }, { status: 401 });
  const profile = await supabase.from("profiles").select("first_name, other_name, last_name, phone, account_type, partner_role, verification_status, avatar_url, partner_verified, referral_source, city, postcode").eq("id", user.id).maybeSingle();
  const access = await adminAccess();
  const row = profile.data;
  return Response.json({
    user: {
      id: user.id,
      email: user.email ?? "",
      emailVerified: Boolean(user.email_confirmed_at),
      firstName: row?.first_name || "",
      otherName: row?.other_name || "",
      lastName: row?.last_name || "",
      phone: row?.phone || "",
      accountType: row?.account_type === "partner" ? "partner" : "individual",
      partnerRole: row?.partner_role || "",
      verificationStatus: row?.verification_status || "",
      avatarUrl: row?.avatar_url || "",
      partnerVerified: Boolean(row?.partner_verified),
      referralSource: row?.referral_source || "",
      city: row?.city || "",
      postcode: row?.postcode || "",
    },
    admin: access.admin,
    adminRole: access.roleLabel,
  });
}
