import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { appendAudit, db } from "@/lib/server/db";
import { badRequest, requirePermission } from "@/lib/server/guard";

const Body = z.object({ text: z.string().trim().min(20).max(2000) });

export async function POST(req: NextRequest) {
  const g = await requirePermission("appeal:submit", "POST /api/appeals");
  if (g.error) return g.error;
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return badRequest(parsed.error.flatten());
  const cand = db().candidates.find((c) => c.id === g.user.candidateId);
  if (!cand) return NextResponse.json({ error: "Topilmadi" }, { status: 404 });
  if (cand.appeals.some((a) => a.status === "Yuborildi" || a.status === "Ko‘rib chiqilmoqda")) return NextResponse.json({ error: "Ko‘rib chiqilayotgan apellyatsiya mavjud" }, { status: 409 });
  const ap = { id: `AP-${String(Date.now()).slice(-5)}`, submittedAt: new Date().toISOString(), text: parsed.data.text, status: "Yuborildi" as const };
  cand.appeals.push(ap);
  appendAudit({ ts: ap.submittedAt, actorId: g.user.id, actorName: g.user.fullName, role: "candidate", action: "APPEAL_SUBMITTED", competitionId: cand.competitionId, candidateId: cand.id, newValue: ap.id });
  return NextResponse.json(ap, { status: 201 });
}
