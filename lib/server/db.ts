import "server-only";
import { chainAudit, generateDemoData, type DemoDataset } from "../data";
import type { AccessLog, AuditEntry, Role } from "../types";
import { hashPassword } from "./auth";

/**
 * Prototype persistence layer.
 * An in-memory store seeded with fictional demo data. prisma/schema.prisma mirrors
 * these entities; replacing this module with a Prisma repository enables PostgreSQL
 * persistence without changing the route handlers.
 */
interface ServerState extends DemoDataset {
  passwordHashes: Record<string, string>;
  accessLogs: AccessLog[];
}

const g = globalThis as unknown as { __hkdb?: ServerState };

export function db(): ServerState {
  if (!g.__hkdb) {
    const data = generateDemoData();
    const demoPassword = process.env.DEMO_PASSWORD || "Demo2026!";
    g.__hkdb = {
      ...data,
      passwordHashes: Object.fromEntries(data.users.map((u) => [u.id, hashPassword(demoPassword)])),
      accessLogs: [],
    };
  }
  return g.__hkdb;
}

/** Append-only: entries are chained by hash and frozen; there is no update or remove API. */
export function appendAudit(entry: Omit<AuditEntry, "id" | "seq" | "prevHash" | "hash">) {
  const s = db();
  const last = s.audit[s.audit.length - 1];
  const [chained] = chainAudit([entry], (last?.seq ?? 0) + 1, last?.hash ?? "GENESIS");
  s.audit.push(Object.freeze(chained) as AuditEntry);
  return chained;
}

export function logAccess(userId: string, role: Role, resource: string, allowed: boolean) {
  const s = db();
  s.accessLogs.unshift({ id: `AL-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, ts: new Date().toISOString(), userId, role, resource, allowed });
  if (s.accessLogs.length > 2000) s.accessLogs.length = 2000;
}
