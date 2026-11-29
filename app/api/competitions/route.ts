import { NextResponse } from "next/server";
import { can } from "@/lib/rbac";
import { db } from "@/lib/server/db";
import { requirePermission } from "@/lib/server/guard";

export async function GET() {
  const g = await requirePermission("competitions:view", "GET /api/competitions");
  if (g.error) return g.error;
  const all = db().competitions;
  const list = can(g.user.role, "competitions:view_all") ? all : all.filter((c) => g.user.evaluatorId && c.committee.includes(g.user.evaluatorId));
  return NextResponse.json(list);
}
