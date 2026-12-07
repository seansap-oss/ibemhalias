import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

export const OWNER_COOKIE = "avit_owner_session";
const HOURS = 8;

function ownerSecret() {
  return process.env.AVIT_OWNER_SESSION_SECRET || process.env.ADMIN_SESSION_SECRET || "";
}

export function hashOwnerPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 32).toString("hex");
  return `${salt}:${hash}`;
}

export function checkScryptPassword(password: string, stored: string) {
  const [salt, expected] = String(stored || "").split(":");
  if (!salt || !expected || !/^[a-f0-9]{64}$/i.test(expected)) return false;
  const actual = scryptSync(password, salt, 32);
  return timingSafeEqual(actual, Buffer.from(expected, "hex"));
}

export function ownerConfigured() {
  return Boolean(ownerSecret());
}

export function checkOwnerPassword(password: string) {
  const stored = process.env.AVIT_OWNER_PASSWORD_HASH || "";
  if (!stored) return false;
  return checkScryptPassword(password, stored);
}

function sign(payload: string) {
  return createHmac("sha256", ownerSecret()).update(payload).digest("hex");
}

export function issueOwnerToken() {
  const payload = String(Date.now() + HOURS * 3600_000);
  return `${payload}.${sign(payload)}`;
}

export function validOwnerToken(token?: string) {
  if (!token || !ownerConfigured()) return false;
  const [payload, signature] = token.split(".");
  if (!/^\d{13}$/.test(payload || "") || !/^[a-f0-9]{64}$/.test(signature || "")) return false;
  if (Number(payload) < Date.now()) return false;
  return timingSafeEqual(Buffer.from(sign(payload), "hex"), Buffer.from(signature, "hex"));
}
