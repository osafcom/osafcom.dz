import { NextResponse, type NextRequest } from "next/server";
import { defaultLocale, isLocale } from "./lib/i18n/config";

function preferredLocale(header: string | null) {
  const first = header?.split(",")[0]?.trim().slice(0, 2).toLowerCase() ?? "";
  return isLocale(first) ? first : defaultLocale;
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const url = request.nextUrl.clone();
  const host = request.headers.get("host") ?? "";

  if (pathname === "/admin" || pathname.startsWith("/admin/")) return NextResponse.next();
  // hub.osafcom.dz is the back office.
  if (host.startsWith("hub.")) {
    url.pathname = "/admin";
    return NextResponse.redirect(url);
  }
  if (isLocale(pathname.split("/")[1] ?? "")) return NextResponse.next();

  url.pathname = `/${preferredLocale(request.headers.get("accept-language"))}${pathname === "/" ? "" : pathname}`;
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/((?!api/|media/|_next/|.*\\..*).*)"],
};
