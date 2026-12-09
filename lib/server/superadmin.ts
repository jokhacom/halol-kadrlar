import "server-only";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

/**
 * The one superadministrator. E-mail and password live only in the server's environment
 * (SUPERADMIN_EMAIL, SUPERADMIN_PASSWORD in Vercel), never in the public code or the shared database.
 */
export const COOKIE = "hk_sa";
export const TTL_MS = 12 * 60 * 60 * 1000;
// Tolerate what people paste into the Vercel form: spaces, line breaks, surrounding quotes.
export const clean = (v: string | undefined) => (v ?? "").trim().replace(/^(["'])(.*)\1$/s, "$2").trim();
export const cfg = () => {
  const email = clean(process.env.SUPERADMIN_EMAIL).toLowerCase();
  const password = clean(process.env.SUPERADMIN_PASSWORD);
  return email && password ? { email, password } : null;
};
// The key depends on the password, so the cookie can't be forged even with the public demo SESSION_SECRET.
const key = (c: { email: string; password: string }) => createHash("sha256").update(`hk-sa:${c.email}:${c.password}:${process.env.SESSION_SECRET ?? ""}`).digest();
export const sign = (c: { email: string; password: string }, payload: string) => createHmac("sha256", key(c)).update(payload).digest("base64url");
export const same = (a: string, b: string) => { const x = createHash("sha256").update(a).digest(); const y = createHash("sha256").update(b).digest(); return timingSafeEqual(x, y); };

/** Does this request carry a valid superadmin cookie? */
export async function superadminFromCookie(): Promise<boolean> {
  const c = cfg();
  const raw = (await cookies()).get(COOKIE)?.value;
  if (!c || !raw) return false;
  const [payload, sig] = raw.split(".");
  if (!payload || !sig || !same(sign(c, payload), sig)) return false;
  try { const { exp } = JSON.parse(Buffer.from(payload, "base64url").toString()); return typeof exp === "number" && exp > Date.now(); } catch { return false; }
}
