import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { clearFailures, createSession, rateLimited, recordFailure, verifyPassword } from "@/lib/server/auth";
import { appendAudit, db } from "@/lib/server/db";
import { badRequest } from "@/lib/server/guard";

const Body = z.object({ username: z.string().trim().toLowerCase().min(1).max(40).regex(/^[a-z0-9._-]+$/), password: z.string().min(1).max(128) });

export async function POST(req: NextRequest) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return badRequest(parsed.error.flatten());
  const { username, password } = parsed.data;
  const key = `${username}|${req.headers.get("x-forwarded-for") ?? "local"}`;
  if (rateLimited(key)) return NextResponse.json({ error: "Juda ko‘p urinish. 15 daqiqadan keyin qayta urining." }, { status: 429 });
  const s = db();
  const user = s.users.find((u) => u.username === username && u.active);
  // verify even when the user is unknown to keep timing uniform
  const ok = verifyPassword(password, user ? s.passwordHashes[user.id] : s.passwordHashes[s.users[0].id]) && !!user;
  if (!ok || !user) {
    recordFailure(key);
    return NextResponse.json({ error: "Login yoki parol noto‘g‘ri" }, { status: 401 });
  }
  clearFailures(key);
  await createSession(user.id);
  appendAudit({ ts: new Date().toISOString(), actorId: user.id, actorName: user.fullName, role: user.role, action: "LOGIN", newValue: "server" });
  return NextResponse.json({ user: { id: user.id, fullName: user.fullName, role: user.role } });
}
