import { NextResponse, type NextRequest } from "next/server";
import { readRow, readVersion, sharedConfigured, SharedError, writeRow } from "@/lib/server/shared-state";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const MAX_BYTES = 4_000_000;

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
    return NextResponse.json({ configured: true, ...row });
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
    const version = await writeRow(expected, d);
    if (version == null) return NextResponse.json({ conflict: true, ...(await readRow()) }, { status: 409 });
    return NextResponse.json({ version });
  } catch (e) { return fail(e); }
}
