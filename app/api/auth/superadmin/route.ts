import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { clearFailures, rateLimited, recordFailure } from "@/lib/server/auth";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * The one superadministrator. E-mail and password live only in the server's environment
 * (SUPERADMIN_EMAIL, SUPERADMIN_PASSWORD in Vercel), never in the public code or the shared database.
 */
const COOKIE = "hk_sa";
const TTL_MS = 12 * 60 * 60 * 1000;
// Tolerate what people paste into the Vercel form: spaces, line breaks, surrounding quotes.
const clean = (v: string | undefined) => (v ?? "").trim().replace(/^(["'])(.*)\1$/s, "$2").trim();
const cfg = () => {
  const email = clean(process.env.SUPERADMIN_EMAIL).toLowerCase();
  const password = clean(process.env.SUPERADMIN_PASSWORD);
  return email && password ? { email, password } : null;
};
// The key depends on the password, so the cookie can't be forged even with the public demo SESSION_SECRET.
const key = (c: { email: string; password: string }) => createHash("sha256").update(`hk-sa:${c.email}:${c.password}:${process.env.SESSION_SECRET ?? ""}`).digest();
const sign = (c: { email: string; password: string }, payload: string) => createHmac("sha256", key(c)).update(payload).digest("base64url");
const same = (a: string, b: string) => { const x = createHash("sha256").update(a).digest(); const y = createHash("sha256").update(b).digest(); return timingSafeEqual(x, y); };

/** Is this browser logged in as the superadmin? `configured` says whether the server sees both env vars (no values are revealed). */
export async function GET() {
  const c = cfg();
  const configured = { configured: !!c, emailSet: !!clean(process.env.SUPERADMIN_EMAIL), passwordSet: !!clean(process.env.SUPERADMIN_PASSWORD) };
  const raw = (await cookies()).get(COOKIE)?.value;
  if (!c || !raw) return NextResponse.json({ superadmin: false, ...configured });
  const [payload, sig] = raw.split(".");
  if (!payload || !sig || !same(sign(c, payload), sig)) return NextResponse.json({ superadmin: false, ...configured });
  try {
    const { exp } = JSON.parse(Buffer.from(payload, "base64url").toString());
    return NextResponse.json({ superadmin: typeof exp === "number" && exp > Date.now(), ...configured });
  } catch { return NextResponse.json({ superadmin: false, ...configured }); }
}

/** {email, password} → 200 and a signed cookie, or 401. */
export async function POST(req: NextRequest) {
  const c = cfg();
  const body = (await req.json().catch(() => null)) as { email?: unknown; password?: unknown } | null;
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body?.password === "string" ? body.password.trim() : "";
  const rl = `sa|${req.headers.get("x-forwarded-for") ?? "local"}`;
  if (rateLimited(rl)) return NextResponse.json({ error: "Juda ko‘p urinish. 15 daqiqadan keyin qayta urining." }, { status: 429 });
  if (!c) return NextResponse.json({ ok: false, configured: false }, { status: 503 });
  const ok = same(email, c.email) && same(password, c.password);
  if (!ok) { recordFailure(rl); return NextResponse.json({ ok: false, configured: true, emailMatches: same(email, c.email) }, { status: 401 }); }
  clearFailures(rl);
  const payload = Buffer.from(JSON.stringify({ exp: Date.now() + TTL_MS })).toString("base64url");
  (await cookies()).set(COOKIE, `${payload}.${sign(c, payload)}`, { httpOnly: true, sameSite: "strict", secure: process.env.NODE_ENV === "production", path: "/", maxAge: TTL_MS / 1000 });
  return NextResponse.json({ ok: true });
}

export async function DELETE() {
  (await cookies()).set(COOKIE, "", { httpOnly: true, sameSite: "strict", path: "/", maxAge: 0 });
  return NextResponse.json({ ok: true });
}
