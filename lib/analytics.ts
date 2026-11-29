import type { DemoDataset } from "./data";
import type { Alert, RiskLevel, RiskResult } from "./risk";
import { interviewMean, round1 } from "./scoring";
import type { CaseStatus } from "./types";

const MONTHS = ["Yan", "Fev", "Mar", "Apr", "May", "Iyun", "Iyul", "Avg", "Sen", "Okt", "Noy", "Dek"];
const empty = () => ({ past: 0, orta: 0, yuqori: 0, kritik: 0 } as Record<RiskLevel, number>);

export type AlertReviewStatus = CaseStatus | "Ko‘rib chiqilmagan";

export function alertReviewStatus(a: Alert, d: DemoDataset): AlertReviewStatus {
  return d.cases.find((c) => c.alertKey === a.key)?.status ?? "Ko‘rib chiqilmagan";
}

export function computeAnalytics(d: DemoDataset, alerts: Alert[], results: Record<string, RiskResult>) {
  const compIds = new Set(d.competitions.map((c) => c.id));
  const cands = d.candidates.filter((c) => compIds.has(c.competitionId));

  const months = new Map<string, Record<RiskLevel, number>>();
  for (let m = 0; m < 11; m++) months.set(MONTHS[m], empty());
  for (const a of alerts) {
    const m = MONTHS[new Date(a.createdAt).getUTCMonth()];
    if (!months.has(m)) months.set(m, empty());
    months.get(m)![a.level]++;
  }
  const trend = [...months.entries()].map(([month, v]) => ({ month, ...v }));

  const byOrg = d.organizations.map((o) => {
    const v = empty();
    for (const a of alerts) if (d.competitions.find((c) => c.id === a.competitionId)?.orgId === o.id) v[a.level]++;
    return { org: o.name.replace(/\s*\(.*\)/, "").replace("boshqarmasi", "boshq.").slice(0, 26), orgId: o.id, ...v };
  });

  const stages = ["Mezonlarni belgilash", "Baholash", "Suhbat", "Yakuniy natija", "Reyting"];
  const byStage = stages.map((s) => {
    const v = empty();
    for (const a of alerts) for (const i of a.indicators) if (i.stage === s) v[a.level]++;
    return { stage: s, ...v };
  });

  const flaggedIds = new Set(alerts.filter((a) => a.rule === "R1").flatMap((a) => a.indicators.map((i) => i.candidateId)));
  const scatterAll = cands
    .filter((c) => c.test != null && c.practical != null && c.interviews.length)
    .map((c) => ({ id: c.id, x: round1((c.test! + c.practical!) / 2), y: round1(interviewMean(c)!) }));
  const scatter = { normal: scatterAll.filter((p) => !flaggedIds.has(p.id)), flagged: scatterAll.filter((p) => flaggedIds.has(p.id)) };

  const evalDev = d.evaluators.map((e) => {
    const devs: number[] = [];
    for (const c of cands) {
      const mine = c.interviews.find((i) => i.evaluatorId === e.id);
      const others = c.interviews.filter((i) => i.evaluatorId !== e.id);
      if (!mine || others.length < 1) continue;
      devs.push(Math.abs(mine.score - others.reduce((s, i) => s + i.score, 0) / others.length));
    }
    const mad = devs.length ? round1(devs.reduce((a, b) => a + b, 0) / devs.length) : 0;
    const big = devs.filter((x) => x >= 20).length;
    return { id: e.id, name: e.fullName.split(" ").map((p, i) => (i === 0 ? p[0] + "." : p)).join(" "), full: e.fullName, mad, big, n: devs.length };
  });

  const reviewOrder: AlertReviewStatus[] = ["Ko‘rib chiqilmagan", "Yangi", "Tekshirilmoqda", "Izoh so‘ralgan", "Qo‘shimcha tekshiruvga yuborildi", "Xavf tasdiqlanmadi", "Yakunlandi"];
  const reviewColors = ["#94a3b8", "#2a78d6", "#eda100", "#eb6834", "#e34948", "#1baf7a", "#6250d6"];
  const review = reviewOrder.map((s, i) => ({ name: s, value: alerts.filter((a) => alertReviewStatus(a, d) === s).length, color: reviewColors[i] })).filter((x) => x.value > 0);

  const riskyComps = new Set(alerts.map((a) => a.competitionId));
  const highComps = Object.values(results).filter((r) => r.score >= 60 && compIds.has(r.competitionId));
  const kpi = {
    competitions: d.competitions.length,
    screened: cands.filter((c) => c.test != null).length,
    riskyCompetitions: riskyComps.size,
    highRisk: highComps.length,
    inReview: d.cases.filter((c) => ["Yangi", "Tekshirilmoqda", "Izoh so‘ralgan", "Qo‘shimcha tekshiruvga yuborildi"].includes(c.status)).length,
    closed: d.cases.filter((c) => c.status === "Yakunlandi" || c.status === "Xavf tasdiqlanmadi").length,
    alerts: alerts.length,
  };
  return { trend, byOrg, byStage, scatter, evalDev, review, kpi };
}
