import crypto from "crypto";
import { cookies } from "next/headers";

export const CLASS_COOKIE_NAME = "bsit_class_session";
export const ADMIN_COOKIE_NAME = "bsit_admin_session";

function getSecret(): string {
  return (
    process.env.SESSION_SECRET ||
    "bsit-friends-fallback-dev-secret-please-set-env"
  );
}

export function getClassPasscode(): string {
  return (process.env.CLASS_PASSCODE || "BSIT2026").trim();
}

export function getAdminPasscode(): string {
  return (process.env.ADMIN_PASSCODE || "BSIT-ADMIN-2026").trim();
}

function signPayload(payload: string): string {
  return crypto
    .createHmac("sha256", getSecret())
    .update(payload)
    .digest("hex");
}

export function createSessionToken(role: "class" | "admin"): string {
  const issuedAt = Date.now().toString();
  const payload = `${role}:${issuedAt}`;
  const sig = signPayload(payload);
  return `${payload}:${sig}`;
}

export function verifySessionToken(
  token: string | undefined,
  expectedRole: "class" | "admin"
): boolean {
  if (!token) return false;
  const parts = token.split(":");
  if (parts.length !== 3) return false;
  const [role, issuedAt, providedSig] = parts;
  if (role !== expectedRole) return false;

  const issuedMs = Number(issuedAt);
  if (!Number.isFinite(issuedMs)) return false;

  // Sessions remain valid for 30 days (class) or 7 days (admin)
  const maxAgeMs =
    expectedRole === "admin"
      ? 7 * 24 * 60 * 60 * 1000
      : 30 * 24 * 60 * 60 * 1000;
  if (Date.now() - issuedMs > maxAgeMs) return false;

  const expectedSig = signPayload(`${role}:${issuedAt}`);
  const a = Buffer.from(providedSig, "utf8");
  const b = Buffer.from(expectedSig, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function safeComparePasscode(input: string, expected: string): boolean {
  const a = Buffer.from(input.trim(), "utf8");
  const b = Buffer.from(expected.trim(), "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export async function isClassAuthenticated(): Promise<boolean> {
  const cookieStore = await cookies();
  const token = cookieStore.get(CLASS_COOKIE_NAME)?.value;
  return verifySessionToken(token, "class");
}

export async function isAdminAuthenticated(): Promise<boolean> {
  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_COOKIE_NAME)?.value;
  return verifySessionToken(token, "admin");
}
