import { cookies } from "next/headers";
import { createHash, timingSafeEqual } from "node:crypto";

const SESSION_COOKIE = "rsvp_admin_session";

function configuredPassword(): string | null {
  const value = process.env.RSVP_ADMIN_PASSWORD?.trim() ?? "";
  return value === "" ? null : value;
}

/** True when RSVP_ADMIN_PASSWORD is set; admin login fails closed otherwise. */
export function isAdminConfigured(): boolean {
  return configuredPassword() !== null;
}

function sessionToken(password: string): string {
  return createHash("sha256")
    .update(`spiritas-rsvp-admin:${password}`)
    .digest("hex");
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

export function createAdminSessionValue(): string {
  const password = configuredPassword();
  if (password === null) {
    throw new Error("RSVP_ADMIN_PASSWORD is not configured.");
  }
  return sessionToken(password);
}

export async function isAdminAuthenticated(): Promise<boolean> {
  const expectedPassword = configuredPassword();
  if (expectedPassword === null) return false;
  const jar = await cookies();
  const value = jar.get(SESSION_COOKIE)?.value ?? "";
  if (value === "") return false;
  return safeEqual(value, sessionToken(expectedPassword));
}

export { SESSION_COOKIE };
