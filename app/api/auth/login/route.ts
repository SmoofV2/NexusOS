import { verifyPassword } from "../../../../lib/auth-password";
import { createSession, findUserByEmail, SESSION_COOKIE_NAME } from "../../../../lib/auth-session";
import { readJsonObject } from "../../json";

export async function POST(request: Request) {
  try {
    const body = await readJsonObject(request);
    const email = body && typeof body.email === "string" ? body.email.trim() : "";
    const password = body && typeof body.password === "string" ? body.password : "";
    if (!email || !password) {
      return Response.json({ error: "E-Mail und Passwort sind erforderlich." }, { status: 400 });
    }

    const user = await findUserByEmail(email);
    if (!user || !verifyPassword(password, user.passwordHash)) {
      return Response.json({ error: "E-Mail oder Passwort ist falsch." }, { status: 401 });
    }

    const { cookieValue, expiresAt } = await createSession(user.id);
    const maxAge = Math.max(0, Math.floor((Date.parse(expiresAt) - Date.now()) / 1000));
    const cookie = `${SESSION_COOKIE_NAME}=${cookieValue}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${maxAge}`;

    return Response.json({ ok: true }, { headers: { "Set-Cookie": cookie } });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Anmeldung fehlgeschlagen." },
      { status: 500 },
    );
  }
}
