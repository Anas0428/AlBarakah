import { NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/server/token";

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Redirect legacy /store URLs to root storefront
  if (pathname === "/store" || pathname.startsWith("/store/")) {
    const targetPath = pathname === "/store" ? "/" : pathname.slice("/store".length);
    const url = new URL(targetPath, request.url);
    url.search = request.nextUrl.search;
    return NextResponse.redirect(url);
  }

  const isAdminArea = pathname === "/admin" || pathname.startsWith("/admin/");
  const isManagerArea =
    pathname === "/manager" || pathname.startsWith("/manager/");

  if (!isAdminArea && !isManagerArea) {
    return NextResponse.next();
  }

  if (pathname === "/admin/login" || pathname === "/manager/login") {
    return NextResponse.next();
  }

  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = token ? verifySessionToken(token) : null;

  if (!session) {
    const loginPath = isManagerArea ? "/manager/login" : "/admin/login";
    return NextResponse.redirect(new URL(loginPath, request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/store", "/store/:path*", "/admin", "/admin/:path*", "/manager", "/manager/:path*"],
};
