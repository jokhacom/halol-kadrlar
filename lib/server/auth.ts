import "server-only";
import { createHash, createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import type { User } from "../types";
import { db } from "./db";

// On serverless hosts (e.g. Vercel) each instance must share the same secret, otherwise a
// session signed by one instance is rejected by another. Set SESSION_SECRET in production;
// the fallback is a fixed demo value so the prototype works with zero configuration.
const SECRET = process.env.SESSION_SECRET || createHash("sha256").update("halol-kadrlar-demo-session").digest("hex");
const COOKIE = "hk_session";
const TTL_MS = 8 * 60 * 60 * 1000;
const SCRYPT = { N: 16384, r: 8, p: 1 } as const;

export function hashPassword(password: string, salt = randomBytes(16).toString("hex")): string {
  const key = scryptSync(password, salt, 64, SCRYPT).toString("hex");
  return ["scrypt", salt, key].join("$");
}

export function verifyPassword(password: string, stored: string): boolean {
  const [alg, salt, key] = stored.split("$");
  if (alg !== "scrypt" || !salt || !key) return false;
  const candidate = scryptSync(password, salt, 64, SCRYPT);
  const expected = Buffer.from(key, "hex");
  return candidate.length === expected.length && timingSafeEqual(candidate, expected);
}

function sign(payload: string) {
  return createHmac("sha256", SECRET).update(payload).digest("base64url");
}

export async function createSession(userId: string) {
  const payload = Buffer.from(JSON.stringify({ uid: userId, exp: Date.now() + TTL_MS })).toString("base64url");
  const jar = await cookies();
  jar.set(COOKIE, `${payload}.${sign(payload)}`, {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: TTL_MS / 1000,
  });
}

export async function endSession() {
  const jar = await cookies();
  jar.set(COOKIE, "", { httpOnly: true, sameSite: "strict", path: "/", maxAge: 0 });
}

export async function currentUser(): Promise<User | null> {
  const raw = (await cookies()).get(COOKIE)?.value;
  if (!raw) return null;
  const [payload, sig] = raw.split(".");
  if (!payload || !sig) return null;
  const expected = sign(payload);
  if (expected.length !== sig.length || !timingSafeEqual(Buffer.from(expected), Buffer.from(sig))) return null;
  try {
    const { uid, exp } = JSON.parse(Buffer.from(payload, "base64url").toString());
    if (typeof exp !== "number" || exp < Date.now()) return null;
    const u = db().users.find((x) => x.id === uid);
    return u && u.active ? u : null;
  } catch {
    return null;
  }
}

// Fixed-window limiter for login attempts: 5 failures -> 15 minute lockout per key
const attempts = new Map<string, { n: number; until: number }>();
export function rateLimited(key: string): boolean {
  const a = attempts.get(key);
  return !!a && a.n >= 5 && a.until > Date.now();
}
export function recordFailure(key: string) {
  const a = attempts.get(key);
  if (!a || a.until < Date.now()) attempts.set(key, { n: 1, until: Date.now() + 15 * 60 * 1000 });
  else a.n++;
}
export function clearFailures(key: string) {
  attempts.set(key, { n: 0, until: 0 });
}
