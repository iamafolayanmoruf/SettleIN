import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import type { EmailOtpType, User } from "@supabase/supabase-js";
import { isPlatformAdminEmail } from "@/lib/admin/access";
import { safeReturnPath } from "@/lib/auth/return-path";
import { isSocialAccount } from "@/lib/auth/social-account";
import { sendWelcomeEmail } from "@/lib/auth/welcome-mail";
import { saveAccountNotice } from "@/lib/notifications/save";
import { grantAdminSession } from "@/lib/pickup/admin-auth";

const otpTypes: EmailOtpType[] = ["signup", "invite", "magiclink", "recovery", "email_change", "email"];

export async function finishAuthCallback(request: Request) {
  const url = new URL(request.url);
  const origin = url.origin;
  const code = url.searchParams.get("code");
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type");
  if (type === "recovery" || url.searchParams.get("next") === "/reset-password") {
    if (!tokenHash && !code) {
      return NextResponse.redirect(`${origin}/forgot-password?error=${encodeURIComponent("That reset link is missing its code. Request a new one.")}`);
    }
    const reset = new URL(`${origin}/reset-password`);
    if (tokenHash) reset.searchParams.set("token_hash", tokenHash);
    if (code) reset.searchParams.set("code", code);
    reset.searchParams.set("type", "recovery");
    return NextResponse.redirect(reset);
  }
  const cookieStore = await cookies();
  const pending: { name: string; value: string; options: CookieOptions }[] = [];
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const redirectTo = (pathname: string) => {
    const response = NextResponse.redirect(`${origin}${pathname}`);
    pending.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
    response.cookies.set("settlingin_google_intent", "", { path: "/", maxAge: 0 });
    return response;
  };
  if (!supabaseUrl || !supabaseKey) return redirectTo("/login?error=supabase");
  const supabase = createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value, options }) => {
          pending.push({ name, value, options });
          try {
            cookieStore.set(name, value, options);
          } catch {
            /* The redirect response carries the cookies. */
          }
        });
      },
    },
  });

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) {
      const retry = /code verifier|flow state/i.test(error.message);
      if (retry) return redirectTo("/login?error=google");
      return redirectTo(`/login?error=${encodeURIComponent(error.message)}`);
    }
  } else if (tokenHash && type && otpTypes.includes(type as EmailOtpType)) {
    const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: type as EmailOtpType });
    if (error) {
      const target = type === "recovery" ? "/forgot-password" : "/verify-email";
      return redirectTo(`${target}?error=${encodeURIComponent(error.message)}`);
    }
  } else {
    const providerError = url.searchParams.get("error_description") || url.searchParams.get("error");
    if (providerError) return redirectTo(`/login?error=${encodeURIComponent(providerError)}`);
    return redirectTo(`/verify-email?error=${encodeURIComponent("That verification link is missing its code.")}`);
  }

  const { data } = await supabase.auth.getUser();
  const user = data.user;
  if (!user) return redirectTo("/login");
  const provider = typeof user.app_metadata?.provider === "string" ? user.app_metadata.provider : "email";
  const intent = googleIntent(request);
  const googleCreated = provider === "google" || provider.startsWith("custom:");
  const social = isSocialAccount(user) || (Boolean(code) && intent !== null);
  const createdNow = googleCreated && isFreshAccount(user);
  if (googleCreated && intent !== "signup" && createdNow) {
    await supabase.rpc("rollback_new_google_account");
    await supabase.auth.signOut();
    return redirectTo("/create-account?notice=google");
  }
  if (!user.email_confirmed_at && !social) return redirectTo("/verify-email");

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
    await saveAccountNotice(supabase, { accountId: user.id, title: "Email verified", body: "Your email address is confirmed. You can sign in and continue settling in.", category: "Account", href: "/dashboard" });
    await saveAccountNotice(supabase, { accountId: user.id, title: "Welcome to SettlingIN", body: "Your account is ready. Open the dashboard to start airport pickup, accommodation, job support, and driving lessons.", category: "Account", href: "/dashboard" });
    await supabase.auth.signOut();
    return redirectTo("/login?confirmed=1");
  }
  if (social && intent === "signup" && createdNow && user.email && user.user_metadata?.welcome_sent !== true) {
    await saveAccountNotice(supabase, { accountId: user.id, title: "Welcome to SettlingIN", body: "Your account is ready. Open the dashboard to start airport pickup, accommodation, job support, and driving lessons.", category: "Account", href: "/dashboard" });
    const sent = await sendWelcomeEmail({ name: firstName, email: user.email });
    if (sent.sent) await supabase.auth.updateUser({ data: { welcome_sent: true } });
  }
  const requested = social ? null : accountType === "individual" ? safeReturnPath(text("return_to")) : null;
  const staff = user.email ? await supabase.from("admin_staff").select("status").eq("email", user.email.trim().toLowerCase()).maybeSingle() : { data: null };
  const dashboardAdmin = isPlatformAdminEmail(user.email) || staff.data?.status === "active";
  const next = dashboardAdmin ? "/admin" : social ? "/dashboard" : (requested ?? (ready ? "/dashboard" : "/get-started"));
  const redirect = redirectTo(next);
  return dashboardAdmin ? grantAdminSession(redirect) : redirect;
}

function googleIntent(request: Request): "login" | "signup" | null {
  const query = new URL(request.url).searchParams.get("intent");
  if (query === "signup" || query === "login") return query;
  const match = (request.headers.get("cookie") ?? "").match(/(?:^|; )settlingin_google_intent=(signup|login)(?:;|$)/);
  if (match?.[1] === "signup" || match?.[1] === "login") return match[1];
  return null;
}

function isFreshAccount(user: User) {
  const created = Date.parse(user.created_at);
  return Number.isFinite(created) && Date.now() - created < 2 * 60 * 1000;
}
