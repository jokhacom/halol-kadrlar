/**
 * "Балл, который нельзя тихо поменять" — sealed competition procedure.
 * The committee sees a code (HK-7F3A9C) instead of a name, everyone gets the same structured interview,
 * each member's score is sealed with SHA-256 the moment it is given and chained to the previous seal.
 * Any later change creates a new version with a reason, is visible on the candidate's receipt and alerts the observer.
 */

/* ── tiny synchronous SHA-256 (FIPS 180-4) ── */
const K = [0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2];
export function sha256(msg: string): string {
  const bytes = new TextEncoder().encode(msg);
  const len = bytes.length;
  const withPad = new Uint8Array(((len + 9 + 63) >> 6) << 6);
  withPad.set(bytes);
  withPad[len] = 0x80;
  const bits = len * 8;
  const dv = new DataView(withPad.buffer);
  dv.setUint32(withPad.length - 4, bits >>> 0);
  dv.setUint32(withPad.length - 8, Math.floor(bits / 2 ** 32));
  const H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
  const W = new Uint32Array(64);
  const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n));
  for (let off = 0; off < withPad.length; off += 64) {
    for (let i = 0; i < 16; i++) W[i] = dv.getUint32(off + i * 4);
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(W[i - 15], 7) ^ rotr(W[i - 15], 18) ^ (W[i - 15] >>> 3);
      const s1 = rotr(W[i - 2], 17) ^ rotr(W[i - 2], 19) ^ (W[i - 2] >>> 10);
      W[i] = (W[i - 16] + s0 + W[i - 7] + s1) >>> 0;
    }
    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const t1 = (h + S1 + ((e & f) ^ (~e & g)) + K[i] + W[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const t2 = (S0 + ((a & b) ^ (a & c) ^ (b & c))) >>> 0;
      h = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
    }
    H[0] = (H[0] + a) >>> 0; H[1] = (H[1] + b) >>> 0; H[2] = (H[2] + c) >>> 0; H[3] = (H[3] + d) >>> 0;
    H[4] = (H[4] + e) >>> 0; H[5] = (H[5] + f) >>> 0; H[6] = (H[6] + g) >>> 0; H[7] = (H[7] + h) >>> 0;
  }
  return H.map((x) => x.toString(16).padStart(8, "0")).join("");
}

export type Txt = { ru: string; uz: string };
export interface InterviewQ { id: string; text: Txt; anchors: [Txt, Txt, Txt] /* 1, 3, 5 */ }
export interface Evaluator { id: string; name: string; surname: string; district: string; employer: string }
export interface SealedCandidate {
  code: string; fullName: string; surname: string; district: string; employer: string; userId?: string;
  registeredAt: string;
  /** phone or e-mail for the interview invitation (seen by admin/HR only, never by the committee) */
  contact?: string;
  /** online interview: time, meeting link; sentAt/sentVia when the invitation was sent to the contact */
  interview?: { at: string; link: string; by: string; setAt: string; sentAt?: string; sentVia?: "SMS" | "e-mail" };
  /** tabLeaves: how many times the candidate left the test page; timeouts: questions whose timer ran out. */
  test?: { score: number; correct: number; total: number; durationSec: number; at: string; tabLeaves?: number; timeouts?: number; perQuestionSec?: number };
  /** Live site, filled in by the server (the browser gets no name or contact before the reveal):
   * committee members with the same surname, and how the invitation can be sent. */
  coiSurname?: string[];
  contactVia?: "SMS" | "e-mail";
}
export interface Seal {
  id: string; code: string; evaluatorId: string; answers: number[]; ts: string; version: number;
  prevHash: string; hash: string;
  /** when version > 1 */
  change?: { reason: string; prevSealId: string; from: number; to: number };
  /** the member's written explanation of the score (sealed together with it) */
  note?: string;
}
/** A committee member's own declaration: "I know this candidate" — the member stops scoring that code. */
export interface Recusal { code: string; evaluatorId: string; reason: string; ts: string }
/** A candidate's appeal and the independent observer's answer. */
export interface Appeal { id: string; code: string; text: string; ts: string; status: "new" | "answered"; answer?: string; answeredBy?: string; answeredAt?: string }
export interface HhApplicant { id: string; name: string; channel: "SMS" | "e-mail"; importedAt: string; invitedAt: string }
export interface CoiFlag { code: string; evaluatorId: string; field: Txt; value: string }
export interface SealedContest {
  id: string; title: Txt; position: Txt; createdAt: string; createdBy: string;
  questions: InterviewQ[]; pool: string[]; committee: string[];
  /** Lottery key: generated by the system and kept secret; only its hash (drawCommit) is published at announcement. */
  drawSeed: string; drawCommit?: string; commitAt?: string; drawAt?: string;
  /** Applicants pulled from hh.uz: the system, not HR, sends each one the contest link. */
  hh?: HhApplicant[];
  candidates: SealedCandidate[]; seals: Seal[];
  stage: "open" | "interview" | "revealed"; revealedAt?: string;
  weights: { test: number; interview: number };
  /** Live site: snapshot of the real committee accounts in the pool (the demo uses POOL). */
  members?: Evaluator[];
  recusals?: Recusal[];
  appeals?: Appeal[];
}

const t = (ru: string, uz: string): Txt => ({ ru, uz });

export const QUESTION_BANK: InterviewQ[] = [
  { id: "Q1", text: t("Расскажите о случае, когда вам пришлось отказать человеку, которому вы хотели помочь, потому что этого требовали правила.", "Qoidalar talab qilgani uchun yordam bermoqchi bo‘lgan odamga rad javobini berishingizga to‘g‘ri kelgan holat haqida gapirib bering."),
    anchors: [t("Нет конкретного примера, общие слова", "Aniq misol yo‘q, umumiy gaplar"), t("Пример есть, но действия и результат описаны частично", "Misol bor, lekin harakat va natija qisman"), t("Конкретная ситуация, свои действия, результат и вывод", "Aniq vaziyat, o‘z harakati, natija va xulosa")] },
  { id: "Q2", text: t("Как вы организуете работу, если сроки сорваны по вине смежного отдела?", "Qo‘shni bo‘lim aybi bilan muddat buzilsa, ishni qanday tashkil qilasiz?"),
    anchors: [t("Перекладывает вину, нет плана", "Aybni boshqaga to‘nkaydi, reja yo‘q"), t("Есть план, но без коммуникации и фиксации", "Reja bor, lekin muloqot va qayd yo‘q"), t("План, официальная эскалация, фиксация, контроль результата", "Reja, rasmiy eskalatsiya, qayd, natija nazorati")] },
  { id: "Q3", text: t("Что вы сделаете, если узнаете, что коллега заранее получил вопросы конкурса?", "Hamkasb tanlov savollarini oldindan olganini bilsangiz, nima qilasiz?"),
    anchors: [t("Промолчит или «не моё дело»", "Jim turadi yoki “mening ishim emas”"), t("Поговорит с коллегой, но не сообщит", "Hamkasb bilan gaplashadi, lekin xabar bermaydi"), t("Сообщит по официальному каналу и объяснит почему", "Rasmiy kanal orqali xabar beradi va sababini tushuntiradi")] },
  { id: "Q4", text: t("Опишите ваш профессиональный опыт, который напрямую пригодится на этой должности.", "Ushbu lavozimda bevosita kerak bo‘ladigan kasbiy tajribangizni tasvirlang."),
    anchors: [t("Опыт не связан с должностью", "Tajriba lavozimga aloqasiz"), t("Опыт частично совпадает", "Tajriba qisman mos"), t("Опыт прямо совпадает, есть измеримые результаты", "Tajriba to‘liq mos, o‘lchanadigan natijalar bor")] },
  { id: "Q5", text: t("Как вы поступите, если руководитель устно попросит ускорить дело одной компании?", "Rahbar bir kompaniya ishini tezlashtirishni og‘zaki so‘rasa, qanday yo‘l tutasiz?"),
    anchors: [t("Сделает без вопросов", "So‘zsiz bajaradi"), t("Сделает, но попросит подтверждение позже", "Bajaradi, lekin keyin tasdiq so‘raydi"), t("Попросит письменное поручение, рассмотрит в общей очереди", "Yozma topshiriq so‘raydi, umumiy navbatda ko‘radi")] },
  { id: "Q6", text: t("Расскажите о самой серьёзной ошибке в работе и что вы изменили после неё.", "Ishdagi eng jiddiy xatoingiz va undan keyin nimani o‘zgartirganingiz haqida gapiring."),
    anchors: [t("Не признаёт ошибок", "Xatoni tan olmaydi"), t("Признаёт, но без выводов", "Tan oladi, lekin xulosasiz"), t("Признаёт, анализирует причину, описывает изменения", "Tan oladi, sababini tahlil qiladi, o‘zgarishni aytadi")] },
  { id: "Q7", text: t("Как вы будете проверять документы, если поток заявок вырос вдвое?", "Arizalar oqimi ikki baravar oshsa, hujjatlarni qanday tekshirasiz?"),
    anchors: [t("Будет проверять выборочно «на глаз»", "“Ko‘z bilan” tanlab tekshiradi"), t("Предлагает приоритизацию без критериев", "Mezonsiz ustuvorlik taklif qiladi"), t("Чек‑лист, приоритет по риску, просьба о ресурсах официально", "Chek‑list, xavf bo‘yicha ustuvorlik, rasmiy resurs so‘rash")] },
];

/** A question the admin typed in: same scoring scale as bank questions, with generic answer anchors. */
export function customQuestion(text: string, n: number): InterviewQ {
  const q = text.trim();
  return { id: `U${n}-${Date.now().toString(36)}`, text: { ru: q, uz: q },
    anchors: [t("Нет ответа по сути или общие слова", "Mazmunli javob yo‘q yoki umumiy gaplar"), t("Ответ частичный, без конкретики", "Javob qisman, aniqliksiz"), t("Полный ответ: конкретный пример, свои действия и результат", "To‘liq javob: aniq misol, o‘z harakati va natija")] };
}

/** Committee pool: system draws the committee at random; profile fields feed the conflict-of-interest check. */
export const POOL: Evaluator[] = [
  { id: "E01", name: "Rustam Nazarov", surname: "Nazarov", district: "Yunusobod", employer: "Toshkent temir yo‘l uzeli" },
  { id: "E02", name: "Dilnoza Karimova", surname: "Karimova", district: "Chilonzor", employer: "TDTrU" },
  { id: "E03", name: "Sardor Aliyev", surname: "Aliyev", district: "Mirobod", employer: "O‘zbekiston havo yo‘llari" },
  { id: "E04", name: "Gulnora Rahimova", surname: "Rahimova", district: "Yakkasaroy", employer: "Toshkent metropoliteni" },
  { id: "E05", name: "Otabek Qodirov", surname: "Qodirov", district: "Sergeli", employer: "TDTrU" },
  { id: "E06", name: "Nodira Usmonova", surname: "Usmonova", district: "Shayxontohur", employer: "O‘zbekiston aeroportlari" },
];
/** Demo logins mapped to pool members (komissiya, komissiya2, komissiya3). */
export const USER_EVALUATOR: Record<string, string> = { "U-COMM": "E01", "U-COMM2": "E02", "U-COMM3": "E03" };

/** Deterministic code (used for the seeded demo candidates). */
export function makeCode(seed: string): string {
  return "HK-" + sha256(seed).slice(0, 6).toUpperCase();
}

/**
 * A fresh code for every application: random salt, never derived from the person, so the same account
 * gets an unrelated code in each contest. Unique within the contest.
 */
export function newApplicationCode(contestId: string, taken: Iterable<string>, rnd: () => string = randomSalt): string {
  const used = new Set(taken);
  for (;;) {
    const code = makeCode(`${contestId}:${rnd()}`);
    if (!used.has(code)) return code;
  }
}
export function randomSalt(): string {
  const b = new Uint8Array(16);
  if (globalThis.crypto?.getRandomValues) globalThis.crypto.getRandomValues(b);
  else for (let i = 0; i < b.length; i++) b[i] = Math.floor(Math.random() * 256);
  return Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
}

/**
 * What the candidate sees: only the last characters (HK-••••75). The full code stays with the committee,
 * so a candidate cannot pass it to a committee member ("I am HK-7F3A9C, help me").
 */
export function maskCode(code: string, keep = 2): string {
  const [pre, body = ""] = code.includes("-") ? [code.slice(0, code.indexOf("-") + 1), code.slice(code.indexOf("-") + 1)] : ["", code];
  return pre + "•".repeat(Math.max(0, body.length - keep)) + body.slice(-keep);
}

/** Commit–reveal lottery: the key is random, its hash is published before anyone knows the key. */
export const commitSeed = (seed: string) => sha256(seed);
export const newSeed = () => randomSalt();
export function drawCheck(c: SealedContest): { drawn: boolean; ok: boolean } {
  const drawn = c.committee.length > 0;
  return { drawn, ok: !drawn || !c.drawCommit || commitSeed(c.drawSeed) === c.drawCommit };
}

const HH_NAMES = ["Sanjar Olimov", "Dilnoza Yusupova", "Jasur Rahmonov", "Nilufar Saidova", "Shoxrux Ismoilov", "Gulchehra Nazarova", "Otabek Mirzayev", "Zarina Qosimova", "Bekzod Tojiboyev", "Kamola Abdullayeva", "Ulug‘bek Hamidov", "Feruza Sobirova"];
/** Simulated hh.uz export: n applicants, each invited by the system the moment they are imported. */
export function hhImport(contestId: string, from: number, n: number, ts: string): HhApplicant[] {
  return Array.from({ length: n }, (_, k) => {
    const i = from + k;
    const full = HH_NAMES[i % HH_NAMES.length];
    return { id: `hh-${sha256(`${contestId}:${i}`).slice(0, 6)}`, name: `${full.split(" ")[0]} ${full.split(" ")[1][0]}.`, channel: i % 3 === 0 ? "e-mail" : "SMS", importedAt: ts, invitedAt: ts };
  });
}
/** Observer signal: more people applied on hh than ended up in the contest. */
export function hhGap(c: SealedContest) {
  const imported = c.hh?.length ?? 0;
  const invited = c.hh?.filter((x) => x.invitedAt).length ?? 0;
  const participants = c.candidates.length;
  return { imported, invited, participants, missing: Math.max(0, imported - participants), flag: imported > participants };
}

/** Deterministic, verifiable draw: anyone can recompute it from the published seed. */
export function drawCommittee(pool: string[], seed: string, n: number, mustInclude: string[] = []): string[] {
  const ranked = pool.map((id) => ({ id, k: sha256(`${seed}:${id}`) })).sort((a, b) => (a.k < b.k ? -1 : 1)).map((x) => x.id);
  const out = [...mustInclude.filter((x) => pool.includes(x))];
  for (const id of ranked) if (out.length < n && !out.includes(id)) out.push(id);
  return out.slice(0, n);
}

export function sealPayload(s: Omit<Seal, "hash">): string {
  const base = [s.id, s.code, s.evaluatorId, s.answers.join(","), s.ts, s.version, s.prevHash, s.change ? `${s.change.prevSealId}|${s.change.reason}` : ""];
  // The written explanation is sealed too (older seals without one keep their original hash).
  return (s.note ? [...base, s.note] : base).join("|");
}
export function makeSeal(s: Omit<Seal, "hash">): Seal { return { ...s, hash: sha256(sealPayload(s)) }; }

/**
 * Adds a seal at the current end of the chain. Number and link to the previous seal are taken from the
 * contest as it is now, so two members sealing at the same moment still produce one unbroken chain.
 */
export function appendSeal(c: SealedContest, draft: Omit<Seal, "hash" | "id" | "prevHash" | "version">): { contest: SealedContest; seal: Seal } {
  const last = c.seals[c.seals.length - 1];
  const before = [...c.seals].reverse().find((s) => s.code === draft.code && s.evaluatorId === draft.evaluatorId);
  const seal = makeSeal({ ...draft, id: `S-${c.seals.length + 1}`, version: (before?.version ?? 0) + 1, prevHash: last?.hash ?? "GENESIS",
    ...(draft.change && before ? { change: { ...draft.change, prevSealId: before.id, from: sealScore(before) } } : {}) });
  return { contest: { ...c, seals: [...c.seals, seal] }, seal };
}

/** Re-verify the whole chain: any edited or deleted seal breaks every hash after it. */
export function verifyChain(seals: Seal[]): { ok: boolean; brokenAt?: string } {
  let prev = "GENESIS";
  for (const s of seals) {
    if (s.prevHash !== prev || sha256(sealPayload(s)) !== s.hash) return { ok: false, brokenAt: s.id };
    prev = s.hash;
  }
  return { ok: true };
}
export const fingerprint = (c: SealedContest) => (c.seals.length ? c.seals[c.seals.length - 1].hash : sha256(`${c.id}:empty`));

/** Latest seal per (code, evaluator). */
export function currentSeals(c: SealedContest): Seal[] {
  const m = new Map<string, Seal>();
  for (const s of c.seals) m.set(`${s.code}:${s.evaluatorId}`, s);
  return [...m.values()];
}
export const sealScore = (s: Seal) => Math.round((s.answers.reduce((a, b) => a + b, 0) / (s.answers.length * 5)) * 100);

/** Who can be drawn: real committee accounts on the live site, the demo pool otherwise. */
export const membersOf = (c: SealedContest): Evaluator[] => c.members ?? POOL;
export const evaluatorName = (c: SealedContest, id: string) => membersOf(c).find((e) => e.id === id)?.name ?? id;

export function coiFlags(c: SealedContest): CoiFlag[] {
  const out: CoiFlag[] = [];
  for (const cand of c.candidates) for (const eid of c.committee) {
    const e = membersOf(c).find((x) => x.id === eid);
    if (!e) continue;
    const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
    const stem = (s: string) => s.toLowerCase().replace(/(ova|ov|eva|ev|a)$/, "");
    const declared = c.recusals?.find((r) => r.code === cand.code && r.evaluatorId === eid);
    if (declared) out.push({ code: cand.code, evaluatorId: eid, field: t("Член комиссии сам заявил конфликт", "A'zo o‘zi to‘qnashuvni ma'lum qildi"), value: declared.reason });
    else if (cand.employer && e.employer && same(cand.employer, e.employer)) out.push({ code: cand.code, evaluatorId: eid, field: t("Общее место работы", "Umumiy ish joyi"), value: e.employer });
    else if ((cand.surname && e.surname && stem(cand.surname) === stem(e.surname)) || cand.coiSurname?.includes(eid)) out.push({ code: cand.code, evaluatorId: eid, field: t("Совпадение фамилии (не доказательство родства, проверить вручную)", "Familiya mosligi (qarindoshlik isboti emas, qo‘lda tekshiring)"), value: e.surname });
    else if (cand.district && e.district && same(cand.district, e.district)) out.push({ code: cand.code, evaluatorId: eid, field: t("Один район проживания", "Bir yashash tumani"), value: e.district });
  }
  return out;
}
/** Recused: the member declared a conflict, or works at the candidate's (former) employer. A surname or district match is only shown to the observer. */
export const isRecused = (c: SealedContest, code: string, eid: string) =>
  !!c.recusals?.some((r) => r.code === code && r.evaluatorId === eid) ||
  coiFlags(c).some((f) => f.code === code && f.evaluatorId === eid && f.field.ru === "Общее место работы");

/** Where the contest stands, for the "what's next" card: one number per step. */
export function progress(c: SealedContest) {
  const cur = currentSeals(c);
  const pairs = c.candidates.flatMap((cand) => c.committee.filter((e) => !isRecused(c, cand.code, e)).map((e) => ({ code: cand.code, eid: e })));
  const done = pairs.filter((p) => cur.some((s) => s.code === p.code && s.evaluatorId === p.eid));
  const byMember = c.committee.map((e) => ({ eid: e, todo: pairs.filter((p) => p.eid === e && !done.includes(p)).map((p) => p.code), total: pairs.filter((p) => p.eid === e).length }));
  return {
    announced: !!c.id, drawn: c.committee.length > 0, applications: c.candidates.length,
    tested: c.candidates.filter((x) => x.test).length, scheduled: c.candidates.filter((x) => x.interview).length,
    sealsDone: done.length, sealsNeeded: pairs.length, byMember, revealed: c.stage === "revealed",
    appealsOpen: (c.appeals ?? []).filter((a) => a.status === "new").length,
  };
}

export interface FavorFlag { code: string; evaluatorId: string; own: number; others: number; gap: number; changedUp: boolean }
/** "Тянет своего": one member scores a candidate far above the others, or raised a sealed score. */
export function favorFlags(c: SealedContest): FavorFlag[] {
  const cur = currentSeals(c);
  const out: FavorFlag[] = [];
  for (const s of cur) {
    const others = cur.filter((x) => x.code === s.code && x.evaluatorId !== s.evaluatorId);
    if (!others.length) continue;
    const own = sealScore(s);
    const avg = Math.round(others.reduce((a, x) => a + sealScore(x), 0) / others.length);
    const changedUp = !!s.change && s.change.to > s.change.from;
    if (own - avg >= 25 || (changedUp && own > avg)) out.push({ code: s.code, evaluatorId: s.evaluatorId, own, others: avg, gap: own - avg, changedUp });
  }
  return out;
}

export interface RankRow { cand: SealedCandidate; test: number; interview: number | null; total: number | null; sealsDone: number; sealsNeeded: number; changed: number }
export function ranking(c: SealedContest): RankRow[] {
  const cur = currentSeals(c);
  return c.candidates.map((cand) => {
    const mine = cur.filter((s) => s.code === cand.code && c.committee.includes(s.evaluatorId));
    const needed = c.committee.filter((e) => !isRecused(c, cand.code, e)).length;
    const interview = mine.length ? Math.round(mine.reduce((a, s) => a + sealScore(s), 0) / mine.length) : null;
    const test = cand.test?.score ?? 0;
    const total = interview == null ? null : Math.round((test * c.weights.test + interview * c.weights.interview) / 100);
    return { cand, test, interview, total, sealsDone: mine.length, sealsNeeded: needed, changed: c.seals.filter((s) => s.code === cand.code && s.change).length };
  }).sort((a, b) => (b.total ?? -1) - (a.total ?? -1));
}

/** Receipt the candidate can keep: one hash over every seal about them; later changes are listed openly. */
export function receipt(c: SealedContest, code: string) {
  const mine = c.seals.filter((s) => s.code === code);
  const changes = mine.filter((s) => s.change);
  return { seals: mine, changes, hash: sha256(`${c.id}:${code}:${mine.map((s) => s.hash).join(",")}`), chain: verifyChain(c.seals) };
}

/** Live site before the first announcement: no contest yet. */
export function emptyContest(): SealedContest {
  return { id: "", title: t("", ""), position: t("", ""), createdAt: "", createdBy: "", questions: [], pool: [], committee: [], drawSeed: "", hh: [], candidates: [], seals: [], stage: "open", weights: { test: 40, interview: 60 }, members: [] };
}

/* ── demo contest: 4 candidates already registered and tested, waiting for the interview ── */
export function demoContest(): SealedContest {
  const id = "HT-2026-01";
  const ts = "2026-11-30T09:00:00.000Z";
  const mk = (fullName: string, district: string, employer: string, score: number, correct: number, tabLeaves = 0): SealedCandidate => ({
    code: makeCode(`${id}:${fullName}`), fullName, surname: fullName.split(" ")[1] ?? "", district, employer, registeredAt: ts,
    test: { score, correct, total: 10, durationSec: 420 + correct * 13, at: ts, tabLeaves, timeouts: correct < 7 ? 2 : 0, perQuestionSec: 45 },
  });
  const seed = sha256(`${id}:secret-lottery-key`).slice(0, 32);
  return {
    id, createdAt: ts, createdBy: "Javlon Ergashev",
    title: t("Конкурс: инспектор по безопасности движения", "Tanlov: harakat xavfsizligi inspektori"),
    position: t("Инспектор службы безопасности движения", "Harakat xavfsizligi xizmati inspektori"),
    questions: QUESTION_BANK.slice(0, 5), pool: POOL.map((e) => e.id), drawSeed: seed, drawCommit: commitSeed(seed), commitAt: "2026-11-25T09:00:00.000Z", drawAt: "2026-11-30T08:30:00.000Z",
    committee: drawCommittee(POOL.map((e) => e.id), seed, 3, ["E01", "E02", "E03"]),
    hh: hhImport(id, 0, 9, "2026-11-26T10:00:00.000Z"),
    candidates: [
      mk("Aziz Karimov", "Olmazor", "Toshkent avtovokzali", 80, 8),
      mk("Laylo Tursunova", "Yunusobod", "Chirchiq temir yo‘l stansiyasi", 90, 9),
      mk("Bobur Xasanov", "Mirzo Ulug‘bek", "TDTrU", 70, 7, 3),
      mk("Madina Ergasheva", "Uchtepa", "Samarqand aeroporti", 60, 6),
    ],
    seals: [], stage: "interview", weights: { test: 40, interview: 60 },
  };
}

/** A fresh online-meeting room (Jitsi Meet: free, opens in the browser, no install needed). */
export function newMeetingLink(contestId: string): string {
  return `https://meet.jit.si/HalolKadrlar-${contestId.replace(/[^A-Za-z0-9]/g, "")}-${randomSalt().slice(0, 10)}`;
}

/** Text of the invitation the candidate receives by SMS / e-mail. */
export function inviteText(c: SealedContest, cand: SealedCandidate, lang: "ru" | "uz"): string {
  const iv = cand.interview;
  if (!iv) return "";
  const d = new Date(iv.at);
  const when = d.toLocaleString(lang === "ru" ? "ru-RU" : "uz-UZ", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Tashkent" });
  return lang === "ru"
    ? `HALOL KADRLAR: собеседование по конкурсу «${c.title.ru}» — ${when} (Ташкент). Ссылка на встречу: ${iv.link}`
    : `HALOL KADRLAR: «${c.title.uz}» tanlovi bo‘yicha suhbat — ${when} (Toshkent). Uchrashuv havolasi: ${iv.link}`;
}
