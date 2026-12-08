import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isPublic } from "@/lib/public-paths";
import { supabaseEnv } from "@/lib/supabase/env";

/** Refreshes the Supabase session on every page request and sends signed-out users to /login. */
export async function proxy(request: NextRequest) {
  // Vercel's project domain; Google sign-in and Supabase only allow the canonical one.
  if (request.nextUrl.hostname === "tripify-roan.vercel.app") {
    const canonical = request.nextUrl.clone();
    canonical.hostname = "tripify-fin-nexis.vercel.app";
    canonical.port = "";
    return NextResponse.redirect(canonical, 308);
  }

  let response = NextResponse.next({ request });
  const { url, key } = supabaseEnv();

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value),
        );
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options),
        );
        // No-store headers: a CDN must never serve one user's session cookie to another.
        Object.entries(headers).forEach(([k, v]) => response.headers.set(k, v));
      },
    },
  });

  // getClaims verifies the token signature; never trust getSession on the server.
  const { data } = await supabase.auth.getClaims();

  if (!data?.claims && !isPublic(request.nextUrl.pathname)) {
    const login = request.nextUrl.clone();
    // Signed-out visitors to the home page see the landing page (DECISIONS "Landing route").
    login.pathname = request.nextUrl.pathname === "/" ? "/welcome" : "/login";
    login.search = "";
    // Come back here after login (e.g. an invite link). Validated again where it is used.
    if (request.nextUrl.pathname !== "/") {
      login.searchParams.set(
        "next",
        request.nextUrl.pathname + request.nextUrl.search,
      );
    }
    const redirect = NextResponse.redirect(login);
    response.cookies.getAll().forEach((c) => redirect.cookies.set(c));
    redirect.headers.set("Cache-Control", "private, no-store");
    return redirect;
  }
  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|webmanifest)$).*)",
  ],
};
