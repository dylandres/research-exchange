import { createHash, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import type { Pool, PoolClient } from "pg";

// The matchmaker console (/admin, build plan #7) is behind one shared passcode, ADMIN_PASSCODE.
// Signing in stores a hash of it in an httpOnly cookie. Without ADMIN_PASSCODE the console is off.
// Fine for a pilot; real admin accounts come with sign-in (#13).
export const ADMIN_COOKIE = "rx-admin";

const hash = (value: string) => createHash("sha256").update(`rx-admin:${value}`).digest("hex");

export function adminToken(passcode: string) {
  const expected = process.env.ADMIN_PASSCODE;
  if (!expected) return null;
  const a = Buffer.from(hash(passcode));
  const b = Buffer.from(hash(expected));
  return timingSafeEqual(a, b) ? hash(expected) : null;
}

export async function isAdmin() {
  const expected = process.env.ADMIN_PASSCODE;
  const token = (await cookies()).get(ADMIN_COOKIE)?.value;
  return Boolean(expected && token && token === hash(expected));
}

export const adminConfigured = () => Boolean(process.env.ADMIN_PASSCODE);

// When review is on, new challenges wait for the team before any lab sees them.
export async function reviewEnabled(db: Pool | PoolClient) {
  const { rows } = await db.query<{ value: string }>(`SELECT value FROM settings WHERE key = 'review'`);
  return rows[0]?.value === "on";
}
