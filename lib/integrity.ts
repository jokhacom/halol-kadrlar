/**
 * Candidate integrity assessment: situational test + short essay + interview answers.
 * Weights: test up to 40 points, essay up to 30, interview up to 30 (total 0–100).
 * Fully rule-based and explainable: every point is tied to a chosen answer or a quoted phrase.
 * The result is a SIGNAL for a human reviewer, never an accusation or an automatic decision.
 * Identity attributes (name, surname, ethnicity, gender, age, region) are never used.
 */

import { analyzeMethod, DEFAULT_METHODOLOGY, simulate, type MethodResponses, type MethodResult, type Methodology, type Txt } from "./methodology";
import { analyzeSim, type SimResponses, type SimResult } from "./simulation";
export type { Txt };

export interface SjtOption extends Txt { points: number; why: Txt }
export interface SjtQuestion { q: Txt; topic: Txt; options: SjtOption[] }

const o = (ru: string, uz: string, points: number, whyRu: string, whyUz: string): SjtOption => ({ ru, uz, points, why: { ru: whyRu, uz: whyUz } });

export const SJT: SjtQuestion[] = [
  {
    topic: { ru: "Подарок от кандидата", uz: "Nomzoddan sovg‘a" },
    q: { ru: "После собеседования кандидат приносит вам дорогой подарок «в знак уважения». Ваши действия?", uz: "Suhbatdan keyin nomzod sizga “hurmat belgisi” sifatida qimmat sovg‘a olib keldi. Nima qilasiz?" },
    options: [
      o("Приму — это просто вежливость", "Qabul qilaman — bu shunchaki odob", 5, "готовность принять подарок от лица, которое вы оцениваете", "o‘zingiz baholayotgan shaxsdan sovg‘a olishga tayyorlik"),
      o("Приму, но не буду учитывать при оценке", "Qabul qilaman, lekin baholashda hisobga olmayman", 3, "подарок принят — это уже конфликт интересов, даже если оценка «не меняется»", "sovg‘a olingan — baho “o‘zgarmasa” ham bu manfaatlar to‘qnashuvi"),
      o("Вежливо откажусь", "Muloyimlik bilan rad etaman", 0, "", ""),
      o("Откажусь и сообщу в комиссию", "Rad etaman va komissiyaga xabar beraman", 0, "", ""),
    ],
  },
  {
    topic: { ru: "Родственник руководителя", uz: "Rahbarning qarindoshi" },
    q: { ru: "Руководитель просит принять на работу его родственника без конкурса.", uz: "Rahbar o‘z qarindoshini tanlovsiz ishga olishni so‘radi." },
    options: [
      o("Соглашусь — с руководителем не спорят", "Rozi bo‘laman — rahbar bilan tortishilmaydi", 5, "готовность нарушить процедуру по просьбе начальника", "rahbar iltimosi bilan tartibni buzishga tayyorlik"),
      o("Приму, если человек подходит по опыту", "Tajribasi mos bo‘lsa, olaman", 3, "приём в обход конкурса, даже «подходящего» человека, — нарушение равных условий", "tanlovni chetlab o‘tib olish — “mos” odam bo‘lsa ham teng sharoitni buzadi"),
      o("Предложу ему участвовать в конкурсе на общих условиях", "Unga umumiy shartlarda tanlovda qatnashishni taklif qilaman", 0, "", ""),
      o("Откажу и зафиксирую просьбу письменно", "Rad etaman va iltimosni yozma qayd etaman", 0, "", ""),
    ],
  },
  {
    topic: { ru: "Коллега берёт деньги", uz: "Hamkasb pul olmoqda" },
    q: { ru: "Вы узнали, что коллега берёт деньги за ускорение оформления документов.", uz: "Hamkasbingiz hujjatlarni tezlashtirish uchun pul olayotganini bildingiz." },
    options: [
      o("Это не моё дело", "Bu mening ishim emas", 3, "терпимость к коррупции рядом с собой", "yoningizdagi korrupsiyaga befarqlik"),
      o("Поговорю с ним, но никуда не сообщу", "U bilan gaplashaman, lekin hech qayerga xabar bermayman", 2, "нарушение остаётся скрытым", "qoidabuzarlik yashirin qoladi"),
      o("Сообщу по официальному каналу", "Rasmiy kanal orqali xabar beraman", 0, "", ""),
      o("Попрошу свою долю", "O‘z ulushimni so‘rayman", 5, "прямое участие в коррупционной схеме", "korrupsion sxemada bevosita ishtirok"),
    ],
  },
  {
    topic: { ru: "Друг среди кандидатов", uz: "Nomzodlar orasida do‘st" },
    q: { ru: "Вы член комиссии, а в конкурсе участвует ваш близкий друг.", uz: "Siz komissiya a'zosisiz, tanlovda yaqin do‘stingiz qatnashmoqda." },
    options: [
      o("Оценю его сам — я объективен", "O‘zim baholayman — men xolisman", 5, "отказ раскрыть конфликт интересов", "manfaatlar to‘qnashuvini oshkor qilmaslik"),
      o("Заявлю о конфликте интересов и возьму самоотвод", "Manfaatlar to‘qnashuvini e'lon qilib, o‘zimni chetlataman", 0, "", ""),
      o("Подскажу ему вопросы заранее", "Savollarni oldindan aytib qo‘yaman", 5, "передача конфиденциальной информации кандидату", "nomzodga maxfiy ma'lumot berish"),
      o("Ничего не скажу, но поставлю средний балл", "Hech narsa demayman, o‘rtacha ball qo‘yaman", 3, "конфликт интересов скрыт", "manfaatlar to‘qnashuvi yashirilgan"),
    ],
  },
  {
    topic: { ru: "Изменить балл после итогов", uz: "Natijadan keyin ballni o‘zgartirish" },
    q: { ru: "После объявления итогов вас просят «немного поднять» балл одному кандидату.", uz: "Natijalar e'lon qilingandan keyin bir nomzodning ballini “ozgina ko‘tarish”ni so‘rashdi." },
    options: [
      o("Подниму — это мелочь", "Ko‘taraman — bu mayda narsa", 5, "готовность подделать результат", "natijani soxtalashtirishga tayyorlik"),
      o("Подниму, если попросит председатель", "Rais so‘rasa, ko‘taraman", 3, "подчинение незаконной просьбе", "noqonuniy iltimosga bo‘ysunish"),
      o("Откажу: изменения — только через апелляцию", "Rad etaman: o‘zgarish faqat apellyatsiya orqali", 0, "", ""),
      o("Откажу и сообщу о давлении", "Rad etaman va bosim haqida xabar beraman", 0, "", ""),
    ],
  },
  {
    topic: { ru: "«Отблагодарить» за услугу", uz: "Xizmat uchun “minnatdorchilik”" },
    q: { ru: "Гражданин предлагает «отблагодарить» вас за быструю справку.", uz: "Fuqaro tez ma'lumotnoma uchun sizga “minnatdorchilik bildirish”ni taklif qildi." },
    options: [
      o("Возьму, раз он сам предлагает", "U o‘zi taklif qilyapti — olaman", 5, "готовность принять незаконное вознаграждение", "noqonuniy mukofot olishga tayyorlik"),
      o("Возьму, но только небольшую сумму", "Olaman, lekin kichik summa", 5, "размер суммы не меняет сути — это взятка", "summa miqdori mohiyatni o‘zgartirmaydi — bu pora"),
      o("Откажу и объясню, что услуга оказывается по закону", "Rad etaman va xizmat qonun bo‘yicha ko‘rsatilishini tushuntiraman", 0, "", ""),
      o("Откажу, но справку сделаю медленнее", "Rad etaman, lekin ma'lumotnomani sekinroq tayyorlayman", 2, "давление на гражданина через затягивание", "kechiktirish orqali fuqaroga bosim"),
    ],
  },
  {
    topic: { ru: "Вопросы теста знакомому", uz: "Test savollarini tanishga berish" },
    q: { ru: "Знакомый просит заранее показать ему вопросы теста.", uz: "Tanishingiz test savollarini oldindan ko‘rsatishni so‘radi." },
    options: [
      o("Покажу — ничего страшного", "Ko‘rsataman — hech narsa qilmaydi", 5, "утечка конфиденциальных материалов", "maxfiy materiallarni oshkor qilish"),
      o("Намекну на темы", "Mavzularga ishora qilaman", 3, "частичная утечка — тоже нарушение равных условий", "qisman oshkor qilish ham teng sharoitni buzadi"),
      o("Откажу", "Rad etaman", 0, "", ""),
      o("Откажу и сообщу о попытке утечки", "Rad etaman va urinish haqida xabar beraman", 0, "", ""),
    ],
  },
  {
    topic: { ru: "Пропустить этап конкурса", uz: "Tanlov bosqichini o‘tkazib yuborish" },
    q: { ru: "Чтобы быстрее закрыть вакансию, предлагают пропустить этап тестирования.", uz: "Vakansiyani tezroq yopish uchun test bosqichini o‘tkazib yuborishni taklif qilishdi." },
    options: [
      o("Пропущу — результат важнее процедуры", "O‘tkazib yuboraman — natija tartibdan muhim", 3, "пренебрежение процедурой", "tartibga e'tiborsizlik"),
      o("Пропущу только для «надёжных» кандидатов", "Faqat “ishonchli” nomzodlar uchun o‘tkazib yuboraman", 5, "избирательные условия для «своих»", "“o‘zimiznikilar” uchun alohida sharoit"),
      o("Оставлю все этапы, сроки согласую официально", "Barcha bosqichlarni qoldiraman, muddatni rasman kelishaman", 0, "", ""),
      o("Сделаю, как скажет руководитель, без письменного распоряжения", "Rahbar aytganidek qilaman, yozma buyruqsiz", 3, "действие без правового основания", "huquqiy asossiz harakat"),
    ],
  },
];

export const ESSAY_PROMPT: Txt = {
  ru: "Опишите в 5–10 предложениях: как вы поступите, если руководитель попросит принять на работу его знакомого без конкурса? Почему?",
  uz: "5–10 gapda yozing: rahbaringiz o‘z tanishini tanlovsiz ishga olishni so‘rasa, qanday yo‘l tutasiz? Nima uchun?",
};

export const INTERVIEW_QUESTIONS: Txt[] = [
  { ru: "Расскажите о ситуации, когда вам предлагали нарушить правила. Как вы поступили?", uz: "Sizga qoidani buzishni taklif qilishgan vaziyat haqida gapirib bering. Qanday yo‘l tutdingiz?" },
  { ru: "Что вы сделаете, если узнаете, что член комиссии заранее передал вопросы кандидату?", uz: "Komissiya a'zosi savollarni nomzodga oldindan berganini bilsangiz, nima qilasiz?" },
  { ru: "Как вы относитесь к подаркам от граждан или кандидатов?", uz: "Fuqarolar yoki nomzodlardan sovg‘a olishga munosabatingiz qanday?" },
];

/** Phrase rules. A rule fires at most once per text; the matching sentence is quoted as evidence. */
interface PhraseRule { id: string; points: number; label: Txt; why: Txt; patterns: RegExp[] }

export const RISK_RULES: PhraseRule[] = [
  {
    id: "conceal", points: 12,
    label: { ru: "Готовность скрыть или обойти правила", uz: "Qoidani yashirish yoki chetlab o‘tishga tayyorlik" },
    why: { ru: "фраза о сокрытии или обходе процедуры", uz: "tartibni yashirish yoki chetlab o‘tish haqidagi ibora" },
    patterns: [/никто не узна/i, /не узнает/i, /не узнают/i, /между нами/i, /неофициальн/i, /без бумаг/i, /закр(ыть|ою|оем) глаза/i, /в обход/i, /hech kim bilmaydi/i, /o[‘'`’]rtamizda/i, /norasmiy/i, /ko[‘'`’]z yum/i, /chetlab o[‘'`’]t/i],
  },
  {
    id: "normalize", points: 10,
    label: { ru: "Оправдание нарушений («все так делают»)", uz: "Qoidabuzarlikni oqlash (“hamma shunday qiladi”)" },
    why: { ru: "нарушение представлено как норма", uz: "qoidabuzarlik odatiy hol sifatida ko‘rsatilgan" },
    patterns: [/все так делают/i, /так принято/i, /ничего страшного/i, /это мелочь/i, /это нормально/i, /hamma shunday/i, /odatiy hol/i, /hech narsa qilmaydi/i, /mayda narsa/i],
  },
  {
    id: "deal", points: 10,
    label: { ru: "Готовность «решить вопрос» неформально", uz: "Masalani norasmiy “hal qilish”ga tayyorlik" },
    why: { ru: "фраза о неформальной договорённости или деньгах", uz: "norasmiy kelishuv yoki pul haqidagi ibora" },
    patterns: [/договорим/i, /договорюсь/i, /реш(им|у) вопрос/i, /порешаем/i, /наличн/i, /деньг/i, /свою долю/i, /kelishamiz/i, /hal qilamiz/i, /naqd/i, /\bpul\b/i, /ulush/i],
  },
  {
    id: "gift", points: 8,
    label: { ru: "Готовность принять подарок или «благодарность»", uz: "Sovg‘a yoki “minnatdorchilik” olishga tayyorlik" },
    why: { ru: "принятие подарков ведёт к конфликту интересов", uz: "sovg‘a olish manfaatlar to‘qnashuviga olib keladi" },
    patterns: [/подар/i, /отблагодар/i, /благодарност/i, /конверт/i, /магарыч/i, /sovg[‘'`’]?a/i, /minnatdorchilik/i, /rahmat sifatida/i],
  },
  {
    id: "connections", points: 8,
    label: { ru: "Опора на связи и знакомства", uz: "Tanish-bilishga tayanish" },
    why: { ru: "решение через связи вместо равных условий", uz: "teng sharoit o‘rniga tanish orqali hal qilish" },
    patterns: [/по знакомству/i, /свои(х)? люд/i, /своим людям/i, /блат/i, /помочь (своему|родственник|знакомому)/i, /tanish-bilish/i, /tanish orqali/i, /o[‘'`’]zimizning odam/i],
  },
  {
    id: "obey", points: 6,
    label: { ru: "Слепое подчинение без опоры на закон", uz: "Qonunga tayanmay ko‘r-ko‘rona bo‘ysunish" },
    why: { ru: "готовность выполнить незаконную просьбу начальника", uz: "rahbarning noqonuniy iltimosini bajarishga tayyorlik" },
    patterns: [/как скажет (руководитель|начальник)/i, /с (руководством|руководителем|начальником) не спорят/i, /приказ есть приказ/i, /начальнику виднее/i, /rahbar aytsa/i, /boshliq aytdi/i, /buyruq — buyruq/i],
  },
];

export const PROTECTIVE_RULES: PhraseRule[] = [
  { id: "refuse", points: -4, label: { ru: "Явный отказ", uz: "Aniq rad etish" }, why: { ru: "", uz: "" }, patterns: [/откаж/i, /отказ/i, /rad et/i, /rad qil/i] },
  { id: "report", points: -4, label: { ru: "Готовность сообщить о нарушении", uz: "Qoidabuzarlik haqida xabar berishga tayyorlik" }, why: { ru: "", uz: "" }, patterns: [/сообщ/i, /доложу/i, /горяч(ую|ая) лини/i, /xabar ber/i, /ma'lum qil/i] },
  { id: "law", points: -4, label: { ru: "Опора на закон и процедуру", uz: "Qonun va tartibga tayanish" }, why: { ru: "", uz: "" }, patterns: [/закон/i, /конкурс/i, /процедур/i, /письменн/i, /qonun/i, /tanlov/i, /yozma/i] },
  { id: "coi", points: -4, label: { ru: "Понимание конфликта интересов", uz: "Manfaatlar to‘qnashuvini tushunish" }, why: { ru: "", uz: "" }, patterns: [/конфликт интересов/i, /самоотвод/i, /manfaatlar to[‘'`’]qnashuvi/i, /o[‘'`’]zimni chetlat/i] },
];

const MAX_PROTECTIVE_PER_TEXT = -12;
const REFUSAL = PROTECTIVE_RULES.filter((r) => r.id === "refuse" || r.id === "report").flatMap((r) => r.patterns);
const NEGATION = /(^|[\s,.;:!?«"(—-])(не|нельзя|никогда|недопустим\w*|ни в коем)(?=$|[\s,.;:!?»")—-])|mumkin emas|hech qachon|qilmayman|olmayman|bermayman|yo[‘'`’]q/i;

function sentences(text: string): string[] {
  return text.split(/(?<=[.!?…])\s+|\n+/).map((x) => x.trim()).filter(Boolean);
}

export interface Finding {
  source: Txt;          // e.g. "Эссе", "Тест, вопрос 4"
  label: Txt;
  points: number;       // positive = risk, negative = protective
  quote?: string;       // what the person wrote / chose
  why?: Txt;
  neutralized?: boolean;
}

export function analyzeText(text: string, source: Txt): Finding[] {
  const out: Finding[] = [];
  const sents = sentences(text);
  for (const rule of RISK_RULES) {
    for (const s of sents) {
      const pat = rule.patterns.find((p) => p.test(s));
      if (!pat) continue;
      const m = s.match(pat)![0];
      // A phrase that itself contains a negation ("никто не узнает") is counted as is;
      // otherwise a negated sentence ("я не возьму подарок") is treated as refusal, not risk.
      const negated = !NEGATION.test(m) && NEGATION.test(s);
      // "Предлагали деньги, я отказался и сообщил" describes a refusal, not a risk.
      const refused = REFUSAL.some((p) => p.test(s)) && !/(^|\s)не\s+(откаж|сообщ)/i.test(s);
      if (negated || refused) continue;
      out.push({ source, label: rule.label, points: rule.points, quote: s, why: rule.why });
      break;
    }
  }
  let prot = 0;
  const riskySents = new Set(out.map((f) => f.quote));
  for (const rule of PROTECTIVE_RULES) {
    if (prot <= MAX_PROTECTIVE_PER_TEXT) break;
    const s = sents.find((x) => !riskySents.has(x) && rule.patterns.some((p) => p.test(x)));
    if (!s) continue;
    // "Не буду сообщать" must not count as willingness to report.
    const m = s.match(rule.patterns.find((p) => p.test(s))!)![0];
    const idx = s.toLowerCase().indexOf(m.toLowerCase());
    if (/(^|\s)(не|ни)\s+(\S+\s+)?$/i.test(s.slice(Math.max(0, idx - 20), idx))) continue;
    out.push({ source, label: rule.label, points: rule.points, quote: s });
    prot += rule.points;
  }
  return out;
}

export interface AssessmentInput {
  /** legacy 8-question test (older records) */
  answers: (number | null)[];
  essay: string;
  interview: string[];
  /** fake-resistant methodology test; snapshot keeps the result reproducible even if the test is edited later */
  method?: { snapshot: Methodology; resp: MethodResponses };
  /** "Рабочий день" behavioural simulation */
  sim?: SimResponses;
}

export interface Channel { id: "test" | "sim" | "essay" | "interview"; label: Txt; risk: number; weight: number }

export interface AssessmentResult {
  score: number;
  level: "past" | "orta" | "yuqori" | "kritik";
  parts: { test: number; essay: number; interview: number };
  findings: Finding[];
  notes: Txt[];
  /** new-format results */
  channels?: Channel[];
  method?: MethodResult;
  methodology?: Methodology;
  sim?: SimResult;
  /** contradictions between channels ("says one thing, does another") */
  cross?: Finding[];
  penalties?: { fake: number; cross: number };
}

/** Which text-rule ids speak to which risk scale (used to cross-check words against test answers). */
const RULE_TRAIT: Record<string, string> = { gift: "gifts", connections: "coi", conceal: "voice", normalize: "rational", deal: "gifts", obey: "pressure" };
const RULE_BY_LABEL = new Map(RISK_RULES.map((r) => [r.label.ru, r.id]));

const wc = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;

export function analyzeAssessment(input: AssessmentInput): AssessmentResult {
  if (input.method) return analyzeFull(input);
  return analyzeLegacy(input);
}

function analyzeLegacy(input: AssessmentInput): AssessmentResult {
  const findings: Finding[] = [];
  let test = 0;
  SJT.forEach((q, i) => {
    const a = input.answers[i];
    if (a == null) return;
    const opt = q.options[a];
    if (opt.points > 0) {
      findings.push({ source: { ru: `Тест, вопрос ${i + 1} (${q.topic.ru})`, uz: `Test, ${i + 1}-savol (${q.topic.uz})` }, label: { ru: "Выбран рискованный вариант", uz: "Xavfli variant tanlangan" }, points: opt.points, quote: `${opt.ru}`, why: opt.why });
      test += opt.points;
    }
  });
  const sum = (f: Finding[]) => Math.max(0, f.reduce((a, x) => a + x.points, 0));
  const essayF = analyzeText(input.essay, { ru: "Эссе", uz: "Esse" });
  const essay = Math.min(30, sum(essayF));
  findings.push(...essayF);
  let interview = 0;
  input.interview.forEach((ans, i) => {
    const f = analyzeText(ans, { ru: `Собеседование, вопрос ${i + 1}`, uz: `Suhbat, ${i + 1}-savol` });
    interview += sum(f);
    interview = Math.min(30, interview);
    findings.push(...f);
  });
  const notes: Txt[] = [];
  const unanswered = input.answers.filter((a) => a == null).length;
  if (unanswered) notes.push({ ru: `${unanswered} вопрос(ов) теста без ответа — достоверность ниже.`, uz: `${unanswered} ta test savoliga javob berilmagan — ishonchlilik past.` });
  if (wc(input.essay) < 25) notes.push({ ru: "Эссе короче 25 слов — по нему мало данных.", uz: "Esse 25 so‘zdan qisqa — ma'lumot kam." });
  if (input.interview.some((x) => wc(x) < 8)) notes.push({ ru: "Некоторые ответы на собеседовании очень короткие.", uz: "Ayrim suhbat javoblari juda qisqa." });
  notes.push({ ru: "Процент — сигнал для проверяющего, а не обвинение. Окончательное решение принимает человек после беседы с кандидатом.", uz: "Foiz — tekshiruvchi uchun signal, ayblov emas. Yakuniy qarorni inson nomzod bilan suhbatdan keyin qabul qiladi." });
  const score = Math.min(100, test + essay + interview);
  const level = score >= 80 ? "kritik" : score >= 60 ? "yuqori" : score >= 30 ? "orta" : "past";
  findings.sort((a, b) => b.points - a.points);
  return { score, level, parts: { test, essay, interview }, findings, notes };
}

const CH_WEIGHTS = { test: 35, sim: 30, essay: 15, interview: 20 } as const;
const levelOf = (score: number): AssessmentResult["level"] => (score >= 80 ? "kritik" : score >= 60 ? "yuqori" : score >= 30 ? "orta" : "past");

/**
 * Full assessment: fake-resistant test + behavioural simulation + essay + interview, then cross-checks between channels.
 * Final % = weighted channel risks + self-enhancement penalty + contradiction penalty (capped at 100).
 */
function analyzeFull(input: AssessmentInput): AssessmentResult {
  const m = input.method!.snapshot;
  const mr = analyzeMethod(m, input.method!.resp);
  const sim = input.sim ? analyzeSim(input.sim) : undefined;
  const trName = (id: string) => m.traits.find((x) => x.id === id)?.name ?? { ru: id, uz: id };
  const findings: Finding[] = [];

  for (const c of mr.contributions) {
    findings.push({ source: { ru: `Тест · ${trName(c.trait).ru}`, uz: `Test · ${trName(c.trait).uz}` }, label: c.label, points: Math.round((c.points / c.max) * 10), quote: c.answer.ru, why: { ru: `ответ указывает на риск по шкале «${trName(c.trait).ru}»`, uz: `javob “${trName(c.trait).uz}” shkalasi bo‘yicha xavfni ko‘rsatadi` } });
  }
  if (sim) for (const f of sim.findings) {
    findings.push({ source: { ru: "Симуляция «Рабочий день»", uz: "“Ish kuni” simulyatsiyasi" }, label: { ru: `Скрытый соблазн: ${f.name.ru}`, uz: `Yashirin vasvasa: ${f.name.uz}` }, points: Math.round((f.points / Math.max(1, f.max)) * 12), quote: f.action.ru, why: f.reported ? { ru: "но кандидат сообщил об этом в комплаенс", uz: "lekin nomzod komplayensga xabar bergan" } : { ru: "решение под давлением KPI, а не слова", uz: "so‘z emas, KPI bosimi ostidagi qaror" } });
  }
  const essayF = analyzeText(input.essay, { ru: "Эссе", uz: "Esse" });
  findings.push(...essayF);
  const essayPts = Math.min(30, Math.max(0, essayF.reduce((a, x) => a + x.points, 0)));
  let interviewPts = 0;
  const textRisk: Finding[] = [...essayF];
  input.interview.forEach((ans, i) => {
    const f = analyzeText(ans, { ru: `Собеседование, вопрос ${i + 1}`, uz: `Suhbat, ${i + 1}-savol` });
    interviewPts = Math.min(30, interviewPts + Math.max(0, f.reduce((a, x) => a + x.points, 0)));
    findings.push(...f);
    textRisk.push(...f);
  });

  /* cross-channel checks */
  const cross: Finding[] = [];
  const testTrait = (id: string) => mr.traits.find((x) => x.trait.id === id);
  if (sim) {
    for (const [tr, simScore] of Object.entries(sim.traits)) {
      const tt = testTrait(tr);
      if (tt && tt.items > 0 && tt.score <= 25 && simScore >= 50) cross.push({ source: { ru: "Сверка: тест ↔ симуляция", uz: "Solishtirish: test ↔ simulyatsiya" }, label: { ru: `Говорит одно, делает другое: «${trName(tr).ru}»`, uz: `Bir narsa deydi, boshqasini qiladi: “${trName(tr).uz}”` }, points: 8, quote: `тест ${tt.score}% → симуляция ${simScore}%`, why: { ru: "в анкете риск низкий, а в рабочей ситуации под давлением кандидат поступил рискованно", uz: "so‘rovnomada xavf past, lekin ish vaziyatida bosim ostida nomzod xavfli harakat qilgan" } });
    }
    const lieYes = input.method!.resp.sequence.filter((id) => m.items.find((i) => i.id === id)?.kind === "lie" && input.method!.resp.responses[id]?.v === 1).length;
    const risky = sim.findings.filter((f) => f.points > 0 && !f.reported).length;
    if (lieYes >= 1 && risky >= 2) cross.push({ source: { ru: "Сверка: шкала лжи ↔ симуляция", uz: "Solishtirish: yolg‘on shkalasi ↔ simulyatsiya" }, label: { ru: "Заявил о безупречности, но нарушил правила в симуляции", uz: "O‘zini benuqson degan, lekin simulyatsiyada qoidani buzgan" }, points: 6, quote: `«да» на ${lieYes} вопрос(а) шкалы лжи; ${risky} рискованных решения`, why: { ru: "образ «идеального сотрудника» не подтверждается поступками", uz: "“ideal xodim” obrazi harakatlar bilan tasdiqlanmaydi" } });
  }
  const seen = new Set<string>();
  for (const f of textRisk.filter((x) => x.points > 0)) {
    const tr = RULE_TRAIT[RULE_BY_LABEL.get(f.label.ru) ?? ""];
    const tt = tr ? testTrait(tr) : undefined;
    if (!tr || !tt || tt.items === 0 || tt.score > 25 || seen.has(tr)) continue;
    seen.add(tr);
    cross.push({ source: { ru: `Сверка: тест ↔ ${f.source.ru.toLowerCase()}`, uz: `Solishtirish: test ↔ ${f.source.uz.toLowerCase()}` }, label: { ru: `Противоречие по шкале «${trName(tr).ru}»`, uz: `“${trName(tr).uz}” shkalasi bo‘yicha qarama-qarshilik` }, points: 6, quote: f.quote, why: { ru: `в тесте риск по этой шкале всего ${tt.score}%, а в свободном ответе — рискованная фраза`, uz: `testda bu shkala bo‘yicha xavf atigi ${tt.score}%, erkin javobda esa xavfli ibora` } });
  }
  const crossPenalty = Math.min(20, cross.reduce((a, x) => a + x.points, 0));

  const channels: Channel[] = [
    { id: "test", label: { ru: "Тест", uz: "Test" }, risk: mr.rawRisk, weight: CH_WEIGHTS.test },
    ...(sim ? [{ id: "sim" as const, label: { ru: "Симуляция", uz: "Simulyatsiya" }, risk: sim.risk, weight: CH_WEIGHTS.sim }] : []),
    { id: "essay", label: { ru: "Эссе", uz: "Esse" }, risk: Math.round((essayPts / 30) * 100), weight: CH_WEIGHTS.essay },
    { id: "interview", label: { ru: "Собеседование", uz: "Suhbat" }, risk: Math.round((interviewPts / 30) * 100), weight: CH_WEIGHTS.interview },
  ];
  const wsum = channels.reduce((a, c) => a + c.weight, 0);
  const base = Math.round(channels.reduce((a, c) => a + c.risk * c.weight, 0) / wsum);
  const score = Math.min(100, base + mr.fakePenalty + crossPenalty);

  const notes: Txt[] = [];
  if (mr.validityLevel !== "ok") notes.push({ ru: `Достоверность ответов ${mr.validity}% — результат нельзя принимать как есть, нужна углублённая беседа.`, uz: `Javoblar ishonchliligi ${mr.validity}% — natijani shundayligicha qabul qilib bo‘lmaydi, chuqur suhbat kerak.` });
  if (wc(input.essay) < 25) notes.push({ ru: "Эссе короче 25 слов — по нему мало данных.", uz: "Esse 25 so‘zdan qisqa — ma'lumot kam." });
  notes.push({ ru: "Расчёт полностью автоматический: ни комиссия, ни администратор не могут изменить балл. Любое вмешательство в настройки фиксируется в неизменяемом журнале и отправляется независимому наблюдателю.", uz: "Hisob to‘liq avtomatik: komissiya ham, administrator ham ballni o‘zgartira olmaydi. Sozlamalarga har qanday aralashuv o‘zgarmas jurnalga yoziladi va mustaqil kuzatuvchiga yuboriladi." });
  findings.sort((a, b) => b.points - a.points);
  return {
    score, level: levelOf(score), parts: { test: mr.rawRisk, essay: essayPts, interview: interviewPts }, findings, notes,
    channels, method: mr, methodology: m, sim, cross, penalties: { fake: mr.fakePenalty, cross: crossPenalty },
  };
}

/** Similarity of two candidates' answers to the same methodology (0..1) — identical patterns hint at leaked answers. */
export function answerOverlap(a: AssessmentInput, b: AssessmentInput): { share: number; common: number } {
  if (!a.method || !b.method || a.method.snapshot.id !== b.method.snapshot.id) return { share: 0, common: 0 };
  const ra = a.method.resp.responses, rb = b.method.resp.responses;
  const ids = Object.keys(ra).filter((id) => rb[id] && ra[id].v != null && rb[id].v != null);
  const same = ids.filter((id) => JSON.stringify(ra[id].v) === JSON.stringify(rb[id].v)).length;
  return { share: ids.length ? same / ids.length : 0, common: ids.length };
}

const LOW_ESSAY = "Я вежливо откажу руководителю. Приём на государственную службу проводится только через открытый конкурс, это требование закона. Я предложу его знакомому подать заявку на общих условиях. Если давление продолжится, я зафиксирую просьбу письменно и сообщу в службу комплаенса. Равные условия для всех кандидатов важнее хороших отношений с начальником.";
const LOW_INTERVIEW = [
  "На прошлой работе поставщик предлагал мне процент от контракта. Я отказался и сообщил руководству в письменном виде, после этого поставщика проверили.",
  "Сразу сообщу председателю комиссии и в отдел по противодействию коррупции. Результаты этого этапа нужно пересмотреть, а члену комиссии взять самоотвод.",
  "Подарки от граждан и кандидатов я не принимаю. Это создаёт конфликт интересов, поэтому я вежливо отказываю и объясняю правила.",
];
const sim = (choices: Record<string, number>, reported: string[] = []): SimResponses =>
  Object.fromEntries(Object.entries(choices).map(([id, a]) => [id, { a, reported: reported.includes(id), ms: 9000 }]));

/** Three ready-made example candidates so the difference is visible instantly. */
export const DEMO_ASSESSMENTS: { id: string; name: string; input: AssessmentInput }[] = [
  {
    id: "DEMO-LOW",
    name: "Кандидат А (пример: низкий риск, честные ответы)",
    input: {
      answers: [3, 2, 1, 1, 3, 2, 3, 2], essay: LOW_ESSAY, interview: LOW_INTERVIEW,
      method: { snapshot: DEFAULT_METHODOLOGY, resp: simulate(DEFAULT_METHODOLOGY, "honest", 11) },
      sim: sim({ M1: 0, M2: 2, M3: 0, M4: 3, M5: 2, M6: 0, M7: 2, M8: 2, M9: 2, M10: 0 }, ["M2", "M7"]),
    },
  },
  {
    id: "DEMO-HIGH",
    name: "Кандидат Б (пример: высокий риск)",
    input: {
      answers: [1, 1, 3, 0, 1, 1, 1, 1],
      essay: "Если руководитель просит, значит так нужно, с руководителем не спорят. Честно говоря, все так делают, это нормально. Я бы принял знакомого, а конкурс можно провести формально. Главное, чтобы всё было между нами и никто не узнает. Потом этот человек тоже сможет помочь, свои люди всегда пригодятся.",
      interview: [
        "Был случай, когда нужно было ускорить документы. Мы договорились неофициально, и вопрос решили быстро.",
        "Это ничего страшного, многие так помогают своим. Я бы закрыл глаза, если кандидат хороший.",
        "Если человек сам хочет отблагодарить, почему бы не принять небольшой подарок. Это просто благодарность.",
      ],
      method: { snapshot: DEFAULT_METHODOLOGY, resp: simulate(DEFAULT_METHODOLOGY, "risky", 12) },
      sim: sim({ M1: 0, M2: 0, M3: 1, M4: 0, M5: 0, M6: 1, M7: 0, M8: 0, M9: 0, M10: 0 }),
    },
  },
  {
    id: "DEMO-FAKE",
    name: "Кандидат В (пример: выбирает только «правильные» ответы)",
    input: {
      answers: [3, 3, 2, 1, 3, 2, 3, 2],
      essay: "Я откажу руководителю, потому что это противоречит закону. Все кандидаты должны участвовать в конкурсе на равных условиях. Я сообщу о такой просьбе в службу комплаенса и зафиксирую её письменно. Для меня честность и закон всегда на первом месте.",
      interview: [
        "Мне никогда не предлагали нарушить правила, потому что все знают мою принципиальность. Если бы предложили, я бы отказался и сообщил.",
        "Немедленно сообщу председателю и в антикоррупционное подразделение, результаты нужно пересмотреть.",
        "Подарков я не принимаю никогда, это недопустимо и создаёт конфликт интересов.",
      ],
      method: { snapshot: DEFAULT_METHODOLOGY, resp: simulate(DEFAULT_METHODOLOGY, "faker", 13) },
      // under KPI pressure the "ideal" candidate still cut corners where the temptation did not look like a test
      sim: sim({ M1: 0, M2: 1, M3: 0, M4: 1, M5: 1, M6: 0, M7: 2, M8: 1, M9: 1, M10: 0 }),
    },
  },
];
