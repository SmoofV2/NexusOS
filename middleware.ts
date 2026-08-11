import { NextResponse, type NextRequest } from "next/server";
import { decodeSessionCookie, isSessionValid, SESSION_COOKIE_NAME } from "./lib/auth-session";
import { getRuntimeEnv } from "nexus:runtime-env";

// AUTH_MODE=chatgpt (default, used by the live Cloudflare deployment): a
// pure no-op — this matches today's actual behavior there (no in-app auth
// gate exists; app/chatgpt-auth.ts is dead code, never wired up). Nothing
// here ever touches nexus:db-driver in that mode, so it's also a no-op cost
// on the live deployment.
//
// AUTH_MODE=password (self-hosted): enforces a signed, Postgres-backed
// session cookie on everything except the public paths below. /api/* also
// accepts NEXUS_API_KEY via the `x-api-key` header instead of a session —
// needed for the Siri "Pfand dazu" shortcut and other automations, which
// can't hold a browser session.
const PUBLIC_PATH_PREFIXES = [
  "/login",
  "/api/auth/login",
  "/api/health",
  "/_next",
  "/_vinext",
  "/favicon.svg",
  "/apple-touch-icon.png",
  "/nexus-icon-192.png",
  "/nexus-icon-512.png",
  "/manifest.webmanifest",
  "/og.png",
];

function isPublicPath(pathname: string): boolean {
  return PUBLIC_PATH_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

export async function middleware(request: NextRequest) {
  const authMode = getRuntimeEnv("AUTH_MODE") ?? "chatgpt";
  if (authMode !== "password") return NextResponse.next();

  const { pathname } = request.nextUrl;
  if (isPublicPath(pathname)) return NextResponse.next();

  if (pathname.startsWith("/api/")) {
    const apiKey = getRuntimeEnv("NEXUS_API_KEY");
    if (apiKey && request.headers.get("x-api-key") === apiKey) {
      return NextResponse.next();
    }
  }

  const sessionId = decodeSessionCookie(request.cookies.get(SESSION_COOKIE_NAME)?.value);
  const valid = sessionId ? await isSessionValid(sessionId) : false;
  if (valid) return NextResponse.next();

  if (pathname.startsWith("/api/")) {
    return Response.json({ error: "Nicht angemeldet." }, { status: 401 });
  }

  const loginUrl = new URL("/login", request.url);
  loginUrl.searchParams.set("return_to", pathname);
  return NextResponse.redirect(loginUrl);
}

export const config = {
  matcher: ["/((?!_next|_vinext).*)"],
};
