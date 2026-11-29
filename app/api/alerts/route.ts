import { NextResponse } from "next/server";
import { alertsFrom, analyzeCompetition } from "@/lib/risk";
import { db } from "@/lib/server/db";
import { requirePermission } from "@/lib/server/guard";

export async function GET() {
  const g = await requirePermission("risk:view", "GET /api/alerts");
  if (g.error) return g.error;
  const s = db();
  const alerts = s.competitions.flatMap((comp) => {
    const r = analyzeCompetition({ competition: comp, candidates: s.candidates.filter((c) => c.competitionId === comp.id), audit: s.audit, declarations: s.declarations, evaluators: s.evaluators });
    return alertsFrom(r, comp.finalizedAt ?? comp.createdAt);
  });
  return NextResponse.json({ notice: "Demo ma'lumotlar — haqiqiy davlat statistikasi emas.", alerts });
}
