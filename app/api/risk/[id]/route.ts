import { NextResponse } from "next/server";
import { analyzeCompetition } from "@/lib/risk";
import { db } from "@/lib/server/db";
import { requirePermission } from "@/lib/server/guard";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const g = await requirePermission("risk:view", `GET /api/risk/${id}`);
  if (g.error) return g.error;
  const s = db();
  const comp = s.competitions.find((c) => c.id === id);
  if (!comp) return NextResponse.json({ error: "Topilmadi" }, { status: 404 });
  return NextResponse.json(analyzeCompetition({ competition: comp, candidates: s.candidates.filter((c) => c.competitionId === id), audit: s.audit, declarations: s.declarations, evaluators: s.evaluators }));
}
