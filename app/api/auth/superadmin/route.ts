import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { clearFailures, rateLimited, recordFailure } from "@/lib/server/auth";
import { clean, cfg, COOKIE, same, sign, superadminFromCookie, TTL_MS } from "@/lib/server/superadmin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Is this browser logged in as the superadmin? `configured` says whether the server sees both env vars (no values are revealed). */
export async function GET() {
  const configured = { configured: !!cfg(), emailSet: !!clean(process.env.SUPERADMIN_EMAIL), passwordSet: !!clean(process.env.SUPERADMIN_PASSWORD) };
  return NextResponse.json({ superadmin: await superadminFromCookie(), ...configured });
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
