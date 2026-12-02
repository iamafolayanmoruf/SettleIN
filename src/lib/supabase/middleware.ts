import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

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
  const isProtected = path.startsWith("/dashboard") || path.startsWith("/accommodation") || path.startsWith("/recruitment");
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
    return NextResponse.redirect(next);
  }
  if (isAuthPage && user) {
    const next = request.nextUrl.clone();
    next.pathname = verified ? "/dashboard" : "/verify-email";
    next.search = "";
    return NextResponse.redirect(next);
  }
  return response;
}
