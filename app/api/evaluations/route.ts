import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { criteriaWeightedScore } from "@/lib/scoring";
import { appendAudit, db } from "@/lib/server/db";
import { badRequest, requirePermission } from "@/lib/server/guard";

const Body = z.object({
  competitionId: z.string().max(20),
  candidateId: z.string().max(30),
  criteriaScores: z.array(z.number().min(0).max(100)).min(1).max(10),
  comment: z.string().trim().min(10).max(1000),
  reason: z.string().trim().max(500).optional(),
});

export async function POST(req: NextRequest) {
  const g = await requirePermission("evaluate", "POST /api/evaluations");
  if (g.error) return g.error;
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return badRequest(parsed.error.flatten());
  const { competitionId, candidateId, criteriaScores, comment, reason } = parsed.data;
  const s = db();
  const comp = s.competitions.find((c) => c.id === competitionId);
  const cand = s.candidates.find((c) => c.id === candidateId && c.competitionId === competitionId);
  const evId = g.user.evaluatorId;
  if (!comp || !cand || !evId) return NextResponse.json({ error: "Topilmadi" }, { status: 404 });
  if (!comp.committee.includes(evId)) return NextResponse.json({ error: "Siz ushbu tanlov komissiyasi a'zosi emassiz" }, { status: 403 });
  if (s.declarations.some((d) => d.competitionId === competitionId && d.evaluatorId === evId && d.candidateId === candidateId && d.recused)) {
    return NextResponse.json({ error: "Manfaatlar to‘qnashuvi sababli chetlashgansiz" }, { status: 409 });
  }
  if (criteriaScores.length !== comp.interviewCriteria.length) return badRequest("Mezonlar soni mos emas");
  const existing = cand.interviews.find((i) => i.evaluatorId === evId);
  if (existing && comp.finalized && (!reason || reason.length < 10)) {
    return NextResponse.json({ error: "Yakunlangan bahoni o‘zgartirish uchun asos majburiy" }, { status: 409 });
  }
  const score = criteriaWeightedScore(criteriaScores, comp.interviewCriteria.map((c) => c.weight));
  const ts = new Date().toISOString();
  const field = `Suhbat (${g.user.fullName})`;
  if (existing) {
    appendAudit({ ts, actorId: evId, actorName: g.user.fullName, role: "committee", action: "SCORE_MODIFIED", competitionId, candidateId, field, oldValue: String(existing.score), newValue: String(score), reason: reason ?? "", afterFinalization: comp.finalized });
    Object.assign(existing, { score, criteriaScores, comment, submittedAt: ts });
  } else {
    appendAudit({ ts, actorId: evId, actorName: g.user.fullName, role: "committee", action: "EVALUATION_SUBMITTED", competitionId, candidateId, field, newValue: String(score) });
    cand.interviews.push({ evaluatorId: evId, score, criteriaScores, comment, submittedAt: ts });
  }
  return NextResponse.json({ ok: true, score });
}
