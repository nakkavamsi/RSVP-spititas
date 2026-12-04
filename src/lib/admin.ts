import { cookies } from "next/headers";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { sql } from "@/lib/db";

const SESSION_COOKIE = "rsvp_admin_session";
const SESSION_TTL_SEC = 60 * 60 * 12;

function configuredPassword(): string | null {
  const value = process.env.RSVP_ADMIN_PASSWORD?.trim() ?? "";
  return value === "" ? null : value;
}

/** True when RSVP_ADMIN_PASSWORD is set; admin login fails closed otherwise. */
export function isAdminConfigured(): boolean {
  return configuredPassword() !== null;
}

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

export function verifyAdminPassword(candidate: string): boolean {
  const expected = configuredPassword();
  if (expected === null || candidate === "") return false;
  return safeEqual(candidate, expected);
}

export async function createAdminSessionValue(): Promise<string> {
  if (!isAdminConfigured()) {
    throw new Error("RSVP_ADMIN_PASSWORD is not configured.");
  }
  const token = randomBytes(32).toString("hex");
  const tokenHash = hashToken(token);
  const expiresAt = new Date(Date.now() + SESSION_TTL_SEC * 1000);
  await sql(`delete from admin_sessions where expires_at <= now()`);
  await sql(
    `insert into admin_sessions (token_hash, expires_at) values ($1, $2)`,
    [tokenHash, expiresAt.toISOString()],
  );
  return token;
}

export async function destroyAdminSession(token: string): Promise<void> {
  if (token === "") return;
  await sql(`delete from admin_sessions where token_hash = $1`, [
    hashToken(token),
  ]);
}

export async function isAdminAuthenticated(): Promise<boolean> {
  if (!isAdminConfigured()) return false;
  const jar = await cookies();
  const value = jar.get(SESSION_COOKIE)?.value ?? "";
  if (value === "") return false;
  const rows = await sql<{ token_hash: string }>(
    `select token_hash from admin_sessions
     where token_hash = $1 and expires_at > now()
     limit 1`,
    [hashToken(value)],
  );
  return rows.length > 0;
}

export { SESSION_COOKIE, SESSION_TTL_SEC };
