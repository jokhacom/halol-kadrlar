import type { AuditEntry, COIDeclaration, Candidate, Competition, Evaluator } from "./types";
import { interviewMean, median, round1 } from "./scoring";

export type RiskLevel = "past" | "orta" | "yuqori" | "kritik";
export type RuleId = "R1" | "R2" | "R3" | "R4" | "R5" | "R6";

export const RULE_META: Record<RuleId, { title: string; short: string; category: string }> = {
  R1: { title: "Ballar o‘rtasidagi g‘ayrioddiy tafovut", short: "Ball tafovuti", category: "Ball tafovuti" },
  R2: { title: "Komissiya baholaridagi anomaliya", short: "Komissiya anomaliyasi", category: "Komissiya anomaliyasi" },
  R3: { title: "Shubhali ball o‘zgartirish", short: "Ball o‘zgartirish", category: "Ball o‘zgartirish" },
  R4: { title: "Manfaatlar to‘qnashuvi ehtimoli", short: "Manfaatlar to‘qnashuvi", category: "Manfaatlar to‘qnashuvi" },
  R5: { title: "G‘ayrioddiy tanlov naqshlari", short: "Shubhali naqsh", category: "Shubhali naqsh" },
  R6: { title: "Onlayn test yaxlitligi", short: "Test yaxlitligi", category: "Test yaxlitligi" },
};

export const RISK_LEVELS: { id: RiskLevel; label: string; min: number; max: number }[] = [
  { id: "past", label: "Past xavf", min: 0, max: 29 },
  { id: "orta", label: "O‘rta xavf", min: 30, max: 59 },
  { id: "yuqori", label: "Yuqori xavf", min: 60, max: 79 },
  { id: "kritik", label: "Kritik xavf", min: 80, max: 100 },
];

export function levelOf(score: number): RiskLevel {
  if (score >= 80) return "kritik";
  if (score >= 60) return "yuqori";
  if (score >= 30) return "orta";
  return "past";
}
export const levelLabel = (l: RiskLevel) => RISK_LEVELS.find((x) => x.id === l)!.label;

export interface RiskConfig {
  scoreGap: { enabled: boolean; threshold: number; weight: number };
  dispersion: { enabled: boolean; threshold: number; weight: number };
  modification: { enabled: boolean; repeatThreshold: number; weight: number };
  coi: { enabled: boolean; weight: number };
  patterns: { enabled: boolean; concentrationDelta: number; minOccurrences: number; adjustmentDelta: number; minAdjustments: number; weight: number };
  testIntegrity: { enabled: boolean; fastRatio: number; fastMinScore: number; tabSwitches: number; weight: number };
}

export const DEFAULT_RISK_CONFIG: RiskConfig = {
  scoreGap: { enabled: true, threshold: 40, weight: 1 },
  dispersion: { enabled: true, threshold: 35, weight: 1 },
  modification: { enabled: true, repeatThreshold: 2, weight: 1 },
  coi: { enabled: true, weight: 1 },
  patterns: { enabled: true, concentrationDelta: 20, minOccurrences: 3, adjustmentDelta: 20, minAdjustments: 2, weight: 1 },
  testIntegrity: { enabled: true, fastRatio: 0.15, fastMinScore: 70, tabSwitches: 3, weight: 1 },
};

export interface Indicator {
  rule: RuleId;
  code: string;
  title: string;
  message: string;
  points: number;
  evidence: string[];
  stage: string;
  candidateId?: string;
  evaluatorId?: string;
  informational?: boolean;
}

export interface RiskResult {
  competitionId: string;
  score: number;
  level: RiskLevel;
  indicators: Indicator[];
  confidence: number;
  limitations: string[];
  recommendation: string;
  formula: string;
}

export interface RiskInput {
  competition: Competition;
  candidates: Candidate[];
  audit: AuditEntry[];
  declarations: COIDeclaration[];
  evaluators: Evaluator[];
}

export const MSG = {
  R1: "Diqqat: Nomzodning test va suhbat natijalari o‘rtasida sezilarli tafovut aniqlandi.",
  R2: "Komissiya a'zolari baholari o‘rtasida katta farq mavjud.",
  R4: "Manfaatlar to‘qnashuvi ehtimoli — qo‘shimcha tekshiruv talab etiladi.",
};

const cap = (v: number, max: number) => Math.min(max, Math.max(0, v));

export function combine(points: number[]): number {
  const p = points.filter((x) => x > 0).reduce((acc, x) => acc * (1 - x / 100), 1);
  return Math.round(100 * (1 - p));
}

export function recommendationFor(level: RiskLevel): string {
  switch (level) {
    case "past":
      return "Rejali monitoring. Qo‘shimcha harakat talab etilmaydi.";
    case "orta":
      return "Komissiyadan yozma izoh so‘rash va auditor tomonidan ko‘rib chiqish.";
    case "yuqori":
      return "Tekshiruv ishini ochish, baholash tarixi va izohlarni mustaqil tahlil qilish.";
    case "kritik":
      return "Zudlik bilan mustaqil tekshiruv. Natijalarni e'lon qilishni tekshiruv yakunigacha to‘xtatib turish tavsiya etiladi (faqat inson qarori bilan).";
  }
}

export function analyzeCompetition(input: RiskInput, cfg: RiskConfig = DEFAULT_RISK_CONFIG): RiskResult {
  const { competition: comp, candidates, audit, declarations, evaluators } = input;
  const evName = (id: string) => evaluators.find((e) => e.id === id)?.fullName ?? id;
  const evLetter = (id: string) => {
    const i = comp.committee.indexOf(id);
    return i >= 0 ? `Baholovchi ${String.fromCharCode(65 + i)}` : evName(id);
  };
  const ind: Indicator[] = [];
  const limitations = new Set<string>();
  const compAudit = audit.filter((a) => a.competitionId === comp.id);

  // R1 — score gap between independent written/practical assessments and interview
  if (cfg.scoreGap.enabled) {
    for (const c of candidates) {
      const iv = interviewMean(c);
      const usePractical = comp.weights.practical > 0;
      if (c.test == null || (usePractical && c.practical == null) || iv == null) continue;
      const written = usePractical ? (c.test + c.practical!) / 2 : c.test;
      const gap = written - iv;
      if (Math.abs(gap) >= cfg.scoreGap.threshold) {
        const pts = cap((30 + (Math.abs(gap) - cfg.scoreGap.threshold) * 1.1) * cfg.scoreGap.weight, 75);
        ind.push({
          rule: "R1",
          code: gap > 0 ? "R1.1" : "R1.2",
          title: RULE_META.R1.title,
          message: MSG.R1,
          points: round1(pts),
          stage: "Suhbat",
          candidateId: c.id,
          evidence: [
            `Nomzod ${c.id}`,
            `Yozma test: ${c.test}/100`,
            usePractical ? `Amaliy topshiriq: ${c.practical}/100` : "Amaliy topshiriq: tanlovda nazarda tutilmagan",
            `Suhbat (komissiya o‘rtachasi): ${round1(iv)}/100`,
            `Mustaqil baholar o‘rtachasi va suhbat farqi: ${round1(Math.abs(gap))} ball (chegara: ${cfg.scoreGap.threshold})`,
            gap > 0 ? "Yo‘nalish: suhbat bahosi mustaqil baholardan keskin past" : "Yo‘nalish: suhbat bahosi mustaqil baholardan keskin yuqori",
          ],
        });
        limitations.add("Ball farqi nomzodning suhbatdagi haqiqiy natijasini ham aks ettirishi mumkin — komissiya izohlari bilan solishtiring.");
      }
    }
  }

  // R2 — committee disagreement (outlier vs median of others)
  if (cfg.dispersion.enabled) {
    for (const c of candidates) {
      if (c.interviews.length < 3) continue;
      let worst: { ev: string; score: number; dev: number; med: number } | null = null;
      for (const iv of c.interviews) {
        const others = c.interviews.filter((x) => x !== iv).map((x) => x.score);
        const med = median(others);
        const dev = Math.abs(iv.score - med);
        if (!worst || dev > worst.dev) worst = { ev: iv.evaluatorId, score: iv.score, dev, med };
      }
      if (worst && worst.dev >= cfg.dispersion.threshold) {
        const pts = cap((25 + (worst.dev - cfg.dispersion.threshold) * 0.9) * cfg.dispersion.weight, 70);
        ind.push({
          rule: "R2",
          code: "R2.1",
          title: RULE_META.R2.title,
          message: MSG.R2,
          points: round1(pts),
          stage: "Suhbat",
          candidateId: c.id,
          evaluatorId: worst.ev,
          evidence: [
            `Nomzod ${c.id}`,
            ...c.interviews.map((x) => `${evLetter(x.evaluatorId)}: ${x.score}`),
            `${evLetter(worst.ev)} bahosi boshqa a'zolar medianasidan (${round1(worst.med)}) ${round1(worst.dev)} ball farq qiladi (chegara: ${cfg.dispersion.threshold})`,
            c.interviews.find((x) => x.evaluatorId === worst!.ev)?.comment
              ? `Baholovchi izohi: “${c.interviews.find((x) => x.evaluatorId === worst!.ev)!.comment}”`
              : "Baholovchi izoh qoldirmagan",
          ],
        });
        limitations.add("Baholardagi farq turli professional nuqtai nazarlardan kelib chiqishi mumkin.");
      }
    }
  }

  // R3 — suspicious modifications
  if (cfg.modification.enabled) {
    const mods = compAudit.filter((a) => a.action === "SCORE_MODIFIED");
    const afterFinal = mods.filter((m) => m.afterFinalization);
    if (afterFinal.length) {
      ind.push({
        rule: "R3",
        code: "R3.1",
        title: "Yakunlangan ball o‘zgartirilgan",
        message: "Yakunlangan baholash natijasi keyinchalik o‘zgartirilgan.",
        points: round1(cap(45 * cfg.modification.weight + (afterFinal.length - 1) * 8, 70)),
        stage: "Yakuniy natija",
        candidateId: afterFinal[0].candidateId,
        evidence: afterFinal.map(
          (m) => `${m.ts.slice(0, 16).replace("T", " ")} — ${m.actorName}: ${m.field} ${m.oldValue} → ${m.newValue}; sabab: ${m.reason || "ko‘rsatilmagan"}; tasdiqlagan: ${m.approvedBy || "yo‘q"}`,
        ),
      });
    }
    const groups = new Map<string, AuditEntry[]>();
    for (const m of mods) {
      const k = `${m.candidateId}|${m.field}`;
      groups.set(k, [...(groups.get(k) ?? []), m]);
    }
    for (const [k, list] of groups) {
      if (list.length >= cfg.modification.repeatThreshold) {
        ind.push({
          rule: "R3",
          code: "R3.2",
          title: "Ball takroran o‘zgartirilgan",
          message: `Bitta baho ${list.length} marta o‘zgartirilgan.`,
          points: round1(cap(30 * cfg.modification.weight + (list.length - cfg.modification.repeatThreshold) * 6, 55)),
          stage: "Baholash",
          candidateId: k.split("|")[0],
          evidence: list.map((m) => `${m.ts.slice(0, 16).replace("T", " ")} — ${m.field}: ${m.oldValue} → ${m.newValue} (${m.actorName})`),
        });
      }
    }
    const noReason = mods.filter((m) => !m.reason || !m.reason.trim());
    if (noReason.length) {
      ind.push({
        rule: "R3",
        code: "R3.3",
        title: "Sababsiz o‘zgartirish",
        message: "Ball o‘zgartirilgan, ammo hujjatlashtirilgan sabab ko‘rsatilmagan.",
        points: round1(cap(25 * cfg.modification.weight + (noReason.length - 1) * 5, 45)),
        stage: "Baholash",
        candidateId: noReason[0].candidateId,
        evidence: noReason.map((m) => `${m.ts.slice(0, 16).replace("T", " ")} — ${m.actorName}: ${m.field} ${m.oldValue} → ${m.newValue}; sabab maydoni bo‘sh`),
      });
    }
    const crit = compAudit.filter((a) => a.action === "CRITERIA_MODIFIED" && a.ts > comp.applicationsOpenedAt);
    if (crit.length) {
      ind.push({
        rule: "R3",
        code: "R3.4",
        title: "Mezonlar arizalar boshlangandan keyin o‘zgartirilgan",
        message: "Baholash mezonlari arizalar qabul qilish boshlanganidan keyin o‘zgartirilgan.",
        points: round1(cap(40 * cfg.modification.weight, 60)),
        stage: "Mezonlarni belgilash",
        evidence: [
          `Arizalar qabuli boshlangan: ${comp.applicationsOpenedAt.slice(0, 10)}`,
          ...crit.map((m) => `${m.ts.slice(0, 10)} — ${m.actorName}: ${m.field} ${m.oldValue} → ${m.newValue}; sabab: ${m.reason || "ko‘rsatilmagan"}`),
        ],
      });
    }
    if (mods.length) limitations.add("O‘zgartirishlar texnik xatolarni tuzatish uchun ham qilingan bo‘lishi mumkin — sabab hujjatlarini tekshiring.");
  }

  // R4 — conflict of interest (declared or authorized registry only)
  if (cfg.coi.enabled) {
    for (const d of declarations.filter((x) => x.competitionId === comp.id)) {
      const cand = candidates.find((c) => c.id === d.candidateId);
      const scored = cand?.interviews.find((i) => i.evaluatorId === d.evaluatorId);
      if (d.recused || !scored) {
        ind.push({
          rule: "R4",
          code: "R4.0",
          title: "Manfaatlar to‘qnashuvi to‘g‘ri boshqarilgan",
          message: "A'zo manfaatlar to‘qnashuvini e'lon qilgan va baholashdan chetlashgan.",
          points: 0,
          informational: true,
          stage: "Suhbat",
          candidateId: d.candidateId,
          evaluatorId: d.evaluatorId,
          evidence: [`${evName(d.evaluatorId)} — ${d.relation} (${d.declaredAt.slice(0, 10)})`, "Baholashda ishtirok etmagan"],
        });
        continue;
      }
      const others = cand!.interviews.filter((i) => i.evaluatorId !== d.evaluatorId).map((i) => i.score);
      const om = others.length ? others.reduce((a, b) => a + b, 0) / others.length : null;
      ind.push({
        rule: "R4",
        code: d.source === "self" ? "R4.1" : "R4.2",
        title: RULE_META.R4.title,
        message: MSG.R4,
        points: round1(cap((d.source === "self" ? 55 : 50) * cfg.coi.weight, 75)),
        stage: "Suhbat",
        candidateId: d.candidateId,
        evaluatorId: d.evaluatorId,
        evidence: [
          `${evName(d.evaluatorId)} (${evLetter(d.evaluatorId)}) — ${d.source === "self" ? "o‘zi e'lon qilgan" : "vakolatli reyestr (demo) ma'lumoti"}: ${d.relation}`,
          `E'lon sanasi: ${d.declaredAt.slice(0, 10)}`,
          `A'zo baholashdan chetlashmagan va nomzod ${d.candidateId} ni baholagan: ${scored.score}`,
          om != null ? `Boshqa a'zolar o‘rtachasi: ${round1(om)}` : "Boshqa baholar mavjud emas",
        ],
      });
    }
    limitations.add("Manfaatlar to‘qnashuvi faqat e'lon qilingan va qonuniy olingan ma'lumotlar asosida aniqlanadi. Familiya, millat, tashqi ko‘rinish yoki taxminlar asosida xulosa chiqarilmaydi.");
  }

  // R5 — unusual hiring patterns
  if (cfg.patterns.enabled) {
    for (const evId of comp.committee) {
      const boosted: string[] = [];
      for (const c of candidates) {
        const mine = c.interviews.find((i) => i.evaluatorId === evId);
        const others = c.interviews.filter((i) => i.evaluatorId !== evId);
        if (!mine || others.length < 2) continue;
        const om = others.reduce((s, i) => s + i.score, 0) / others.length;
        if (mine.score - om >= cfg.patterns.concentrationDelta) boosted.push(`${c.id}: ${mine.score} (boshqalar o‘rtachasi ${round1(om)})`);
      }
      if (boosted.length >= cfg.patterns.minOccurrences) {
        ind.push({
          rule: "R5",
          code: "R5.1",
          title: "Bitta baholovchidan yuqori ballar konsentratsiyasi",
          message: `${evLetter(evId)} ${boosted.length} nafar nomzodga boshqa a'zolardan muntazam ravishda ancha yuqori ball qo‘ygan.`,
          points: round1(cap((35 + (boosted.length - cfg.patterns.minOccurrences) * 6) * cfg.patterns.weight, 60)),
          stage: "Suhbat",
          evaluatorId: evId,
          evidence: [`${evName(evId)} (${evLetter(evId)})`, ...boosted, `Chegara: +${cfg.patterns.concentrationDelta} ball, kamida ${cfg.patterns.minOccurrences} holat`],
        });
      }
    }
    const unexplained = comp.overrides.filter((o) => !o.reason || !o.reason.trim());
    if (unexplained.length) {
      ind.push({
        rule: "R5",
        code: "R5.2",
        title: "Avtomatik reytingni izohsiz o‘zgartirish",
        message: "Avtomatik hisoblangan reyting izohsiz qo‘lda o‘zgartirilgan.",
        points: round1(cap((40 + (unexplained.length - 1) * 10) * cfg.patterns.weight, 65)),
        stage: "Reyting",
        candidateId: unexplained[0].candidateId,
        evidence: unexplained.map((o) => `${o.ts.slice(0, 10)} — ${o.candidateId}: ${o.fromRank}-o‘rin → ${o.toRank}-o‘rin (${o.by}); izoh yo‘q`),
      });
    }
    const adj = compAudit.filter((a) => {
      if (a.action !== "SCORE_MODIFIED" || !a.field?.startsWith("Suhbat")) return false;
      const d = Math.abs(Number(a.newValue) - Number(a.oldValue));
      return d >= cfg.patterns.adjustmentDelta;
    });
    if (adj.length >= cfg.patterns.minAdjustments) {
      ind.push({
        rule: "R5",
        code: "R5.3",
        title: "Suhbat ballarini takroriy yirik tuzatish",
        message: `Suhbat ballari ${adj.length} marta ${cfg.patterns.adjustmentDelta}+ ballga tuzatilgan.`,
        points: round1(cap((35 + (adj.length - cfg.patterns.minAdjustments) * 6) * cfg.patterns.weight, 60)),
        stage: "Suhbat",
        evidence: adj.map((m) => `${m.ts.slice(0, 10)} — ${m.candidateId}: ${m.oldValue} → ${m.newValue} (${m.actorName}); sabab: ${m.reason || "ko‘rsatilmagan"}`),
      });
    }
  }

  // R6 — integrity of the built-in online test (timing and leaving the test window)
  const tcfg = cfg.testIntegrity ?? DEFAULT_RISK_CONFIG.testIntegrity;
  if (tcfg.enabled) {
    for (const c of candidates) {
      const m = c.testMeta;
      if (!m || m.durationSec == null || c.test == null) continue;
      const fastLimit = Math.round(m.timeLimitSec * tcfg.fastRatio);
      if (m.durationSec < fastLimit && c.test >= tcfg.fastMinScore) {
        ind.push({
          rule: "R6",
          code: "R6.1",
          title: "Test g‘ayrioddiy tez va yuqori natija bilan yechilgan",
          message: "Nomzod testni ajratilgan vaqtning juda kichik qismida yuqori ball bilan topshirgan.",
          points: round1(cap(35 * tcfg.weight, 60)),
          stage: "Test",
          candidateId: c.id,
          evidence: [
            `Nomzod ${c.id}`,
            `Test natijasi: ${c.test}/100 (${m.correct ?? "?"}/${m.total} to‘g‘ri)`,
            `Sarflangan vaqt: ${m.durationSec} soniya, ajratilgan: ${m.timeLimitSec} soniya`,
            `Chegara: ${fastLimit} soniyadan tez va kamida ${tcfg.fastMinScore} ball`,
          ],
        });
        limitations.add("Testni tez yechish yuqori tayyorgarlik natijasi ham bo‘lishi mumkin — savollar oldindan oshkor bo‘lmaganini tekshiring.");
      }
      if ((m.tabSwitches ?? 0) >= tcfg.tabSwitches) {
        ind.push({
          rule: "R6",
          code: "R6.2",
          title: "Test vaqtida test oynasidan chiqish",
          message: `Test davomida nomzod ${m.tabSwitches} marta test oynasidan chiqqan.`,
          points: round1(cap((25 + (m.tabSwitches! - tcfg.tabSwitches) * 5) * tcfg.weight, 50)),
          stage: "Test",
          candidateId: c.id,
          evidence: [
            `Nomzod ${c.id}`,
            `Oynadan chiqishlar soni: ${m.tabSwitches} (chegara: ${tcfg.tabSwitches})`,
            `Test natijasi: ${c.test}/100, vaqt: ${m.durationSec} soniya`,
          ],
        });
        limitations.add("Oynadan chiqish texnik sabablar (bildirishnoma, tarmoq) bilan ham bog‘liq bo‘lishi mumkin.");
      }
    }
  }

  const score = combine(ind.map((i) => i.points));
  const level = levelOf(score);

  // confidence & data limitations
  let confidence = 0.92;
  if (comp.committee.length < 3) {
    confidence -= 0.2;
    limitations.add("Komissiya tarkibi 3 nafardan kam — statistik solishtirish cheklangan.");
  }
  const missing = candidates.filter((c) => c.test == null || (comp.weights.practical > 0 && c.practical == null) || c.interviews.length === 0).length;
  if (missing) {
    confidence -= Math.min(0.25, (missing / Math.max(1, candidates.length)) * 0.5);
    limitations.add(`${missing} nafar nomzod uchun baholar to‘liq emas.`);
  }
  if (candidates.length < 4) {
    confidence -= 0.12;
    limitations.add("Nomzodlar soni kam — naqshlarni aniqlash ishonchliligi past.");
  }
  if (!compAudit.length) {
    confidence -= 0.08;
    limitations.add("Ushbu tanlov uchun o‘zgarishlar tarixi mavjud emas.");
  }
  limitations.add("Chegaralar prototip uchun belgilangan va O‘zbekistonning rasmiy normativ standarti emas.");

  return {
    competitionId: comp.id,
    score,
    level,
    indicators: ind.sort((a, b) => b.points - a.points),
    confidence: Math.max(0.3, round1(confidence * 100) / 100),
    limitations: [...limitations],
    recommendation: recommendationFor(level),
    formula: ind.filter((i) => i.points > 0).length
      ? `100 × (1 − ${ind.filter((i) => i.points > 0).map((i) => `(1 − ${i.points}/100)`).join(" × ")}) = ${score}`
      : "Indikatorlar ishga tushmadi = 0",
  };
}

export interface Alert {
  key: string;
  competitionId: string;
  rule: RuleId;
  category: string;
  score: number;
  level: RiskLevel;
  indicators: Indicator[];
  createdAt: string;
  stage: string;
}

export function alertsFrom(result: RiskResult, createdAt: string): Alert[] {
  const byRule = new Map<RuleId, Indicator[]>();
  for (const i of result.indicators) {
    if (i.points <= 0) continue;
    byRule.set(i.rule, [...(byRule.get(i.rule) ?? []), i]);
  }
  return [...byRule.entries()].map(([rule, list]) => {
    const score = combine(list.map((x) => x.points));
    return {
      key: `${result.competitionId}:${rule}`,
      competitionId: result.competitionId,
      rule,
      category: RULE_META[rule].category,
      score,
      level: levelOf(score),
      indicators: list,
      createdAt,
      stage: list[0].stage,
    };
  });
}
