import crypto from "crypto";
import { cookies } from "next/headers";
import { prisma } from "./prisma";

export const CLASS_COOKIE_NAME = "bsit_class_session";
export const ADMIN_COOKIE_NAME = "bsit_admin_session";

const ADMIN_SESSION_MINS = Number(process.env.ADMIN_SESSION_MINUTES || 60); // 1 hour default

function getSecret(): string {
  return (
    process.env.SESSION_SECRET ||
    "bsit-friends-fallback-dev-secret-please-set-env"
  );
}

export function getEnvClassPasscode(): string {
  return (process.env.CLASS_PASSCODE || "BSIT2026").trim();
}

export function getAdminPasscode(): string {
  return (process.env.ADMIN_PASSCODE || "BSIT-ADMIN-2026").trim();
}

export interface AccessConfigRecord {
  id: string;
  activePasscode: string;
  passcodeExpiresAt: Date | null;
  sessionVersion: number;
  sessionDurationMins: number;
  updatedAt: Date;
}

/**
 * Reads (or initializes) the live AccessConfig row from PostgreSQL.
 * Allows admins to rotate passkeys, set passkey expiry, change session
 * duration, and immediately revoke all active devices without redeploying.
 */
export async function getAccessConfig(): Promise<AccessConfigRecord> {
  const existing = await prisma.accessConfig.findUnique({
    where: { id: "default" },
  });
  if (existing) return existing;

  return prisma.accessConfig.upsert({
    where: { id: "default" },
    update: {},
    create: {
      id: "default",
      activePasscode: getEnvClassPasscode(),
      passcodeExpiresAt: null,
      sessionVersion: 1,
      sessionDurationMins: 120, // 2 hours default for classmates
    },
  });
}

function signPayload(payload: string): string {
  return crypto
    .createHmac("sha256", getSecret())
    .update(payload)
    .digest("hex");
}

/**
 * Signed token format:
 *   role:version:expiresAtMs:nonce:hmacSignature
 */
export function createSessionToken(
  role: "class" | "admin",
  options: { version: number; durationMins: number }
): { token: string; expiresAtMs: number; maxAgeSecs: number } {
  const safeMins = Math.max(5, Math.min(options.durationMins, 60 * 24 * 7));
  const maxAgeSecs = safeMins * 60;
  const expiresAtMs = Date.now() + maxAgeSecs * 1000;
  const nonce = crypto.randomBytes(6).toString("hex");
  const payload = `${role}:${options.version}:${expiresAtMs}:${nonce}`;
  const sig = signPayload(payload);
  return {
    token: `${payload}:${sig}`,
    expiresAtMs,
    maxAgeSecs,
  };
}

export function parseAndVerifyToken(
  token: string | undefined,
  expectedRole: "class" | "admin"
): { valid: boolean; version: number; expiresAtMs: number } {
  if (!token) return { valid: false, version: 0, expiresAtMs: 0 };
  const parts = token.split(":");
  if (parts.length !== 5) return { valid: false, version: 0, expiresAtMs: 0 };

  const [role, versionStr, expiresStr, nonce, providedSig] = parts;
  if (role !== expectedRole) return { valid: false, version: 0, expiresAtMs: 0 };

  const version = Number(versionStr);
  const expiresAtMs = Number(expiresStr);
  if (!Number.isFinite(version) || !Number.isFinite(expiresAtMs)) {
    return { valid: false, version: 0, expiresAtMs: 0 };
  }

  if (Date.now() > expiresAtMs) {
    return { valid: false, version: 0, expiresAtMs: 0 };
  }

  const expectedSig = signPayload(`${role}:${versionStr}:${expiresStr}:${nonce}`);
  const a = Buffer.from(providedSig, "utf8");
  const b = Buffer.from(expectedSig, "utf8");
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return { valid: false, version: 0, expiresAtMs: 0 };
  }

  return { valid: true, version, expiresAtMs };
}

export function safeComparePasscode(input: string, expected: string): boolean {
  const a = Buffer.from(input.trim(), "utf8");
  const b = Buffer.from(expected.trim(), "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export async function getClassSessionInfo(): Promise<{
  authenticated: boolean;
  expiresAtMs: number | null;
}> {
  const cookieStore = await cookies();
  const token = cookieStore.get(CLASS_COOKIE_NAME)?.value;
  const parsed = parseAndVerifyToken(token, "class");
  if (!parsed.valid) {
    return { authenticated: false, expiresAtMs: null };
  }

  const config = await getAccessConfig();
  if (parsed.version !== config.sessionVersion) {
    return { authenticated: false, expiresAtMs: null };
  }

  return { authenticated: true, expiresAtMs: parsed.expiresAtMs };
}

export async function isClassAuthenticated(): Promise<boolean> {
  const info = await getClassSessionInfo();
  return info.authenticated;
}

export async function isAdminAuthenticated(): Promise<boolean> {
  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_COOKIE_NAME)?.value;
  const parsed = parseAndVerifyToken(token, "admin");
  return parsed.valid;
}

export function getAdminSessionDurationMins(): number {
  return Number.isFinite(ADMIN_SESSION_MINS) && ADMIN_SESSION_MINS >= 10
    ? ADMIN_SESSION_MINS
    : 60;
}

export function generateReadablePasscode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let suffix = "";
  for (let i = 0; i < 4; i++) {
    suffix += chars[crypto.randomInt(0, chars.length)];
  }
  return `BSIT-${suffix}`;
}
