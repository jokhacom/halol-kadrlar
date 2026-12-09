import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { clearFailures, rateLimited, recordFailure } from "@/lib/server/auth";
import { emptyPii, findUserByLogin, localHash, readUser, signUser, USER_COOKIE, USER_TTL_MS, userRecord, type Pii } from "@/lib/server/private-data";
import { readPrivate, readRow, sharedConfigured } from "@/lib/server/shared-state";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Login for accounts of the live site. Password hashes are kept only on the server (private row),
 * so the browser can no longer check a password itself: it asks here and gets a signed cookie.
 */
export async function GET() {
  return NextResponse.json({ uid: readUser((await cookies()).get(USER_COOKIE)?.value) });
}

/** {username, password, check?} → 200 {uid} (+ cookie unless `check`), 401, or 404 when the account is not saved yet. */
export async function POST(req: NextRequest) {
  if (!sharedConfigured()) return NextResponse.json({ error: "not configured" }, { status: 503 });
  const body = (await req.json().catch(() => null)) as { username?: unknown; password?: unknown; check?: unknown } | null;
  const username = typeof body?.username === "string" ? body.username.trim().toLowerCase() : "";
  const password = typeof body?.password === "string" ? body.password : "";
  if (!username || !password || password.length > 128) return NextResponse.json({ error: "bad request" }, { status: 400 });
  const rl = `local|${username}|${req.headers.get("x-forwarded-for") ?? "local"}`;
  if (rateLimited(rl)) return NextResponse.json({ error: "Juda ko‘p urinish. 15 daqiqadan keyin qayta urining." }, { status: 429 });
  const row = await readRow();
  const stored = (row.data ?? {}) as Record<string, unknown>;
  const u = findUserByLogin(stored, username);
  if (!u) return NextResponse.json({ error: "not found" }, { status: 404 });
  const pii: Pii = { ...emptyPii(), ...((await readPrivate<Pii>()) ?? {}) };
  const rec = userRecord(stored, pii, String(u.id));
  if (!rec?.active || !rec.hash || rec.hash !== localHash(String(u.username), password)) {
    recordFailure(rl);
    return NextResponse.json({ error: "Login yoki parol noto‘g‘ri." }, { status: 401 });
  }
  clearFailures(rl);
  if (!body?.check) (await cookies()).set(USER_COOKIE, signUser(String(u.id)), { httpOnly: true, sameSite: "strict", secure: process.env.NODE_ENV === "production", path: "/", maxAge: USER_TTL_MS / 1000 });
  return NextResponse.json({ uid: u.id });
}

export async function DELETE() {
  (await cookies()).set(USER_COOKIE, "", { httpOnly: true, sameSite: "strict", path: "/", maxAge: 0 });
  return NextResponse.json({ ok: true });
}
