import { NextResponse, type NextRequest } from "next/server";

const RESERVED_SUBDOMAINS = new Set(["www", "app", "admin", "api"]);

function getSubdomain(hostname: string) {
  const labels = hostname.split(".");

  if (hostname.endsWith(".localhost")) {
    return labels.length > 1 ? labels[0] : "";
  }

  return labels.length >= 3 ? labels[0] : "";
}

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const hostname = (request.headers.get("host") ?? "")
    .split(":")[0]
    .toLowerCase();

  if (
    pathname.startsWith("/journals") ||
    pathname.startsWith("/admin") ||
    pathname.startsWith("/login") ||
    pathname.startsWith("/register") ||
    pathname.startsWith("/author") ||
    pathname.startsWith("/_next") ||
    pathname.startsWith("/api")
  ) {
    return NextResponse.next();
  }

  const subdomain = getSubdomain(hostname);

  if (!subdomain || RESERVED_SUBDOMAINS.has(subdomain)) {
    return NextResponse.next();
  }

  const path = pathname === "/" ? "" : pathname;
  const rewriteUrl = new URL(`/journals/${subdomain}${path}`, request.url);
  rewriteUrl.search = search;

  return NextResponse.rewrite(rewriteUrl);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js|map|txt|xml)$).*)",
  ],
};
