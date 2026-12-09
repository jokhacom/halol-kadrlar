import { NextResponse, type NextRequest } from "next/server";
import { cookies } from "next/headers";
import { readPrivate, readRow, readVersion, sharedConfigured, SharedError, writePrivate, writeRow } from "@/lib/server/shared-state";
import { absorb, emptyPii, readUser, USER_COOKIE, viewFor, type Pii } from "@/lib/server/private-data";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const MAX_BYTES = 4_000_000;

const viewer = async () => readUser((await cookies()).get(USER_COOKIE)?.value);
const loadPii = async (): Promise<Pii> => { const p = await readPrivate<Pii>(); return { ...emptyPii(), ...(p ?? {}) }; };

/** Names, contacts and password hashes are cut out: see lib/server/private-data.ts. */
async function shown(row: { version: number; data: unknown | null }) {
  if (!row.data || typeof row.data !== "object") return row;
  return { version: row.version, data: viewFor(row.data as Record<string, unknown>, await loadPii(), await viewer()) };
}

function fail(e: unknown) {
  const status = e instanceof SharedError ? e.status : 500;
  return NextResponse.json({ configured: true, error: e instanceof Error ? e.message : "error" }, { status });
}

/** GET /api/state?v=N → {configured, version, data?}; data is omitted when the caller already has version N. */
export async function GET(req: NextRequest) {
  if (!sharedConfigured()) return NextResponse.json({ configured: false });
  try {
    const have = Number(req.nextUrl.searchParams.get("v") ?? "-1");
    if (have >= 0) {
      const version = await readVersion();
      if (version === have) return NextResponse.json({ configured: true, version });
    }
    const row = await readRow();
    return NextResponse.json({ configured: true, ...(await shown(row)) });
  } catch (e) { return fail(e); }
}

/** POST {expected, data} → 200 {version} or 409 {version, data} (someone saved first). */
export async function POST(req: NextRequest) {
  if (!sharedConfigured()) return NextResponse.json({ configured: false }, { status: 503 });
  try {
    const raw = await req.text();
    if (raw.length > MAX_BYTES) return NextResponse.json({ error: "too large" }, { status: 413 });
    const body = JSON.parse(raw) as { expected?: unknown; data?: unknown };
    const expected = Number(body.expected);
    const d = body.data as Record<string, unknown> | null;
    if (!Number.isInteger(expected) || expected < 0 || !d || typeof d !== "object" || !d.data || !d.sealed) return NextResponse.json({ error: "bad request" }, { status: 400 });
    // Keep what this browser sent about identities in the private row; the public row gets the state without them.
    const pii = await loadPii();
    const stripped = absorb(d, pii);
    await writePrivate(pii);
    const version = await writeRow(expected, stripped);
    if (version == null) return NextResponse.json({ conflict: true, ...(await shown(await readRow())) }, { status: 409 });
    return NextResponse.json({ version });
  } catch (e) { return fail(e); }
}
