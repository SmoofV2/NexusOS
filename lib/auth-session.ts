import crypto from "node:crypto";
import { getSqlDatabase } from "nexus:db-driver";
import { getRuntimeEnv } from "nexus:runtime-env";

// Self-hosted only (AUTH_MODE=password) — the `sessions`/`users` tables only
// exist in the Postgres schema (db/migrations/postgres/0001_init.sql), not
// in D1. That's fine: none of this is ever called on the live Cloudflare
// deployment, since AUTH_MODE there is never "password" (see middleware.ts).

export const SESSION_COOKIE_NAME = "nexus_session";
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

function authSecret(): string {
  const secret = getRuntimeEnv("NEXUS_AUTH_SECRET");
  if (!secret) throw new Error("NEXUS_AUTH_SECRET ist nicht gesetzt.");
  return secret;
}

function sign(value: string): string {
  return crypto.createHmac("sha256", authSecret()).update(value).digest("hex");
}

function timingSafeStringEqual(a: string, b: string): boolean {
  const bufferA = Buffer.from(a);
  const bufferB = Buffer.from(b);
  if (bufferA.length !== bufferB.length) return false;
  return crypto.timingSafeEqual(bufferA, bufferB);
}

/** Cookie value = `<sessionId>.<hmac>` — the signature stops a client from
 * guessing/probing session ids; the actual validity check is always the
 * `sessions` table lookup below (revocable, expiring), never the signature
 * alone. */
export function encodeSessionCookie(sessionId: string): string {
  return `${sessionId}.${sign(sessionId)}`;
}

export function decodeSessionCookie(cookieValue: string | undefined | null): string | null {
  if (!cookieValue) return null;
  const separatorIndex = cookieValue.lastIndexOf(".");
  if (separatorIndex <= 0) return null;
  const sessionId = cookieValue.slice(0, separatorIndex);
  const signature = cookieValue.slice(separatorIndex + 1);
  if (!timingSafeStringEqual(signature, sign(sessionId))) return null;
  return sessionId;
}

export async function isSessionValid(sessionId: string): Promise<boolean> {
  const db = getSqlDatabase();
  const row = await db
    .prepare("SELECT expires_at, revoked_at FROM sessions WHERE id = ?")
    .bind(sessionId)
    .first<{ expires_at: string; revoked_at: string | null }>();
  if (!row || row.revoked_at) return false;
  return Date.parse(row.expires_at) > Date.now();
}

export async function findUserByEmail(email: string): Promise<{ id: string; passwordHash: string } | null> {
  const db = getSqlDatabase();
  const row = await db
    .prepare("SELECT id, password_hash FROM users WHERE lower(email) = lower(?)")
    .bind(email)
    .first<{ id: string; password_hash: string }>();
  return row ? { id: row.id, passwordHash: row.password_hash } : null;
}

export async function createSession(userId: string): Promise<{ cookieValue: string; expiresAt: string }> {
  const db = getSqlDatabase();
  const id = crypto.randomUUID();
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS).toISOString();
  await db
    .prepare("INSERT INTO sessions (id, user_id, expires_at) VALUES (?, ?, ?)")
    .bind(id, userId, expiresAt)
    .run();
  return { cookieValue: encodeSessionCookie(id), expiresAt };
}

export async function revokeSession(sessionId: string): Promise<void> {
  const db = getSqlDatabase();
  await db
    .prepare("UPDATE sessions SET revoked_at = ? WHERE id = ?")
    .bind(new Date().toISOString(), sessionId)
    .run();
}
