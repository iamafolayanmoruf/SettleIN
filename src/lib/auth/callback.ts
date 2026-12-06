import { NextResponse } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { isPlatformAdminEmail } from "@/lib/admin/access";
import { safeReturnPath } from "@/lib/auth/return-path";
import { grantAdminSession } from "@/lib/pickup/admin-auth";
import { createSupabaseServer } from "@/lib/supabase/server";

const otpTypes: EmailOtpType[] = ["signup", "invite", "magiclink", "recovery", "email_change", "email"];

export async function finishAuthCallback(request: Request) {
  const url = new URL(request.url);
  const origin = url.origin;
  const code = url.searchParams.get("code");
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type");
  const supabase = await createSupabaseServer();
  if (!supabase) return NextResponse.redirect(`${origin}/login?error=supabase`);

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) {
      const openedElsewhere = /code verifier|flow state/i.test(error.message);
      if (openedElsewhere) return NextResponse.redirect(`${origin}/email-confirmed`);
      return NextResponse.redirect(`${origin}/verify-email?error=${encodeURIComponent(error.message)}`);
    }
  } else if (tokenHash && type && otpTypes.includes(type as EmailOtpType)) {
    const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: type as EmailOtpType });
    if (error) return NextResponse.redirect(`${origin}/verify-email?error=${encodeURIComponent(error.message)}`);
  } else {
    return NextResponse.redirect(`${origin}/verify-email?error=${encodeURIComponent("That verification link is missing its code.")}`);
  }

  const { data } = await supabase.auth.getUser();
  const user = data.user;
  if (!user) return NextResponse.redirect(`${origin}/login`);
  const provider = typeof user.app_metadata?.provider === "string" ? user.app_metadata.provider : "email";
  const social = provider === "google" || provider.startsWith("custom:");
  if (type === "recovery" || url.searchParams.get("next") === "/reset-password") {
    return NextResponse.redirect(`${origin}/reset-password`);
  }
  if (!user.email_confirmed_at && !social) return NextResponse.redirect(`${origin}/verify-email`);

  const metadata = user.user_metadata ?? {};
  const text = (key: string) => (typeof metadata[key] === "string" ? metadata[key] : "");
  const fullName = text("full_name") || text("name");
  const firstName = text("first_name") || text("given_name") || fullName.split(" ")[0] || "";
  const lastName = text("last_name") || text("family_name") || fullName.split(" ").slice(1).join(" ");
  await supabase.from("profiles").upsert(
    {
      id: user.id,
      first_name: firstName,
      other_name: text("other_name"),
      last_name: lastName,
      phone: text("phone"),
      country_iso: text("country_iso") || "GB",
      marketing: metadata.marketing === true,
      account_type: metadata.account_type === "partner" ? "partner" : "individual",
      partner_role: text("partner_role"),
    },
    { onConflict: "id" },
  );
  const { data: profile } = await supabase.from("profiles").select("account_type, onboarding_complete").eq("id", user.id).maybeSingle();
  const accountType = profile?.account_type === "partner" || metadata.account_type === "partner" ? "partner" : "individual";
  const ready = accountType === "partner" || profile?.onboarding_complete === true;
  const emailConfirmation = !social && (type === "signup" || type === "email" || type === "email_change" || provider === "email");
  if (emailConfirmation) {
    await supabase.auth.signOut();
    return NextResponse.redirect(`${origin}/email-confirmed`);
  }
  const requested = accountType === "individual" ? safeReturnPath(text("return_to")) : null;
  const next = isPlatformAdminEmail(user.email) ? "/admin" : (requested ?? (ready ? "/dashboard" : "/get-started"));
  const redirect = NextResponse.redirect(`${origin}${next}`);
  return isPlatformAdminEmail(user.email) ? grantAdminSession(redirect) : redirect;
}
