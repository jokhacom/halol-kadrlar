import "server-only";
import { NextResponse } from "next/server";
import { can, type Permission } from "../rbac";
import type { User } from "../types";
import { currentUser } from "./auth";
import { logAccess } from "./db";

export type Guarded = { user: User; error?: never } | { user?: never; error: NextResponse };

/** Server-side RBAC: every protected API route calls this before touching data. */
export async function requirePermission(perm: Permission, resource: string): Promise<Guarded> {
  const user = await currentUser();
  if (!user) return { error: NextResponse.json({ error: "Autentifikatsiya talab etiladi" }, { status: 401 }) };
  const allowed = can(user.role, perm);
  logAccess(user.id, user.role, resource, allowed);
  if (!allowed) return { error: NextResponse.json({ error: "Ruxsat yo‘q" }, { status: 403 }) };
  return { user };
}

export function badRequest(issues: unknown) {
  return NextResponse.json({ error: "Noto‘g‘ri ma'lumot", issues }, { status: 400 });
}
