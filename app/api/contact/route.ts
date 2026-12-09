import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { candRecord, emptyPii, readUser, USER_COOKIE, userRecord, type Pii } from "@/lib/server/private-data";
import { readPrivate, readRow, sharedConfigured } from "@/lib/server/shared-state";
import { superadminFromCookie } from "@/lib/server/superadmin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * {code, text} → {href, via}: the SMS / e-mail link for the interview invitation of one application.
 * Only an administrator gets it, and only once an interview time is set. The page opens the link
 * right away and never shows the number or address.
 */
export async function POST(req: NextRequest) {
  if (!sharedConfigured()) return NextResponse.json({ error: "not configured" }, { status: 503 });
  const body = (await req.json().catch(() => null)) as { code?: unknown; text?: unknown } | null;
  const code = typeof body?.code === "string" ? body.code : "";
  const text = typeof body?.text === "string" ? body.text.slice(0, 1500) : "";
  if (!code) return NextResponse.json({ error: "bad request" }, { status: 400 });
  const row = await readRow();
  const stored = (row.data ?? {}) as Record<string, unknown>;
  const pii: Pii = { ...emptyPii(), ...((await readPrivate<Pii>()) ?? {}) };
  const uid = readUser((await cookies()).get(USER_COOKIE)?.value);
  const u = uid ? userRecord(stored, pii, uid) : null;
  const allowed = (await superadminFromCookie()) || (!!u && u.active === true && u.role === "admin");
  if (!allowed) return NextResponse.json({ error: "Faqat administrator. Qayta kiring." }, { status: 403 });
  const c = candRecord(stored, pii, code);
  if (!c) return NextResponse.json({ error: "Ariza topilmadi." }, { status: 404 });
  if (!c.interview) return NextResponse.json({ error: "Avval suhbat vaqtini belgilang." }, { status: 409 });
  if (!c.contact) return NextResponse.json({ error: "Nomzod aloqa ma'lumotini qoldirmagan." }, { status: 404 });
  const isMail = c.contact.includes("@");
  const href = isMail
    ? `mailto:${encodeURIComponent(c.contact)}?subject=${encodeURIComponent("HALOL KADRLAR")}&body=${encodeURIComponent(text)}`
    : `sms:${c.contact.replace(/[^0-9+]/g, "")}?body=${encodeURIComponent(text)}`;
  return NextResponse.json({ href, via: isMail ? "e-mail" : "SMS" });
}
