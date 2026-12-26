import { createNeonAuth } from "@neon/auth/next/server";
import { NextResponse, type NextRequest } from "next/server";

const PROTECTED = ["/dashboard", "/admin", "/applications", "/account"];
const authBaseUrl = process.env.NEON_AUTH_BASE_URL || process.env.FIFTH_FELONY_NEON_AUTH_BASE_URL;
const cookieSecret = process.env.NEON_AUTH_COOKIE_SECRET || process.env.FIFTH_FELONY_NEON_AUTH_COOKIE_SECRET || process.env.SESSION_SECRET;
const auth = authBaseUrl && cookieSecret && cookieSecret.length >= 32
  ? createNeonAuth({ baseUrl: authBaseUrl, cookies: { secret: cookieSecret } })
  : null;

function applySecurityHeaders(response: NextResponse): NextResponse {
  response.headers.set("Content-Security-Policy", [
    "default-src 'self'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "object-src 'none'",
    "img-src 'self' data: blob: https:",
    "font-src 'self' data: https:",
    "style-src 'self' 'unsafe-inline' https:",
    "script-src 'self' 'unsafe-inline' https:",
    "connect-src 'self' https://www.google-analytics.com https://analytics.google.com https://www.googletagmanager.com",
    "frame-src 'self' https://www.openstreetmap.org",
    "worker-src 'self' blob:",
    "upgrade-insecure-requests",
  ].join("; "));
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("X-XSS-Protection", "1; mode=block");
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  response.headers.set("Permissions-Policy", "geolocation=(self), microphone=(), camera=()");
  response.headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains; preload");
  return response;
}

export async function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;

  // API routes need security headers but must not be passed through the
  // page-oriented Neon Auth middleware.
  if (path.startsWith("/api/")) {
    return applySecurityHeaders(NextResponse.next({ request }));
  }

  let response = applySecurityHeaders(NextResponse.next({ request }));

  if (!auth) {
    return PROTECTED.some((prefix) => path.startsWith(prefix))
      ? NextResponse.redirect(new URL("/login", request.url))
      : response;
  }

  const protectedPath = PROTECTED.some((prefix) => path.startsWith(prefix));
  const authMiddleware = auth.middleware({
    loginUrl: "/login",
    publicRoutes: protectedPath ? [] : [path],
  });
  const authResponse = await authMiddleware(request);
  if (authResponse.status >= 300 && authResponse.status < 400) return authResponse;
  return applySecurityHeaders(authResponse);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
