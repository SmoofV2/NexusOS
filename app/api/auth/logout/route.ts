import { decodeSessionCookie, revokeSession, SESSION_COOKIE_NAME } from "../../../../lib/auth-session";

function readCookie(request: Request, name: string): string | undefined {
  const header = request.headers.get("cookie");
  if (!header) return undefined;
  for (const part of header.split(";")) {
    const separatorIndex = part.indexOf("=");
    if (separatorIndex === -1) continue;
    if (part.slice(0, separatorIndex).trim() === name) {
      return decodeURIComponent(part.slice(separatorIndex + 1).trim());
    }
  }
  return undefined;
}

export async function POST(request: Request) {
  const sessionId = decodeSessionCookie(readCookie(request, SESSION_COOKIE_NAME));
  if (sessionId) {
    await revokeSession(sessionId);
  }

  const cleared = `${SESSION_COOKIE_NAME}=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0`;
  return Response.json({ ok: true }, { headers: { "Set-Cookie": cleared } });
}
