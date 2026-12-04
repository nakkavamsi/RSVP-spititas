import { cookies } from "next/headers";
import { createHash, timingSafeEqual } from "node:crypto";

export const LOCAL_MOCK_ADMIN_PASSWORD = "spiritas-local";
const SESSION_COOKIE = "rsvp_admin_session";

function configuredPassword(): string | null {
  const value = process.env.RSVP_ADMIN_PASSWORD?.trim() ?? "";
  return value === "" ? null : value;
}

export function isAdminSampleMode(): boolean {
  return configuredPassword() === null;
}

export function getAdminPassword(): string {
  return configuredPassword() ?? LOCAL_MOCK_ADMIN_PASSWORD;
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
  return safeEqual(candidate, getAdminPassword());
}

export function createAdminSessionValue(): string {
  return sessionToken(getAdminPassword());
}

export async function isAdminAuthenticated(): Promise<boolean> {
  const jar = await cookies();
  const value = jar.get(SESSION_COOKIE)?.value ?? "";
  if (value === "") return false;
  return safeEqual(value, createAdminSessionValue());
}

export { SESSION_COOKIE };
