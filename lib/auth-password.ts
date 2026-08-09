import crypto from "node:crypto";

// scrypt (Node built-in, no extra dependency) rather than argon2/bcrypt —
// those need a native addon, which is exactly the kind of thing that causes
// Docker/Alpine build fragility (musl libc, node-gyp) for negligible real
// benefit in a single/few-user personal app. See SELF_HOSTING.md.
const KEY_LENGTH = 64;

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, KEY_LENGTH).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const candidate = crypto.scryptSync(password, salt, KEY_LENGTH);
  const expected = Buffer.from(hash, "hex");
  if (candidate.length !== expected.length) return false;
  return crypto.timingSafeEqual(candidate, expected);
}
