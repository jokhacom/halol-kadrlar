import { NextResponse, type NextRequest } from "next/server";
import { can } from "@/lib/rbac";
import { db } from "@/lib/server/db";
import { requirePermission } from "@/lib/server/guard";

export async function GET(req: NextRequest) {
  const g = await requirePermission("audit:view", "GET /api/audit");
  if (g.error) return g.error;
  const s = db();
  const compId = req.nextUrl.searchParams.get("competitionId");
  let list = s.audit.filter((a) => !compId || a.competitionId === compId);
  if (!can(g.user.role, "audit:view_all")) list = list.filter((a) => a.actorId === g.user.evaluatorId || a.actorId === g.user.id);
  const body: Record<string, unknown> = { entries: list.slice(-500) };
  if (can(g.user.role, "access_logs:view")) body.accessLogs = s.accessLogs.slice(0, 200);
  return NextResponse.json(body);
}
