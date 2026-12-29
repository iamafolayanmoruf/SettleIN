import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isPlatformAdminEmail } from "@/lib/admin/access";
import { sendPartnerMail } from "@/lib/partner/mail";
import { audienceRedirect } from "@/lib/auth/audience";
import { safeReturnPath } from "@/lib/auth/return-path";
import { isSocialAccount } from "@/lib/auth/social-account";
import type { AccountType } from "@/lib/auth/types";

export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });
  if (request.nextUrl.pathname === "/admin/bookings") {
    const next = request.nextUrl.clone();
    next.pathname = "/admin/accommodation";
    return NextResponse.redirect(next);
  }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return response;

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  const { data } = await supabase.auth.getUser();
  const user = data.user;
  const path = request.nextUrl.pathname;
  const verified = Boolean(user?.email_confirmed_at) || isSocialAccount(user);
  const accountType = user ? await accountKind(supabase, user) : null;
  const isProtected = path.startsWith("/dashboard") || path.startsWith("/accommodation") || path.startsWith("/recruitment") || path.startsWith("/airport-pickup") || path.startsWith("/assistance") || path.startsWith("/driving-lessons") || path.startsWith("/uk-cv-assistant") || path.startsWith("/pay");
  const isAuthPage = path === "/login" || path === "/create-account";

  const redirectTo = (pathname: string, search = "") => {
    const next = request.nextUrl.clone();
    next.pathname = pathname;
    next.search = search;
    const redirect = NextResponse.redirect(next);
    response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
    return redirect;
  };

  if ((isProtected || path.startsWith("/partner/onboarding")) && !user) {
    const redirect = redirectTo("/login", `?next=${encodeURIComponent(`${path}${request.nextUrl.search}`)}`);
    return redirect;
  }
  if ((isProtected || path.startsWith("/partner/onboarding")) && user && !verified) {
    return redirectTo("/verify-email", `?next=${encodeURIComponent(`${path}${request.nextUrl.search}`)}`);
  }
  const profile = user && verified ? (await supabase.from("profiles").select("account_status, verification_status").eq("id", user.id).maybeSingle()).data : null;
  if (user && verified && (isProtected || path.startsWith("/admin"))) {
    const status = profile?.account_status;
    if (status === "suspended" || status === "banned") return redirectTo("/login", "?suspended=1");
  }
  let partnerStatus = profile?.verification_status ?? "";
  if (user?.email && accountType === "partner" && (partnerStatus === "more_info" || partnerStatus === "expired") && (path.startsWith("/dashboard") || path.startsWith("/partner") || path.startsWith("/business") || isAuthPage)) {
    const synced = await supabase.rpc("sync_partner_deadline");
    const state = synced.data as { status?: string; expired?: boolean; reviewNote?: string; outstanding?: string[] } | null;
    if (state?.status) partnerStatus = state.status;
    if (state?.expired) {
      const names = (state.outstanding ?? []).join(", ");
      await sendPartnerMail(user.email, "Verification expired", `The 5 days to submit ${names || "the requested documents"} have ended. Your partner dashboard is restricted. Sign in and submit the outstanding documents to start the review again. ${state.reviewNote || ""}`);
    }
  }
  const followUp = partnerStatus === "more_info" || partnerStatus === "expired";
  const partnerLocked = accountType === "partner" && !["approved", "expired", "more_info"].includes(partnerStatus);
  if (verified && accountType === "partner" && followUp && path.startsWith("/dashboard") && path !== "/dashboard/verification") {
    return redirectTo("/dashboard/verification");
  }
  if (verified && partnerLocked && path.startsWith("/dashboard")) return redirectTo("/partner/onboarding");
  if (verified && accountType === "partner" && partnerStatus === "approved" && path.startsWith("/partner/onboarding")) return redirectTo("/dashboard");
  if (verified && accountType === "partner" && followUp && path.startsWith("/partner/onboarding")) return redirectTo("/dashboard/verification");
  if (isAuthPage && user) {
    if (path === "/login" && ["confirmed", "deleted", "reset"].some((key) => request.nextUrl.searchParams.get(key) === "1")) return response;
    if (!verified) {
      const requested = safeReturnPath(request.nextUrl.searchParams.get("next"));
      return redirectTo("/verify-email", requested ? `?next=${encodeURIComponent(requested)}` : "");
    }
    if (await opensAdmin(supabase, user.email)) return redirectTo("/admin");
    if (partnerLocked) return redirectTo("/partner/onboarding");
    if (partnerStatus === "expired" || partnerStatus === "more_info") return redirectTo("/dashboard/verification");
    const requested = safeReturnPath(request.nextUrl.searchParams.get("next"));
    return redirectTo(requested?.startsWith("/dashboard") ? requested : "/dashboard");
  }
  if (verified && (path === "/" || path === "/get-started")) {
    if (await opensAdmin(supabase, user?.email)) return redirectTo("/admin");
    if (partnerLocked) return redirectTo("/partner/onboarding");
    if (partnerStatus === "expired" || partnerStatus === "more_info") return redirectTo("/dashboard/verification");
    return redirectTo("/dashboard");
  }
  if (verified && accountType) {
    const destination = audienceRedirect(path, accountType);
    if (destination) {
      const next = request.nextUrl.clone();
      next.pathname = destination;
      next.search = "";
      return NextResponse.redirect(next);
    }
  }
  return response;
}

async function opensAdmin(supabase: ReturnType<typeof createServerClient>, email: string | null | undefined) {
  if (isPlatformAdminEmail(email)) return true;
  const normalised = email?.trim().toLowerCase() ?? "";
  if (!normalised) return false;
  const { data } = await supabase.from("admin_staff").select("status").eq("email", normalised).maybeSingle();
  return data?.status === "active";
}

async function accountKind(supabase: ReturnType<typeof createServerClient>, user: { id: string; user_metadata?: Record<string, unknown> }): Promise<AccountType> {
  const metadata = user.user_metadata?.account_type;
  if (metadata === "partner" || metadata === "individual") return metadata;
  const { data } = await supabase.from("profiles").select("account_type").eq("id", user.id).maybeSingle();
  return data?.account_type === "partner" ? "partner" : "individual";
}
