import { getToken } from "next-auth/jwt";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { isPrivateUpload } from "@/lib/private-uploads";
import type { Locale } from "@/lib/i18n";
import { translateApiMessage } from "@/lib/i18n/api-messages";

const PUBLIC_API_PATHS = ["/api/auth", "/api/health", "/api/ready"];

/** An error answer in the language the reader picked (the NEXT_LOCALE cookie of lib/i18n). */
function errorResponse(request: NextRequest, status: number, message: string) {
  const value = request.cookies.get("NEXT_LOCALE")?.value;
  const locale: Locale = value === "kk" || value === "ko" ? value : "ru";
  return NextResponse.json({ error: translateApiMessage(message, locale) }, { status });
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (isPrivateUpload(pathname)) {
    return errorResponse(request, 404, "Не найдено");
  }

  if (PUBLIC_API_PATHS.some((path) => pathname.startsWith(path))) {
    return NextResponse.next();
  }

  const token = await getToken({
    req: request,
    secret: process.env.NEXTAUTH_SECRET,
  });

  // Uploaded files (news pictures, attachments, photos of "О нас") are for signed-in employees only. Without a
  // session they get a 401 like an API call, not a redirect to the login page (an <img> cannot follow it).
  const isApiRoute = pathname.startsWith("/api") || pathname.startsWith("/uploads");

  if (!token) {
    if (isApiRoute) {
      return errorResponse(request, 401, "Unauthorized");
    }
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("callbackUrl", pathname);
    return NextResponse.redirect(loginUrl);
  }

  // HR's admin access is limited to the overview, news, departments,
  // positions, employees, rooms, import and vacancies; roles/audit-log/
  // resource-links/bookings/suggestions stay Admin-only since they're the sensitive rows in the
  // permission matrix. This is UI/route gating for convenience - the real
  // defense is requireAdmin()/requireHrOrAdmin() inside each API handler,
  // which stays authoritative.
  const ADMIN_ONLY_SEGMENTS = [
    "users",
    "audit-log",
    "resource-links",
    "bookings",
    "it-requests",
    "appearance",
    "suggestions",
    "kb",
  ];
  const isAdminArea = pathname.startsWith("/admin") || pathname.startsWith("/api/admin");
  const isAdminOnlyArea = ADMIN_ONLY_SEGMENTS.some(
    (segment) => pathname.startsWith(`/admin/${segment}`) || pathname.startsWith(`/api/admin/${segment}`)
  );

  if (isAdminOnlyArea && token.role !== "ADMIN") {
    if (isApiRoute) {
      return errorResponse(request, 403, "Forbidden");
    }
    return NextResponse.redirect(new URL("/", request.url));
  }

  if (isAdminArea && !isAdminOnlyArea && token.role !== "ADMIN" && token.role !== "HR") {
    if (isApiRoute) {
      return errorResponse(request, 403, "Forbidden");
    }
    return NextResponse.redirect(new URL("/", request.url));
  }

  return NextResponse.next();
}

export const config = {
  // Explicit allowlist of routes that actually need auth, instead of trying
  // to exclude every static-asset pattern from a catch-all matcher. Anything
  // not listed here (public/logo.svg, _next/*, etc.) is simply never seen by
  // this middleware and Next.js serves it normally - far more robust than
  // maintaining a growing exclusion regex.
  //
  // "/uploads/:path*" must be listed: the middleware runs before Next looks
  // at public/, and the production server serves the files of public/uploads
  // that existed at boot straight from disk (the route in app/uploads only
  // sees the files written later). Without this entry those files would be
  // open to anyone who knows the link.
  matcher: [
    "/",
    "/about/:path*",
    "/compass/:path*",
    "/training/:path*",
    "/kb/:path*",
    "/org-structure/:path*",
    "/vacancies/:path*",
    "/bookings/:path*",
    "/profile/:path*",
    "/documents/:path*",
    "/hr/:path*",
    "/it-services/:path*",
    "/admin/:path*",
    "/api/:path*",
    "/uploads/:path*",
  ],
};
