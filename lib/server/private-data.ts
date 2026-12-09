import "server-only";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";

/**
 * Candidate identity never leaves the server before the results are revealed.
 *
 * The shared state row is public to every browser of the site, so names, phones, e-mails and
 * password hashes are cut out of it on every write and kept in a separate private row ("pii").
 * What a browser receives:
 * - everyone: sealed candidates without name/surname/contact, candidate accounts without name/phone/e-mail,
 *   no password hashes at all;
 * - after the contest is revealed: the candidate names again (the results table shows them);
 * - the logged-in user (signed cookie): their own name and contacts, and their own application.
 * The admin sends the interview invitation through /api/contact, which returns the SMS/e-mail link by code.
 */

export interface UserPii { fullName?: string; phone?: string; email?: string; hash?: string }
export interface CandPii { fullName?: string; surname?: string; contact?: string; userId?: string }
export interface Pii { users: Record<string, UserPii>; cands: Record<string, CandPii> }
export const emptyPii = (): Pii => ({ users: {}, cands: {} });

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => !!v && typeof v === "object" && !Array.isArray(v);
const str = (v: unknown) => (typeof v === "string" && v.trim() ? v : undefined);

function usersOf(d: Obj): Obj[] { const data = d.data; return isObj(data) && Array.isArray(data.users) ? (data.users as Obj[]) : []; }
function sealedCands(d: Obj): Obj[] { const s = d.sealed; return isObj(s) && Array.isArray(s.candidates) ? (s.candidates as Obj[]) : []; }

/**
 * Takes a state a browser sent: moves every identity field it carries into `pii` (a field the browser sent
 * empty keeps the value already stored) and returns the state with those fields emptied.
 */
export function absorb(state: Obj, pii: Pii): Obj {
  const out = structuredClone(state);
  for (const u of usersOf(out)) {
    const id = String(u.id ?? "");
    if (!id) continue;
    const p = (pii.users[id] ??= {});
    if (str(u.localPasswordHash)) p.hash = u.localPasswordHash as string;
    delete u.localPasswordHash;
    if (u.role === "candidate") {
      if (str(u.fullName)) p.fullName = u.fullName as string;
      if (str(u.phone)) p.phone = u.phone as string;
      if (str(u.email)) p.email = u.email as string;
      u.fullName = ""; delete u.phone; delete u.email;
    }
  }
  for (const c of sealedCands(out)) {
    const code = String(c.code ?? "");
    if (!code) continue;
    const p = (pii.cands[code] ??= {});
    if (str(c.fullName)) p.fullName = c.fullName as string;
    if (str(c.surname)) p.surname = c.surname as string;
    if (str(c.contact)) p.contact = c.contact as string;
    if (str(c.userId)) p.userId = c.userId as string;
    c.fullName = ""; c.surname = ""; delete c.contact; delete c.coiSurname; delete c.contactVia;
  }
  return out;
}

const stem = (s: string) => s.trim().toLowerCase().replace(/(ova|ov|eva|ev|a)$/, "");

/** What one browser may see: the stored (already stripped) state plus what that viewer is allowed to know. */
export function viewFor(stored: Obj, pii: Pii, viewerId: string | null): Obj {
  const out = structuredClone(stored);
  // Old rows written before this change still carry the fields inline: never pass them on.
  const clean = absorb(out, structuredClone(pii));
  const sealed = isObj(clean.sealed) ? clean.sealed : null;
  const revealed = sealed?.stage === "revealed";
  const members = sealed && Array.isArray(sealed.members) ? (sealed.members as Obj[]) : [];
  const full = (code: string): CandPii => ({ ...(pii.cands[code] ?? {}), ...inlineCand(stored, code) });
  for (const c of sealedCands(clean)) {
    const code = String(c.code ?? "");
    const p = full(code);
    // Conflict-of-interest by surname is computed here, so the browser never needs the surname itself.
    if (p.surname) c.coiSurname = members.filter((m) => str(m.surname) && stem(String(m.surname)) === stem(p.surname!)).map((m) => String(m.id));
    if (p.contact) c.contactVia = p.contact.includes("@") ? "e-mail" : "SMS";
    // Names come back only for a revealed contest, and only for applications the committee actually scored.
    const scored = sealed && Array.isArray(sealed.seals) && (sealed.seals as Obj[]).some((x) => x.code === code);
    if (revealed && scored && p.fullName) c.fullName = p.fullName;
    if (viewerId && p.userId === viewerId) Object.assign(c, { fullName: p.fullName ?? "", surname: p.surname ?? "", ...(p.contact ? { contact: p.contact } : {}) });
  }
  if (viewerId) for (const u of usersOf(clean)) if (u.id === viewerId) {
    const p = { ...(pii.users[viewerId] ?? {}), ...inlineUser(stored, viewerId) };
    if (p.fullName) u.fullName = p.fullName;
    if (p.phone) u.phone = p.phone;
    if (p.email) u.email = p.email;
  }
  return clean;
}

function inlineCand(stored: Obj, code: string): CandPii {
  const c = sealedCands(stored).find((x) => x.code === code);
  return c ? Object.fromEntries(Object.entries({ fullName: str(c.fullName), surname: str(c.surname), contact: str(c.contact), userId: str(c.userId) }).filter(([, v]) => v)) : {};
}
function inlineUser(stored: Obj, id: string): UserPii {
  const u = usersOf(stored).find((x) => x.id === id);
  return u ? Object.fromEntries(Object.entries({ fullName: u.role === "candidate" ? str(u.fullName) : undefined, phone: str(u.phone), email: str(u.email), hash: str(u.localPasswordHash) }).filter(([, v]) => v)) : {};
}

/** Full record (stored row + private row), for the server's own checks. */
export function userRecord(stored: Obj, pii: Pii, id: string): (Obj & UserPii) | null {
  const u = usersOf(stored).find((x) => x.id === id);
  return u ? { ...u, ...(pii.users[id] ?? {}), ...inlineUser(stored, id) } : null;
}
export function candRecord(stored: Obj, pii: Pii, code: string): (Obj & CandPii) | null {
  const c = sealedCands(stored).find((x) => x.code === code);
  return c ? { ...c, ...(pii.cands[code] ?? {}), ...inlineCand(stored, code) } : null;
}
export const findUserByLogin = (stored: Obj, login: string) => usersOf(stored).find((u) => u.username === login);

/* ───── signed login cookie for ordinary accounts ───── */
export const USER_COOKIE = "hk_u";
export const USER_TTL_MS = 12 * 60 * 60 * 1000;
const secret = () => createHash("sha256").update(`hk-u:${process.env.POSTGRES_URL ?? process.env.DATABASE_URL ?? process.env.SUPABASE_SECRET_KEY ?? ""}:${process.env.SESSION_SECRET ?? ""}`).digest();
const mac = (payload: string) => createHmac("sha256", secret()).update(payload).digest("base64url");

export function signUser(uid: string): string {
  const payload = Buffer.from(JSON.stringify({ uid, exp: Date.now() + USER_TTL_MS })).toString("base64url");
  return `${payload}.${mac(payload)}`;
}
export function readUser(raw: string | undefined): string | null {
  if (!raw) return null;
  const [payload, sig] = raw.split(".");
  if (!payload || !sig) return null;
  const a = Buffer.from(mac(payload)); const b = Buffer.from(sig);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const { uid, exp } = JSON.parse(Buffer.from(payload, "base64url").toString());
    return typeof uid === "string" && typeof exp === "number" && exp > Date.now() ? uid : null;
  } catch { return null; }
}

/** Same hash the browser computes when it sets a password (lib/store.tsx hashLocalPassword). */
export const localHash = (username: string, password: string) => createHash("sha256").update(`hk-local:${username}:${password}`).digest("hex");
