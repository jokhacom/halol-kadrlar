import { NextResponse, type NextRequest } from "next/server";
import { can, maskName } from "@/lib/rbac";
import { db } from "@/lib/server/db";
import { currentUser } from "@/lib/server/auth";
import { logAccess } from "@/lib/server/db";

/** Data minimisation per role: candidate = own record only; committee = assigned competitions;
 *  auditor = pseudonymised; admin = full personal data. */
export async function GET(req: NextRequest) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Autentifikatsiya talab etiladi" }, { status: 401 });
  const s = db();
  const compId = req.nextUrl.searchParams.get("competitionId");
  let list = s.candidates.filter((c) => !compId || c.competitionId === compId);
  if (user.role === "candidate") list = list.filter((c) => c.id === user.candidateId);
  else if (user.role === "committee") list = list.filter((c) => s.competitions.find((x) => x.id === c.competitionId)?.committee.includes(user.evaluatorId ?? ""));
  else if (!can(user.role, "candidates:view")) {
    logAccess(user.id, user.role, "GET /api/candidates", false);
    return NextResponse.json({ error: "Ruxsat yo‘q" }, { status: 403 });
  }
  logAccess(user.id, user.role, "GET /api/candidates", true);
  const pii = can(user.role, "candidates:pii") || user.role === "candidate" || user.role === "committee";
  return NextResponse.json(list.map((c) => ({
    ...c,
    fullName: pii ? c.fullName : maskName(c.fullName),
    phone: can(user.role, "candidates:pii") || user.role === "candidate" ? c.phone : undefined,
    birthYear: can(user.role, "candidates:pii") || user.role === "candidate" ? c.birthYear : undefined,
    interviews: user.role === "candidate" ? c.interviews.map(({ score }, i) => ({ evaluator: String.fromCharCode(65 + i), score })) : c.interviews,
  })));
}
