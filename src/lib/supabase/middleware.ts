import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isPlatformAdminEmail } from "@/lib/admin/access";
import { audienceRedirect } from "@/lib/auth/audience";
import { safeReturnPath } from "@/lib/auth/return-path";
import type { AccountType } from "@/lib/auth/types";
import { adminCookie, adminToken, grantAdminSession } from "@/lib/pickup/admin-auth";

export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });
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
  const verified = Boolean(user?.email_confirmed_at);
  const accountType = user ? await accountKind(supabase, user) : null;
  const isProtected = path.startsWith("/dashboard") || path.startsWith("/accommodation") || path.startsWith("/recruitment") || path.startsWith("/airport-pickup") || path.startsWith("/assistance");
  const isAuthPage = path === "/login" || path === "/create-account";

  if (isProtected && !user) {
    const next = request.nextUrl.clone();
    next.pathname = "/login";
    next.search = "";
    next.searchParams.set("next", path);
    return NextResponse.redirect(next);
  }
  if (isProtected && user && !verified) {
    const next = request.nextUrl.clone();
    next.pathname = "/verify-email";
    next.search = "";
    next.searchParams.set("next", path);
    return NextResponse.redirect(next);
  }
  if (isAuthPage && user) {
    const requested = safeReturnPath(request.nextUrl.searchParams.get("next"));
    const next = request.nextUrl.clone();
    next.pathname = verified ? (isPlatformAdminEmail(user.email) ? "/admin" : (requested ?? "/dashboard")) : "/verify-email";
    next.search = "";
    if (!verified && requested) next.searchParams.set("next", requested);
    const redirect = NextResponse.redirect(next);
    return verified && isPlatformAdminEmail(user.email) ? grantAdminSession(redirect) : redirect;
  }
  if (verified && isPlatformAdminEmail(user?.email) && (path === "/dashboard" || path === "/get-started")) {
    const next = request.nextUrl.clone();
    next.pathname = "/admin";
    next.search = "";
    return grantAdminSession(NextResponse.redirect(next));
  }
  if (verified && isPlatformAdminEmail(user?.email) && path.startsWith("/admin") && request.cookies.get(adminCookie)?.value !== adminToken()) {
    return grantAdminSession(NextResponse.redirect(request.nextUrl));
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

async function accountKind(supabase: ReturnType<typeof createServerClient>, user: { id: string; user_metadata?: Record<string, unknown> }): Promise<AccountType> {
  const metadata = user.user_metadata?.account_type;
  if (metadata === "partner" || metadata === "individual") return metadata;
  const { data } = await supabase.from("profiles").select("account_type").eq("id", user.id).maybeSingle();
  return data?.account_type === "partner" ? "partner" : "individual";
}
