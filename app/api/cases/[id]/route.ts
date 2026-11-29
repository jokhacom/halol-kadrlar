import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { appendAudit, db } from "@/lib/server/db";
import { badRequest, requirePermission } from "@/lib/server/guard";
import { CASE_STATUSES } from "@/lib/types";

const Body = z.object({
  status: z.enum(CASE_STATUSES as [string, ...string[]]).optional(),
  note: z.string().trim().max(2000).optional(),
}).refine((b) => b.status || b.note, "status yoki note talab etiladi")
  .refine((b) => !(b.status === "Yakunlandi" || b.status === "Xavf tasdiqlanmadi") || (b.note?.length ?? 0) >= 15, "Yakuniy holat uchun kamida 15 belgilik xulosa kerak");

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const g = await requirePermission("cases:manage", `PATCH /api/cases/${id}`);
  if (g.error) return g.error;
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return badRequest(parsed.error.flatten());
  const cs = db().cases.find((c) => c.id === id);
  if (!cs) return NextResponse.json({ error: "Topilmadi" }, { status: 404 });
  const { status, note } = parsed.data;
  const ts = new Date().toISOString();
  if (status && status !== cs.status) {
    appendAudit({ ts, actorId: g.user.id, actorName: g.user.fullName, role: g.user.role, action: "CASE_STATUS_CHANGED", competitionId: cs.competitionId, caseId: id, oldValue: cs.status, newValue: status, reason: note });
    cs.status = status as typeof cs.status;
    if (status === "Yakunlandi" || status === "Xavf tasdiqlanmadi") cs.outcome = note;
  } else if (note) {
    appendAudit({ ts, actorId: g.user.id, actorName: g.user.fullName, role: g.user.role, action: "CASE_NOTE_ADDED", competitionId: cs.competitionId, caseId: id, newValue: note.slice(0, 120) });
  }
  if (note) cs.notes.push({ id: `N-${Date.now()}`, ts, author: g.user.fullName, text: note, kind: status ? "status" : "note" });
  return NextResponse.json(cs);
}
