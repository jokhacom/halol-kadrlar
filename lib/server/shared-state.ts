import "server-only";
import { Pool } from "pg";

/**
 * Shared app state in Supabase (one JSON row, optimistic versioning).
 * Preferred: POSTGRES_URL (set automatically by the Vercel ↔ Supabase integration):
 * the table is created on first use, nothing to do by hand.
 * Fallback: SUPABASE_URL + SUPABASE_SECRET_KEY (or SUPABASE_SERVICE_ROLE_KEY) over the REST API,
 * which needs the hk_state table created once in the SQL editor.
 * Without any of these the site keeps working in browser-only demo mode.
 */
const ROW = "main";
const TABLE = "hk_state";

function cfg() {
  const url = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim().replace(/\/+$/, "");
  const key = (process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
  return url && key ? { url, key } : null;
}

const pgUrl = () => (process.env.POSTGRES_URL || process.env.POSTGRES_PRISMA_URL || process.env.POSTGRES_URL_NON_POOLING || process.env.DATABASE_URL || "").trim();

export const sharedConfigured = () => !!pgUrl() || !!cfg();

/* ───── Postgres (direct) ───── */
const g = globalThis as unknown as { __hkPool?: Pool; __hkTableReady?: Promise<void> };

function pool(): Pool {
  if (!g.__hkPool) {
    // Build the config by hand: Supabase URLs carry sslmode/pgbouncer/supa params that node-postgres may misread.
    const u = new URL(pgUrl());
    g.__hkPool = new Pool({
      host: u.hostname, port: Number(u.port || 5432), user: decodeURIComponent(u.username), password: decodeURIComponent(u.password),
      database: decodeURIComponent(u.pathname.replace(/^\//, "")) || "postgres",
      ssl: /localhost|127\.0\.0\.1/.test(u.hostname) ? false : { rejectUnauthorized: false },
      max: 2, idleTimeoutMillis: 10_000, connectionTimeoutMillis: 10_000,
    });
  }
  return g.__hkPool;
}

// Simple-protocol queries only (values are escaped literals): works through Supabase's transaction pooler.
async function q<T = Record<string, unknown>>(sql: string): Promise<T[]> {
  const res = await pool().query(sql);
  return res.rows as T[];
}
const lit = (v: string) => `'${v.replace(/'/g, "''")}'`;

function ensureTable(): Promise<void> {
  if (!g.__hkTableReady) {
    g.__hkTableReady = q(`create table if not exists public.${TABLE} (
      id text primary key, version bigint not null default 0, data jsonb not null, updated_at timestamptz not null default now());
      alter table public.${TABLE} enable row level security;`).then(() => undefined).catch((e) => { g.__hkTableReady = undefined; throw e; });
  }
  return g.__hkTableReady;
}

async function pgSafe<T>(fn: () => Promise<T>): Promise<T> {
  try { await ensureTable(); return await fn(); }
  catch (e) { throw new SharedError(`База данных недоступна: ${e instanceof Error ? e.message : String(e)}`.slice(0, 300), 502); }
}

function headers(key: string, extra: Record<string, string> = {}) {
  // New keys (sb_secret_…) go only in `apikey`; legacy JWT keys also need the Bearer header.
  const h: Record<string, string> = { apikey: key, "Content-Type": "application/json", ...extra };
  if (key.startsWith("eyJ")) h.Authorization = `Bearer ${key}`;
  return h;
}

export class SharedError extends Error {
  constructor(message: string, public status = 500) { super(message); }
}

async function call(path: string, init: RequestInit & { extra?: Record<string, string> } = {}) {
  const c = cfg();
  if (!c) throw new SharedError("not configured", 503);
  const res = await fetch(`${c.url}/rest/v1/${path}`, { ...init, headers: headers(c.key, init.extra), cache: "no-store" });
  const text = await res.text();
  if (!res.ok) {
    let msg = text.slice(0, 300);
    if (res.status === 404 || /relation .* does not exist|Could not find the table/i.test(text)) msg = "Таблица hk_state не найдена: выполните SQL из инструкции в Supabase → SQL Editor.";
    else if (res.status === 401 || res.status === 403) msg = "Supabase не принял ключ: проверьте SUPABASE_SECRET_KEY в Vercel.";
    throw new SharedError(msg, 502);
  }
  return text ? JSON.parse(text) : null;
}

export interface SharedRow { version: number; data: unknown | null }

export async function readVersion(): Promise<number> {
  if (pgUrl()) return pgSafe(async () => Number((await q<{ version: string }>(`select version from public.${TABLE} where id = ${lit(ROW)}`))[0]?.version ?? 0));
  const rows = (await call(`${TABLE}?id=eq.${ROW}&select=version`)) as { version: number }[];
  return rows[0]?.version ?? 0;
}

export async function readRow(): Promise<SharedRow> {
  if (pgUrl()) return pgSafe(async () => {
    const r = (await q<{ version: string; data: unknown }>(`select version, data from public.${TABLE} where id = ${lit(ROW)}`))[0];
    return r ? { version: Number(r.version), data: r.data } : { version: 0, data: null };
  });
  const rows = (await call(`${TABLE}?id=eq.${ROW}&select=version,data`)) as { version: number; data: unknown }[];
  return rows[0] ? { version: Number(rows[0].version), data: rows[0].data } : { version: 0, data: null };
}

/** Compare-and-set: writes only if the stored version is still `expected`. Returns the new version, or null on conflict. */
export async function writeRow(expected: number, data: unknown): Promise<number | null> {
  const next = expected + 1;
  const updated_at = new Date().toISOString();
  if (pgUrl()) return pgSafe(async () => {
    const json = lit(JSON.stringify(data));
    const rows = expected === 0
      ? await q(`insert into public.${TABLE} (id, version, data, updated_at) values (${lit(ROW)}, ${next}, ${json}::jsonb, now()) on conflict (id) do nothing returning version`)
      : await q(`update public.${TABLE} set version = ${next}, data = ${json}::jsonb, updated_at = now() where id = ${lit(ROW)} and version = ${Math.trunc(expected)} returning version`);
    return rows.length ? next : null;
  });
  if (expected === 0) {
    const c = cfg();
    if (!c) throw new SharedError("not configured", 503);
    const res = await fetch(`${c.url}/rest/v1/${TABLE}`, {
      method: "POST", cache: "no-store",
      headers: headers(c.key, { Prefer: "return=minimal" }),
      body: JSON.stringify({ id: ROW, version: next, data, updated_at }),
    });
    if (res.status === 409) return null;
    if (!res.ok) {
      const t = await res.text();
      if (/does not exist|Could not find the table/i.test(t) || res.status === 404) throw new SharedError("Таблица hk_state не найдена: выполните SQL из инструкции в Supabase → SQL Editor.", 502);
      throw new SharedError(t.slice(0, 300), 502);
    }
    return next;
  }
  const rows = (await call(`${TABLE}?id=eq.${ROW}&version=eq.${expected}&select=version`, {
    method: "PATCH", body: JSON.stringify({ version: next, data, updated_at }), extra: { Prefer: "return=representation" },
  })) as { version: number }[];
  return rows.length ? next : null;
}

/* ───── private row: candidate names, contacts and password hashes (never sent to browsers as is) ───── */
const PII_ROW = "pii";

export async function readPrivate<T>(): Promise<T | null> {
  if (pgUrl()) return pgSafe(async () => ((await q<{ data: T }>(`select data from public.${TABLE} where id = ${lit(PII_ROW)}`))[0]?.data ?? null));
  const rows = (await call(`${TABLE}?id=eq.${PII_ROW}&select=data`)) as { data: T }[];
  return rows[0]?.data ?? null;
}

/** Upsert, no versioning: entries are merged per user / per code (Postgres), so parallel writers keep each other's entries. */
export async function writePrivate(data: unknown): Promise<void> {
  if (pgUrl()) {
    await pgSafe(() => q(`insert into public.${TABLE} (id, version, data, updated_at) values (${lit(PII_ROW)}, 0, ${lit(JSON.stringify(data))}::jsonb, now())
      on conflict (id) do update set data = jsonb_build_object(
        'users', coalesce(${TABLE}.data->'users', '{}'::jsonb) || coalesce(excluded.data->'users', '{}'::jsonb),
        'cands', coalesce(${TABLE}.data->'cands', '{}'::jsonb) || coalesce(excluded.data->'cands', '{}'::jsonb)), updated_at = now()`));
    return;
  }
  await call(`${TABLE}?on_conflict=id`, { method: "POST", body: JSON.stringify({ id: PII_ROW, version: 0, data, updated_at: new Date().toISOString() }), extra: { Prefer: "resolution=merge-duplicates,return=minimal" } });
}
