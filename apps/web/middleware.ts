import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const protectedRoutes = ["/dashboard"];
const authRoutes = ["/login", "/signup", "/auth-callback", "/verify-email"];

// Reserved paths that cannot be usernames
const reservedPaths = [
  "dashboard",
  "login",
  "signup",
  "api",
  "auth-callback",
  "verify-email",
  "jobs",
  "projects",
  "admin",
  "settings",
  "profile",
  "notifications",
  "leaderboard",
];

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Skip middleware for API routes, static files, and images
  if (
    pathname.startsWith("/api") ||
    pathname.startsWith("/_next") ||
    pathname.startsWith("/images") ||
    pathname.startsWith("/fonts") ||
    pathname.match(/\.(ico|png|jpg|jpeg|svg|gif|webp|woff|woff2)$/)
  ) {
    return NextResponse.next();
  }

  // NEW: Allow public profile routes (username-based)
  // Check if pathname matches username pattern (single segment, not starting with reserved words)
  const pathSegments = pathname.split("/").filter(Boolean);
  const firstSegment = pathSegments[0];
  const isUsernameRoute =
    pathSegments.length === 1 &&
    firstSegment !== undefined &&
    !reservedPaths.includes(firstSegment.toLowerCase()) &&
    !firstSegment.startsWith("_");

  if (isUsernameRoute) {
    // Public route - allow without auth
    return NextResponse.next();
  }

  // Existing protected route logic
  const isProtectedRoute = protectedRoutes.some((route) =>
    pathname.startsWith(route),
  );
  const isAuthRoute = authRoutes.some((route) => pathname.startsWith(route));

  // Get token from cookies
  const token = request.cookies.get("accessToken")?.value;

  // Redirect to login if accessing protected route without token
  if (isProtectedRoute && !token) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("redirect", pathname);
    return NextResponse.redirect(loginUrl);
  }

  // Redirect to dashboard if accessing auth routes with token
  // Exception: allow verify-email even when logged in
  if (
    isAuthRoute &&
    token &&
    !pathname.startsWith("/auth-callback") &&
    !pathname.startsWith("/verify-email")
  ) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|.*\\..*|images|fonts).*)",
  ],
};
