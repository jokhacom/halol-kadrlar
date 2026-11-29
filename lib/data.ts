import { clamp, fnvHash, mulberry32, pick, randInt, shuffle } from "./rng";
import type {
  AuditEntry, COIDeclaration, Candidate, Competition, Evaluator, InvestigationCase, Organization, Stage, User, Weights,
} from "./types";

export const DEMO_NOTICE = "Demo ma'lumotlar — haqiqiy davlat statistikasi emas.";

const MALE = ["Aziz", "Bekzod", "Jasur", "Sardor", "Otabek", "Sherzod", "Javlon", "Doniyor", "Rustam", "Akmal", "Farrux", "Ulug‘bek", "Shohruh", "Islom", "Temur", "Alisher", "Bobur", "Diyor", "Eldor", "Nodir", "Sanjar", "Kamol", "Murod", "Behruz"];
const FEMALE = ["Dilnoza", "Malika", "Nilufar", "Gulnora", "Madina", "Shahnoza", "Zarina", "Feruza", "Sevara", "Kamola", "Nodira", "Mohira", "Dildora", "Laylo", "Munisa", "Sabina", "Hilola", "Yulduz", "Durdona", "Nigora"];
const SUR = ["Karimov", "Rahimov", "Tursunov", "Yusupov", "Ergashev", "Abdullayev", "Xolmatov", "Nazarov", "Saidov", "Qodirov", "Mirzayev", "Islomov", "Rasulov", "Hamidov", "Sobirov", "Usmonov", "Jo‘rayev", "Ahmedov", "Normatov", "Ismoilov", "Bakirov", "Sultonov", "Fayziyev", "Olimov"];

export function fictionalName(r: () => number): string {
  const female = r() < 0.5;
  const first = pick(r, female ? FEMALE : MALE);
  const last = pick(r, SUR) + (female ? "a" : "");
  return `${first} ${last}`;
}

export const ORGANIZATIONS: Organization[] = [
  { id: "O1", name: "Transport va yo‘l xo‘jaligi boshqarmasi (D-01)", type: "Transport", region: "Markaziy hudud" },
  { id: "O2", name: "Hududiy sog‘liqni saqlash boshqarmasi (D-02)", type: "Sog‘liqni saqlash", region: "Shimoliy hudud" },
  { id: "O3", name: "Maktabgacha va maktab ta'limi bo‘limi (D-03)", type: "Ta'lim", region: "Janubiy hudud" },
  { id: "O4", name: "Hududiy soliq inspeksiyasi (D-04)", type: "Moliya", region: "Markaziy hudud" },
  { id: "O5", name: "Davlat xizmatlari markazi (D-05)", type: "Davlat xizmatlari", region: "Sharqiy hudud" },
  { id: "O6", name: "Qurilish va kommunal xo‘jalik boshqarmasi (D-06)", type: "Qurilish", region: "G‘arbiy hudud" },
  { id: "O7", name: "Qishloq xo‘jaligi boshqarmasi (D-07)", type: "Qishloq xo‘jaligi", region: "Janubiy hudud" },
  { id: "O8", name: "Ekologik nazorat inspeksiyasi (D-08)", type: "Ekologiya", region: "Shimoliy hudud" },
];

const POSITIONS = ["Bosh mutaxassis", "Yetakchi mutaxassis", "Bo‘lim boshlig‘i o‘rinbosari", "Iqtisodchi", "Yurist", "Axborot texnologiyalari mutaxassisi", "Moliya nazoratchisi", "Kadrlar bo‘yicha mutaxassis", "Inspektor", "Loyiha menejeri"];
const EV_POS = ["Kadrlar bo‘limi boshlig‘i", "Yuridik bo‘lim mutaxassisi", "Mustaqil ekspert", "Bo‘lim boshlig‘i", "Jamoatchilik vakili"];
const COMMENTS = ["Kasbiy savollarga aniq javob berdi", "Vaziyatli masalani mantiqiy yechdi", "Muloqot ko‘nikmalari yaxshi", "Amaliy tajribasi yetarli", "Ayrim savollarda ikkilandi", "Normativ hujjatlarni yaxshi biladi", "Javoblari umumiy, misollar kam", "Tahliliy fikrlashi kuchli"];

export const DEFAULT_CRITERIA = [
  { name: "Kasbiy bilim", weight: 40 },
  { name: "Vaziyatli masalani yechish", weight: 30 },
  { name: "Muloqot va kasbiy etika", weight: 30 },
];

export const AUDITORS = [
  { id: "A1", fullName: "Bekzod Tursunov" },
  { id: "A2", fullName: "Malika Yusupova" },
];
export const ADMIN = { id: "ADM", fullName: "Javlon Ergashev" };

const iso = (d: Date) => d.toISOString();
const addDays = (s: string, n: number, hours = 10) => {
  const d = new Date(s);
  d.setUTCDate(d.getUTCDate() + n);
  d.setUTCHours(hours, randMinutes(s, n), 0, 0);
  return iso(d);
};
function randMinutes(s: string, n: number) {
  return (s.charCodeAt(9) * 7 + n * 13) % 60;
}

export interface DemoDataset {
  organizations: Organization[];
  evaluators: Evaluator[];
  competitions: Competition[];
  candidates: Candidate[];
  declarations: COIDeclaration[];
  audit: AuditEntry[];
  cases: InvestigationCase[];
  users: User[];
}

type RawAudit = Omit<AuditEntry, "id" | "seq" | "prevHash" | "hash">;

export function chainAudit(raw: RawAudit[], startSeq = 1, prev = "GENESIS"): AuditEntry[] {
  const out: AuditEntry[] = [];
  let prevHash = prev;
  raw.forEach((r, i) => {
    const seq = startSeq + i;
    const base = { ...r, id: `AU-${String(seq).padStart(5, "0")}`, seq, prevHash };
    const hash = fnvHash(prevHash + JSON.stringify(auditPayload(base)));
    out.push({ ...base, hash });
    prevHash = hash;
  });
  return out;
}

export function auditPayload(e: Omit<AuditEntry, "hash">) {
  const { seq, ts, actorId, action, competitionId, candidateId, caseId, field, oldValue, newValue, reason, approvedBy, afterFinalization } = e;
  return { seq, ts, actorId, action, competitionId, candidateId, caseId, field, oldValue, newValue, reason, approvedBy, afterFinalization };
}

export function verifyChain(entries: AuditEntry[]): { ok: boolean; brokenAt?: number } {
  let prev = "GENESIS";
  for (const e of entries) {
    if (e.prevHash !== prev) return { ok: false, brokenAt: e.seq };
    const h = fnvHash(prev + JSON.stringify(auditPayload(e)));
    if (h !== e.hash) return { ok: false, brokenAt: e.seq };
    prev = e.hash;
  }
  return { ok: true };
}

export function generateDemoData(seed = 2026): DemoDataset {
  const r = mulberry32(seed);
  const raw: RawAudit[] = [];

  const evaluators: Evaluator[] = Array.from({ length: 15 }, (_, i) => ({
    id: `E${String(i + 1).padStart(2, "0")}`,
    fullName: fictionalName(r),
    orgId: ORGANIZATIONS[i % 8].id,
    position: EV_POS[i % EV_POS.length],
  }));
  evaluators[0].fullName = "Rustam Nazarov";
  const evName = (id: string) => evaluators.find((e) => e.id === id)!.fullName;

  const stageOf = (n: number): Stage => {
    if (n === 25) return "Ariza qabul qilish";
    if (n === 24) return "Test";
    if (n === 13) return "Amaliy topshiriq";
    if (n === 8 || n === 17 || n === 19) return "Suhbat";
    return "Yakunlangan";
  };
  const weightSets: Weights[] = [
    { test: 40, practical: 30, interview: 30 },
    { test: 35, practical: 35, interview: 30 },
    { test: 30, practical: 30, interview: 40 },
  ];

  const competitions: Competition[] = [];
  const candidates: Candidate[] = [];
  let candNo = 1001;
  for (let n = 1; n <= 25; n++) {
    const org = ORGANIZATIONS[(n - 1) % 8];
    const createdAt = addDays("2026-01-08T09:00:00.000Z", (n - 1) * 11, 9);
    const stage = stageOf(n);
    let committee = shuffle(r, evaluators.map((e) => e.id).filter((id) => id !== "E01")).slice(0, n % 5 === 0 ? 4 : 3);
    if ([3, 5, 8, 17].includes(n)) committee = ["E01", ...committee.slice(0, committee.length - 1)];
    const position = POSITIONS[(n * 3) % POSITIONS.length];
    const comp: Competition = {
      id: `C${String(n).padStart(2, "0")}`,
      code: `TL-2026-${String(n).padStart(3, "0")}`,
      title: `${position} lavozimiga tanlov`,
      orgId: org.id,
      position,
      vacancies: n % 4 === 0 ? 2 : 1,
      stage,
      createdAt,
      createdBy: ADMIN.fullName,
      applicationsOpenedAt: addDays(createdAt, 5, 8),
      weights: weightSets[n % 3],
      interviewCriteria: DEFAULT_CRITERIA,
      committee,
      finalized: stage === "Yakunlangan",
      finalizedAt: stage === "Yakunlangan" ? addDays(createdAt, 36, 16) : undefined,
      overrides: [],
    };
    competitions.push(comp);
    raw.push({ ts: createdAt, actorId: ADMIN.id, actorName: ADMIN.fullName, role: "admin", action: "COMPETITION_CREATED", competitionId: comp.id, newValue: comp.title });
    raw.push({ ts: addDays(createdAt, 1, 11), actorId: ADMIN.id, actorName: ADMIN.fullName, role: "admin", action: "CRITERIA_CONFIGURED", competitionId: comp.id, field: "Vaznlar", newValue: `Test ${comp.weights.test}% / Amaliy ${comp.weights.practical}% / Suhbat ${comp.weights.interview}%` });

    const hasTest = stage !== "Ariza qabul qilish";
    const hasPractical = hasTest && stage !== "Test";
    const hasInterview = stage === "Suhbat" || stage === "Yakunlangan";
    for (let k = 0; k < 8; k++) {
      const ability = clamp(55 + r() * 40, 35, 97);
      const common = (r() - 0.5) * 10;
      const c: Candidate = {
        id: `HK-${candNo++}`,
        competitionId: comp.id,
        fullName: fictionalName(r),
        birthYear: randInt(r, 1984, 2003),
        phone: `+998 00 ${randInt(r, 100, 999)} ** **`,
        test: hasTest ? Math.round(clamp(ability + (r() - 0.5) * 12)) : null,
        practical: hasPractical ? Math.round(clamp(ability + (r() - 0.5) * 14)) : null,
        interviews: [],
        appeals: [],
      };
      if (hasInterview) {
        committee.forEach((ev, idx) => {
          // in "Suhbat" stage the first committee member has not yet evaluated
          if (stage === "Suhbat" && idx === 0) return;
          c.interviews.push({
            evaluatorId: ev,
            score: Math.round(clamp(ability + common + (r() - 0.5) * 12)),
            comment: r() < 0.85 ? pick(r, COMMENTS) : "",
            submittedAt: addDays(createdAt, 30, 11 + idx),
          });
        });
      }
      candidates.push(c);
    }
  }

  const C = (id: string) => competitions.find((c) => c.id === id)!;
  const candsOf = (id: string) => candidates.filter((c) => c.competitionId === id);
  const setInterviews = (cand: Candidate, scores: number[], comments: string[] = []) => {
    const comp = C(cand.competitionId);
    cand.interviews = comp.committee.slice(0, scores.length).map((ev, i) => ({
      evaluatorId: ev,
      score: scores[i],
      comment: comments[i] ?? pick(r, COMMENTS),
      submittedAt: addDays(comp.createdAt, 30, 11 + i),
    }));
  };

  // ---------- Injected fictional risk scenarios ----------
  // R1 — score gap
  const hk1024 = candidates.find((c) => c.id === "HK-1024")!;
  hk1024.fullName = "Dilnoza Rahimova";
  hk1024.test = 95;
  hk1024.practical = 88;
  setInterviews(hk1024, [22, 18, 20], ["Savollarga to‘liq javob bermadi", "Tajribasi yetarli emas", ""]);
  const gap = (compId: string, idx: number, t: number, p: number, iv: number[]) => {
    const cand = candsOf(compId)[idx];
    cand.test = t;
    cand.practical = p;
    setInterviews(cand, iv);
  };
  gap("C07", 2, 91, 86, [38, 41, 35]);
  gap("C12", 4, 89, 92, [40, 36, 44]);
  gap("C18", 1, 93, 90, [42, 39, 45]);
  gap("C21", 5, 41, 45, [90, 92, 88]);

  // R2 — committee anomalies
  const disp = (compId: string, idx: number, iv: number[]) => {
    const cand = candsOf(compId)[idx];
    cand.test = 84;
    cand.practical = 80;
    setInterviews(cand, iv, ["Yaxshi tayyorgarlik", "Kasbiy bilimi yuqori", ""]);
  };
  disp("C05", 3, [85, 88, 25]);
  disp("C09", 6, [82, 79, 30]);
  disp("C14", 0, [24, 86, 83]);
  disp("C22", 2, [88, 31, 84]);

  // R5.1 — concentration of high scores from one evaluator (C12)
  const c12ev = C("C12").committee[2];
  const meanOthers = (cand: Candidate) => {
    const o = cand.interviews.filter((i) => i.evaluatorId !== c12ev);
    return o.reduce((s, i) => s + i.score, 0) / o.length;
  };
  candsOf("C12").filter((_, i) => i !== 4).sort((a, b) => meanOthers(a) - meanOthers(b)).slice(0, 3).forEach((cand) => {
    const others = cand.interviews.filter((i) => i.evaluatorId !== c12ev);
    const om = others.reduce((s, i) => s + i.score, 0) / others.length;
    const mine = cand.interviews.find((i) => i.evaluatorId === c12ev)!;
    mine.score = Math.round(clamp(om + 26));
    mine.comment = "Juda yaxshi";
  });
  // R5.2 — unexplained ranking overrides (C09, C15)
  C("C09").overrides.push({ candidateId: candsOf("C09")[4].id, fromRank: 3, toRank: 1, by: evName(C("C09").committee[0]), ts: addDays(C("C09").createdAt, 37, 15) });
  C("C15").overrides.push({ candidateId: candsOf("C15")[5].id, fromRank: 4, toRank: 1, by: evName(C("C15").committee[0]), ts: addDays(C("C15").createdAt, 37, 15) });
  C("C15").overrides.push({ candidateId: candsOf("C15")[2].id, fromRank: 1, toRank: 3, by: evName(C("C15").committee[0]), ts: addDays(C("C15").createdAt, 37, 16) });
  // R5.3 — repeated large interview adjustments (C23)
  const c23 = C("C23");
  [1, 4].forEach((idx, j) => {
    const cand = candsOf("C23")[idx];
    const iv = cand.interviews[j];
    const old = iv.score;
    iv.score = Math.round(clamp(old - 24));
    raw.push({ ts: addDays(c23.createdAt, 32, 14 + j), actorId: iv.evaluatorId, actorName: evName(iv.evaluatorId), role: "committee", action: "SCORE_MODIFIED", competitionId: c23.id, candidateId: cand.id, field: `Suhbat (${evName(iv.evaluatorId)})`, oldValue: String(old), newValue: String(iv.score), reason: "Qayta baholash", approvedBy: evName(c23.committee[0]) });
  });

  // R3 — modifications
  {
    const c03 = C("C03");
    const ev = c03.committee[1];
    raw.push({ ts: addDays(c03.createdAt, 39, 18), actorId: ev, actorName: evName(ev), role: "committee", action: "SCORE_MODIFIED", competitionId: "C03", candidateId: "HK-1024", field: `Suhbat (${evName(ev)})`, oldValue: "46", newValue: "18", reason: "Qayta ko‘rib chiqildi", afterFinalization: true });
    const c10 = C("C10");
    const cand = candsOf("C10")[3];
    const iv = cand.interviews[1];
    const seq = [iv.score - 20, iv.score - 12, iv.score - 6, iv.score];
    for (let s = 1; s < seq.length; s++) {
      raw.push({ ts: addDays(c10.createdAt, 31, 10 + s), actorId: iv.evaluatorId, actorName: evName(iv.evaluatorId), role: "committee", action: "SCORE_MODIFIED", competitionId: "C10", candidateId: cand.id, field: `Suhbat (${evName(iv.evaluatorId)})`, oldValue: String(seq[s - 1]), newValue: String(seq[s]), reason: s === 1 ? "Kiritishda texnik xato" : "Mezon bo‘yicha qayta hisoblash", approvedBy: evName(c10.committee[0]) });
    }
    const c16 = C("C16");
    const cand16 = candsOf("C16")[6];
    const old16 = cand16.practical! - 10;
    raw.push({ ts: addDays(c16.createdAt, 28, 17), actorId: ADMIN.id, actorName: "Operator (kadrlar bo‘limi)", role: "committee", action: "SCORE_MODIFIED", competitionId: "C16", candidateId: cand16.id, field: "Amaliy topshiriq", oldValue: String(old16), newValue: String(cand16.practical), reason: "" });
    const c19 = C("C19");
    raw.push({ ts: addDays(c19.applicationsOpenedAt, 9, 12), actorId: ADMIN.id, actorName: ADMIN.fullName, role: "admin", action: "CRITERIA_MODIFIED", competitionId: "C19", field: "Suhbat vazni", oldValue: "30%", newValue: "50%", reason: "Rahbariyat ko‘rsatmasi" });
    c19.weights = { test: 25, practical: 25, interview: 50 };
  }

  // R4 — conflict-of-interest declarations
  const declarations: COIDeclaration[] = [];
  const coi = (compId: string, evIdx: number, candIdx: number, relation: string, source: "self" | "registry", recused: boolean, boost = 0) => {
    const comp = C(compId);
    const cand = candsOf(compId)[candIdx];
    const ev = comp.committee[evIdx];
    if (!recused && boost) {
      const iv = cand.interviews.find((i) => i.evaluatorId === ev);
      if (iv) iv.score = Math.round(clamp(iv.score + boost));
    }
    if (recused) cand.interviews = cand.interviews.filter((i) => i.evaluatorId !== ev);
    const d: COIDeclaration = {
      id: `MT-${String(declarations.length + 1).padStart(3, "0")}`,
      evaluatorId: ev,
      competitionId: compId,
      candidateId: cand.id,
      relation,
      description: source === "self" ? "A'zo tomonidan tanlov boshlanishidan oldin e'lon qilingan" : "Vakolatli kadrlar reyestri bilan qonuniy solishtirish natijasi (demo)",
      declaredAt: addDays(comp.createdAt, source === "self" ? 20 : 33, 9),
      recused,
      source,
    };
    declarations.push(d);
    raw.push({ ts: d.declaredAt, actorId: ev, actorName: evName(ev), role: "committee", action: "COI_DECLARED", competitionId: compId, candidateId: cand.id, newValue: relation, reason: recused ? "Baholashdan chetlashdi" : "Chetlashmagan" });
  };
  coi("C02", 1, 3, "Avvalgi ish joyidagi bevosita rahbar", "self", true);
  coi("C07", 0, 5, "Yaqin qarindosh (o‘zi e'lon qilgan)", "self", false, 12);
  coi("C11", 2, 1, "Nomzod bilan umumiy tijorat faoliyati", "self", false, 10);
  coi("C20", 1, 6, "Bir xil xususiy tashkilot ta'sischilari (reyestr)", "registry", false, 9);

  // ---------- Natural audit trail ----------
  for (const comp of competitions) {
    for (const cand of candsOf(comp.id)) {
      raw.push({ ts: addDays(comp.applicationsOpenedAt, 2 + (Number(cand.id.slice(3)) % 6), 10), actorId: "SYS", actorName: "Ariza qabul qilish tizimi", role: "system", action: "CANDIDATE_ADDED", competitionId: comp.id, candidateId: cand.id });
      for (const iv of cand.interviews) {
        raw.push({ ts: iv.submittedAt, actorId: iv.evaluatorId, actorName: evName(iv.evaluatorId), role: "committee", action: "EVALUATION_SUBMITTED", competitionId: comp.id, candidateId: cand.id, field: `Suhbat (${evName(iv.evaluatorId)})`, newValue: String(iv.score) });
      }
    }
    if (comp.finalized) {
      raw.push({ ts: comp.finalizedAt!, actorId: comp.committee[0], actorName: evName(comp.committee[0]), role: "committee", action: "EVALUATIONS_FINALIZED", competitionId: comp.id, newValue: "Yakunlandi" });
    }
    for (const o of comp.overrides) {
      raw.push({ ts: o.ts, actorId: comp.committee[0], actorName: o.by, role: "committee", action: "RANKING_OVERRIDE", competitionId: comp.id, candidateId: o.candidateId, field: "Reyting", oldValue: `${o.fromRank}-o‘rin`, newValue: `${o.toRank}-o‘rin`, reason: o.reason ?? "" });
    }
  }
  // benign corrections (documented, before finalization, small)
  ["C01", "C04", "C06"].forEach((id, j) => {
    const comp = C(id);
    const cand = candsOf(id)[j + 1];
    raw.push({ ts: addDays(comp.createdAt, 25, 15), actorId: ADMIN.id, actorName: "Operator (kadrlar bo‘limi)", role: "committee", action: "SCORE_MODIFIED", competitionId: id, candidateId: cand.id, field: "Yozma test", oldValue: String((cand.test ?? 50) - 2), newValue: String(cand.test), reason: "Apellyatsiya bo‘yicha test kaliti qayta tekshirildi", approvedBy: evName(comp.committee[0]) });
  });

  // ---------- Investigation cases ----------
  const caseSpec: [string, string, string, InvestigationCase["status"], string[]][] = [
    ["C03", "R1", "A1", "Tekshirilmoqda", ["Baholash bayonnomasi so‘raldi", "Suhbat audio yozuvi mavjudligi tekshirilmoqda"]],
    ["C05", "R2", "A2", "Izoh so‘ralgan", ["Baholovchi C dan yozma izoh so‘raldi (muddat: 5 ish kuni)"]],
    ["C07", "R4", "A1", "Qo‘shimcha tekshiruvga yuborildi", ["E'lon qilingan qarindoshlik munosabati tasdiqlandi", "A'zo chetlashtirilmagan — ichki nazorat bo‘limiga yuborildi"]],
    ["C10", "R3", "A2", "Xavf tasdiqlanmadi", ["O‘zgartirishlar texnik xatolarni tuzatish ekani hujjatlar bilan tasdiqlandi"]],
    ["C12", "R5", "A1", "Tekshirilmoqda", ["Baholovchi bo‘yicha boshqa tanlovlardagi naqshlar solishtirilmoqda"]],
    ["C15", "R5", "A2", "Yakunlandi", ["Reyting o‘zgarishi uchun asos topilmadi", "Natijalar avtomatik reyting bo‘yicha tiklandi"]],
    ["C19", "R3", "A1", "Yangi", []],
    ["C21", "R1", "A2", "Yangi", []],
  ];
  const cases: InvestigationCase[] = caseSpec.map(([compId, rule, aud, status, notes], i) => {
    const comp = C(compId);
    const created = addDays(comp.createdAt, 42, 10);
    const auditor = AUDITORS.find((a) => a.id === aud)!;
    const cs: InvestigationCase = {
      id: `TK-2026-${String(i + 1).padStart(3, "0")}`,
      alertKey: `${compId}:${rule}`,
      competitionId: compId,
      createdAt: created,
      category: rule,
      assignedAuditor: auditor.fullName,
      status,
      notes: notes.map((text, k) => ({ id: `N${i}-${k}`, ts: addDays(created, 2 + k * 3, 14), author: auditor.fullName, text, kind: "note" as const })),
      outcome: status === "Yakunlandi" ? "Tekshiruv yakunlandi: reyting asossiz o‘zgartirilgani aniqlandi, natijalar tiklandi va komissiyaga intizomiy ko‘rib chiqish tavsiya etildi." : status === "Xavf tasdiqlanmadi" ? "Xavf tasdiqlanmadi: o‘zgartirishlar hujjatlashtirilgan texnik tuzatishlar." : undefined,
    };
    raw.push({ ts: created, actorId: aud, actorName: auditor.fullName, role: "auditor", action: "CASE_CREATED", competitionId: compId, caseId: cs.id, newValue: "Yangi" });
    if (status !== "Yangi") raw.push({ ts: addDays(created, 1, 12), actorId: aud, actorName: auditor.fullName, role: "auditor", action: "CASE_STATUS_CHANGED", competitionId: compId, caseId: cs.id, oldValue: "Yangi", newValue: status });
    return cs;
  });

  // candidate appeal for HK-1024
  hk1024.appeals.push({ id: "AP-001", submittedAt: addDays(C("C03").finalizedAt!, 2, 10), text: "Suhbat bahosi test va amaliy natijalarimga mos kelmaydi. Baholash asoslarini ko‘rib chiqishingizni so‘rayman.", status: "Ko‘rib chiqilmoqda" });
  raw.push({ ts: hk1024.appeals[0].submittedAt, actorId: "U-CAND", actorName: hk1024.fullName, role: "candidate", action: "APPEAL_SUBMITTED", competitionId: "C03", candidateId: "HK-1024", newValue: "AP-001" });

  raw.sort((a, b) => a.ts.localeCompare(b.ts));
  const audit = chainAudit(raw);

  const users: User[] = [
    { id: "U-CAND", username: "nomzod", fullName: hk1024.fullName, role: "candidate", candidateId: "HK-1024", active: true },
    { id: "U-COMM", username: "komissiya", fullName: evName("E01"), role: "committee", evaluatorId: "E01", orgId: "O1", active: true },
    { id: "U-COMM2", username: "komissiya2", fullName: evName("E02"), role: "committee", evaluatorId: "E02", active: true },
    { id: "U-COMM3", username: "komissiya3", fullName: evName("E03"), role: "committee", evaluatorId: "E03", active: true },
    { id: "A1", username: "auditor", fullName: AUDITORS[0].fullName, role: "auditor", active: true },
    { id: "A2", username: "auditor2", fullName: AUDITORS[1].fullName, role: "auditor", active: true },
    { id: "ADM", username: "admin", fullName: ADMIN.fullName, role: "admin", active: true },
  ];

  return { organizations: ORGANIZATIONS, evaluators, competitions, candidates, declarations, audit, cases, users };
}
