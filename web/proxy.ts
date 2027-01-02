import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/**
 * Locale and session gate (Next 16 "proxy").
 * - The URL locale segment (/ar/... or /en/...) is the source of truth; the sbdma_lang cookie is synced to it.
 * - Old paths redirect: /login -> /{locale}/auth/login, /dashboard/... -> /{locale}/dashboard/...
 * - Pages other than the public auth pages require a session (anonymous users go to the login page).
 * Pages and the API also check the session themselves (defence in depth). RLS is the data control.
 */
const LANG_COOKIE = "sbdma_lang";
const LOCALES = ["ar", "en"];
const PUBLIC_PATHS = new Set(["/auth/login", "/auth/recovery", "/auth/lang", "/coa/verify"]);

export async function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  const cookieLang = request.cookies.get(LANG_COOKIE)?.value;
  const defaultLang = cookieLang === "en" ? "en" : "ar";
  const redirectTo = (target: string) => {
    const url = request.nextUrl.clone();
    url.pathname = target;
    return NextResponse.redirect(url);
  };

  if (path === "/") return redirectTo(`/${defaultLang}`);
  if (path === "/login" || path.startsWith("/login/")) return redirectTo(`/${defaultLang}/auth/login`);
  if (path === "/dashboard" || path.startsWith("/dashboard/")) return redirectTo(`/${defaultLang}${path}`);

  const seg = path.split("/")[1];
  if (!LOCALES.includes(seg)) return redirectTo(`/${defaultLang}${path}`);

  const locale = seg;
  const rest = path.slice(locale.length + 1) || "/";

  // Bind the cookie to the URL locale. Set on the request too, so server components in this request see it.
  if (cookieLang !== locale) request.cookies.set(LANG_COOKIE, locale);

  let response = NextResponse.next({ request });
  const supa = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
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
    },
  );

  const {
    data: { user },
  } = await supa.auth.getUser();

  // DEC-116: /ar and /en have no page of their own. Signed-in users go to the dashboard, others to login (no 404).
  if (rest === "/") return redirectTo(user ? `/${locale}/dashboard` : `/${locale}/auth/login`);

  if (!user && !PUBLIC_PATHS.has(rest)) {
    const r = redirectTo(`/${locale}/auth/login`);
    return r;
  }
  if (user && rest === "/auth/login") {
    return redirectTo(`/${locale}/dashboard`);
  }
  if (cookieLang !== locale) {
    response.cookies.set(LANG_COOKIE, locale, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|api/).*)"],
};
