import createMiddleware from "next-intl/middleware";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { routing } from "./i18n/routing";
import { BACKSTAGE_TOKEN_COOKIE, backstageTokenRole } from "./lib/backstage-token";
import { STAFF_TOKEN_COOKIE, staffTokenValid } from "./lib/staff-token";

const intlProxy = createMiddleware(routing);

// Menu Backstage yang hanya untuk admin; EO diarahkan ke dashboard (backend tetap menjawab 403).
const ADMIN_ONLY = /^\/backstage\/(platform|organizers|users)(\/|$)/;
// Rekening, Informasi Legal & Tier Saya milik EO; admin meninjau dokumen di /backstage/organizers
const ORGANIZER_ONLY = /^\/backstage\/(bank-account|legal|tier)(\/|$)/;

/** "/id/backstage/x" -> { locale: "id", path: "/backstage/x" }. Tanpa prefix: bahasa dari cookie NEXT_LOCALE. */
function split(pathname: string, savedLocale: string | undefined) {
  const m = pathname.match(/^\/(id|en)(\/.*)?$/);
  const saved = (routing.locales as readonly string[]).includes(savedLocale ?? "") ? savedLocale! : routing.defaultLocale;
  if (m) return { locale: m[1], path: (m[2] ?? "/").replace(/\/+$/, "") || "/" };
  return { locale: saved, path: pathname.replace(/\/+$/, "") || "/" };
}

/**
 * Backstage (EO & admin) memakai satu cookie sesi. Cek di sini optimistis (isi JWT, tanpa tanda tangan);
 * backend memverifikasi token dan status EO di setiap request.
 *   /backstage/*            tanpa sesi -> /creator/login (EO) — admin masuk lewat /admin/login
 *   /creator/login, /admin/login dengan sesi -> /backstage/dashboard
 *   /admin, /admin/*        (portal admin v2) -> /backstage/* yang setara
 * Mode staff (petugas gate) memakai cookie sendiri:
 *   /staff/*                tanpa sesi staff -> /staff/login
 *   /staff/login            dengan sesi staff -> /staff
 */
export function proxy(request: NextRequest) {
  const { locale, path } = split(request.nextUrl.pathname, request.cookies.get("NEXT_LOCALE")?.value);
  const role = backstageTokenRole(request.cookies.get(BACKSTAGE_TOKEN_COOKIE)?.value);
  const hasCookie = request.cookies.has(BACKSTAGE_TOKEN_COOKIE);

  const staffOk = staffTokenValid(request.cookies.get(STAFF_TOKEN_COOKIE)?.value);
  const staffCookie = request.cookies.has(STAFF_TOKEN_COOKIE);

  let target: string | null = null;
  if (path === "/staff/login") {
    if (staffOk) target = "/staff";
  } else if (path === "/staff" || path.startsWith("/staff/")) {
    if (!staffOk) target = "/staff/login";
  } else if (path === "/backstage" || path.startsWith("/backstage/")) {
    if (!role) target = "/creator/login";
    else if (path === "/backstage") target = "/backstage/dashboard";
    else if (role !== "admin" && ADMIN_ONLY.test(path)) target = "/backstage/dashboard";
    else if (role === "admin" && ORGANIZER_ONLY.test(path)) target = "/backstage/organizers";
  } else if (path === "/creator/login" || path === "/admin/login") {
    if (role) target = "/backstage/dashboard";
  } else if (path === "/admin" || path.startsWith("/admin/")) {
    const rest = path.slice("/admin".length);
    target = rest === "" || rest === "/dashboard" ? "/backstage/dashboard" : rest === "/orders" ? "/backstage/reports" : `/backstage${rest}`;
  }

  if (target) {
    const url = request.nextUrl.clone();
    url.pathname = `/${locale}${target}`;
    if (target === "/creator/login") url.search = "";
    const res = NextResponse.redirect(url);
    // cookie kedaluwarsa/rusak dibersihkan supaya tidak terus dicek
    if (!role && hasCookie) res.cookies.delete(BACKSTAGE_TOKEN_COOKIE);
    if (target === "/staff/login" && staffCookie) res.cookies.delete(STAFF_TOKEN_COOKIE);
    return res;
  }

  return intlProxy(request);
}

export const config = {
  matcher: ["/((?!api|_next|_vercel|.*\\..*).*)"],
};
