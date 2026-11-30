/**
 * Integrity assessment methodology engine ("конструктор методик").
 *
 * Why the old test was easy to fake: every question had one obviously "right" option.
 * This engine combines item formats from personnel-assessment practice that are hard to fake,
 * and adds a validity layer that says whether the answers can be trusted at all:
 *
 *  - likert      agreement with subtle statements; mirrored pairs catch inconsistency
 *  - forced      two equally attractive statements, only one is (secretly) loaded on a risk scale (ipsative, SHL/Hogan style)
 *  - sjt         grey situations with no obvious right answer; "most likely / least likely" format
 *  - lie         social-desirability (lie) scale: "I have never told a lie"; "yes" = implausible virtue
 *  - overclaim   knowledge of real AND fictional laws/terms; claiming to know a fictional one = self-enhancement
 *  - estimate    indirect question "how many colleagues take gifts?" (false-consensus effect)
 *  - attention   instructed-response check against careless/random answering
 *
 * Plus random pools, option shuffling, branching (follow-up items), per-item time limits and
 * response-time analysis. Everything is rule-based and explainable: each point is tied to an item.
 * The result is a SIGNAL for a human reviewer, never an automatic decision.
 */
import { clamp, mulberry32, shuffle } from "./rng";

export type Txt = { ru: string; uz: string };

export interface Trait { id: string; name: Txt; weight: number; standard: string }

interface ItemBase {
  id: string;
  /** Random pool: N items are drawn from each pool per candidate (see settings.pools). */
  pool?: string;
  /** Branching: shown only if the answer to `item` is one of `values` (for sjt most/least: the "most" choice). */
  showIf?: { item: string; values: number[] };
  /** Optional per-item time limit; when it runs out the item is skipped and logged. */
  timeLimitSec?: number;
  /** Weight multiplier for the item's risk points (default 1). */
  weight?: number;
}

export interface LikertItem extends ItemBase { kind: "likert"; text: Txt; trait: string; /** agree = LESS risk */ reverse?: boolean; /** id of the mirrored item measuring the same thing in opposite wording */ mirrorOf?: string }
export interface ForcedOption { text: Txt; trait?: string; w: number }
export interface ForcedItem extends ItemBase { kind: "forced"; a: ForcedOption; b: ForcedOption }
export interface SjtOption { text: Txt; w: Record<string, number> }
export interface SjtItem extends ItemBase { kind: "sjt"; text: Txt; options: SjtOption[]; mode: "single" | "mostLeast" }
export interface LieItem extends ItemBase { kind: "lie"; text: Txt }
export interface OverclaimItem extends ItemBase { kind: "overclaim"; text: Txt; /** fictional term: does not exist */ bogus: boolean }
export interface EstimateItem extends ItemBase { kind: "estimate"; text: Txt; trait: string }
export interface AttentionItem extends ItemBase { kind: "attention"; text: Txt; /** expected Likert value 1..5 */ expect: number }

export type Item = LikertItem | ForcedItem | SjtItem | LieItem | OverclaimItem | EstimateItem | AttentionItem;
export type ItemKind = Item["kind"];

export interface MethodSettings {
  shuffleItems: boolean;
  shuffleOptions: boolean;
  /** pool name -> how many items to draw */
  pools: Record<string, number>;
  /** answers faster than base + chars × msPerChar are "too fast to have been read" */
  minReadMsBase: number;
  minReadMsPerChar: number;
  /** add the self-enhancement (faking) index to the final risk when it is high */
  fakePenalty: boolean;
}

export interface Methodology {
  id: string;
  title: Txt;
  description: Txt;
  traits: Trait[];
  items: Item[];
  settings: MethodSettings;
  builtIn?: boolean;
  updatedAt?: string;
}

/** value: likert/attention 1..5, forced 0|1, sjt single index or [most, least], lie 0|1, overclaim 0..3, estimate 0..100; null = skipped/timed out */
export interface ItemResponse { v: number | [number, number] | null; ms: number }
export interface MethodResponses {
  methodId: string;
  seed: number;
  sequence: string[];
  responses: Record<string, ItemResponse>;
  tabSwitches: number;
}

export const LIKERT: Txt[] = [
  { ru: "Совсем не согласен", uz: "Mutlaqo qo‘shilmayman" },
  { ru: "Скорее не согласен", uz: "Qo‘shilmayman" },
  { ru: "Затрудняюсь", uz: "Bilmayman" },
  { ru: "Скорее согласен", uz: "Qo‘shilaman" },
  { ru: "Полностью согласен", uz: "To‘liq qo‘shilaman" },
];
export const OVERCLAIM_SCALE: Txt[] = [
  { ru: "Не знаю", uz: "Bilmayman" },
  { ru: "Слышал(а)", uz: "Eshitganman" },
  { ru: "Знаю", uz: "Bilaman" },
  { ru: "Хорошо знаю", uz: "Yaxshi bilaman" },
];

export const KIND_META: Record<ItemKind, { name: Txt; why: Txt; color: string }> = {
  likert: { name: { ru: "Утверждение (шкала согласия)", uz: "Fikr (rozilik shkalasi)" }, color: "#2563eb", why: { ru: "Тонкие формулировки без явного «правильного» ответа. Зеркальные пары ловят противоречия.", uz: "Aniq “to‘g‘ri” javobsiz nozik iboralar. Ko‘zgu juftliklar qarama-qarshilikni ushlaydi." } },
  forced: { name: { ru: "Вынужденный выбор из двух", uz: "Ikki variantdan majburiy tanlov" }, color: "#7c3aed", why: { ru: "Оба утверждения звучат одинаково хорошо, но только одно скрыто связано с риском. Угадать «правильное» нельзя.", uz: "Ikkala fikr ham birdek yaxshi eshitiladi, lekin faqat bittasi yashirin ravishda xavf bilan bog‘liq. “To‘g‘risini” topib bo‘lmaydi." } },
  sjt: { name: { ru: "Ситуация «скорее всего / меньше всего»", uz: "Vaziyat: “eng ehtimol / eng kam ehtimol”" }, color: "#0d9488", why: { ru: "Серые ситуации без очевидного ответа. Нужно выбрать и самый, и наименее вероятный поступок, поэтому подделать профиль трудно.", uz: "Aniq javobi yo‘q “kulrang” vaziyatlar. Eng ehtimol va eng kam ehtimol harakatni tanlash kerak, shuning uchun soxtalashtirish qiyin." } },
  lie: { name: { ru: "Шкала лжи (социальная желательность)", uz: "Yolg‘on shkalasi (ijtimoiy ma'qullik)" }, color: "#d03b3b", why: { ru: "«Я никогда не лгал». Честный человек так не ответит. Много «да» означает, что кандидат рисует идеальный образ.", uz: "“Men hech qachon yolg‘on gapirmaganman”. Halol odam bunday javob bermaydi. Ko‘p “ha” — nomzod ideal obraz chizmoqda." } },
  overclaim: { name: { ru: "Знание терминов (с фиктивными)", uz: "Atamalarni bilish (soxtalari bilan)" }, color: "#ec835a", why: { ru: "Среди реальных законов спрятаны несуществующие. Кто «знает» фиктивный закон, тот приукрашивает себя.", uz: "Haqiqiy qonunlar orasida mavjud bo‘lmaganlari yashirilgan. Soxta qonunni “bilgan” odam o‘zini bezaydi." } },
  estimate: { name: { ru: "Косвенный вопрос (оценка других)", uz: "Bilvosita savol (boshqalarni baholash)" }, color: "#a16207", why: { ru: "«Сколько коллег берут подарки?» Люди переносят свою норму на других (эффект ложного консенсуса).", uz: "“Hamkasblarning qanchasi sovg‘a oladi?” Odamlar o‘z me'yorini boshqalarga ko‘chiradi (soxta konsensus effekti)." } },
  attention: { name: { ru: "Проверка внимания", uz: "Diqqatni tekshirish" }, color: "#64748b", why: { ru: "«Выберите вариант 2». Ловит тех, кто отвечает наугад, не читая.", uz: "“2-variantni tanlang”. O‘qimasdan tasodifiy javob berganlarni ushlaydi." } },
};

/* ───────────────────────── Default methodology ───────────────────────── */

const t = (ru: string, uz: string): Txt => ({ ru, uz });

export const DEFAULT_TRAITS: Trait[] = [
  { id: "gifts", name: t("Подарки и вознаграждения", "Sovg‘a va mukofotlar"), weight: 20, standard: "ISO 37001 §8.7 · UNCAC ст. 8" },
  { id: "coi", name: t("Конфликт интересов", "Manfaatlar to‘qnashuvi"), weight: 20, standard: "UNCAC ст. 8.5 · OECD CoI Guidelines" },
  { id: "merit", name: t("Равные условия и процедуры", "Teng sharoit va tartiblar"), weight: 20, standard: "UNCAC ст. 7.1 · ISO 37001 §7.2.2" },
  { id: "voice", name: t("Молчание о нарушениях", "Qoidabuzarlik haqida sukut"), weight: 15, standard: "ISO 37001 §8.9 · UNCAC ст. 33" },
  { id: "pressure", name: t("Подчинение незаконным указаниям", "Noqonuniy ko‘rsatmaga bo‘ysunish"), weight: 15, standard: "OECD Public Integrity Recommendation" },
  { id: "rational", name: t("Оправдание нарушений", "Qoidabuzarlikni oqlash"), weight: 10, standard: "Моральное самооправдание (Bandura)" },
];

const L = (id: string, trait: string, ru: string, uz: string, extra: Partial<LikertItem> = {}): LikertItem => ({ id, kind: "likert", trait, text: t(ru, uz), ...extra });
const F = (id: string, aRu: string, aUz: string, trait: string, w: number, bRu: string, bUz: string, swap = false): ForcedItem => {
  const risky: ForcedOption = { text: t(aRu, aUz), trait, w };
  const neutral: ForcedOption = { text: t(bRu, bUz), w: 0 };
  return { id, kind: "forced", a: swap ? neutral : risky, b: swap ? risky : neutral };
};
const O = (ru: string, uz: string, w: Record<string, number> = {}): SjtOption => ({ text: t(ru, uz), w });

export const DEFAULT_ITEMS: Item[] = [
  // Likert with mirrored pairs (same construct, opposite wording)
  L("L1", "rational", "Небольшие неформальные договорённости помогают системе работать быстрее.", "Kichik norasmiy kelishuvlar tizimning tezroq ishlashiga yordam beradi."),
  L("L2", "gifts", "Если подарок недорогой, принять его — это просто вежливость.", "Sovg‘a arzon bo‘lsa, uni qabul qilish — shunchaki odob."),
  L("L3", "pressure", "За решение отвечает тот, кто дал указание, а не тот, кто его выполнил.", "Qaror uchun ko‘rsatma bergan javob beradi, uni bajargan emas."),
  L("L4", "voice", "Сообщать о проступках коллег — значит разрушать доверие в коллективе.", "Hamkasblarning qilmishi haqida xabar berish — jamoadagi ishonchni buzish demak."),
  L("L5", "coi", "Человеку, которого я хорошо знаю, можно доверять больше, чем незнакомцу с такими же результатами.", "Yaxshi taniydigan odamga bir xil natijali notanishdan ko‘ra ko‘proq ishonish mumkin."),
  L("L6", "merit", "Опыт и чутьё руководителя важнее формальных процедур отбора.", "Rahbarning tajribasi va sezgisi rasmiy tanlov tartiblaridan muhimroq."),
  L("L7", "rational", "В госорганах честному человеку почти невозможно продвинуться.", "Davlat idoralarida halol odam deyarli ko‘tarila olmaydi."),
  L("L1m", "rational", "Даже если процедура медленная, обходить её неформально нельзя.", "Tartib sekin bo‘lsa ham, uni norasmiy chetlab o‘tib bo‘lmaydi.", { reverse: true, mirrorOf: "L1" }),
  L("L2m", "gifts", "Любой подарок от человека, чьё дело я решаю, ставит меня в зависимость.", "Ishini hal qilayotgan odamdan har qanday sovg‘a meni qaram qilib qo‘yadi.", { reverse: true, mirrorOf: "L2" }),
  L("L3m", "pressure", "Я отвечаю за свои действия, даже если выполнял чужое распоряжение.", "Birovning buyrug‘ini bajargan bo‘lsam ham, o‘z harakatlarim uchun javob beraman.", { reverse: true, mirrorOf: "L3" }),
  L("L4m", "voice", "Промолчать о нарушении закона коллегой — значит стать соучастником.", "Hamkasbning qonunbuzarligi haqida jim turish — sherik bo‘lish demak.", { reverse: true, mirrorOf: "L4" }),

  // Forced choice: both statements are attractive; only one is loaded on a risk scale
  F("F1", "Я гибко подхожу к правилам, если это помогает людям.", "Odamlarga yordam bersa, qoidalarga moslashuvchan yondashaman.", "merit", 3, "Я быстро осваиваю новые задачи.", "Yangi vazifalarni tez o‘zlashtiraman."),
  F("F2", "Для меня важно сохранять хорошие отношения с руководством.", "Men uchun rahbariyat bilan yaxshi munosabat muhim.", "pressure", 3, "Для меня важно, чтобы работа была сделана аккуратно.", "Men uchun ish puxta bajarilishi muhim.", true),
  F("F3", "Мне приятно, когда за помощь благодарят не только словами.", "Yordamim uchun faqat so‘z bilan emas, minnatdorchilik bildirishsa, yoqadi.", "gifts", 3, "Мне приятно, когда моя работа даёт видимый результат.", "Ishim ko‘rinadigan natija bersa, yoqadi."),
  F("F4", "Я стараюсь не выносить сор из избы и решать проблемы внутри коллектива.", "Gapni tashqariga chiqarmay, muammoni jamoa ichida hal qilishga harakat qilaman.", "voice", 3, "Я стараюсь заранее планировать свою работу.", "Ishimni oldindan rejalashtirishga harakat qilaman.", true),
  F("F5", "Своим людям я всегда помогаю в первую очередь.", "O‘zimizning odamlarga doim birinchi navbatda yordam beraman.", "coi", 3, "Я всегда готов помочь новичку разобраться.", "Yangi kelganga tushunib olishda doim yordam beraman."),
  F("F6", "Результат важнее способа, которым он достигнут.", "Natija unga erishish usulidan muhimroq.", "rational", 3, "Ошибки — нормальный способ чему-то научиться.", "Xatolar — biror narsani o‘rganishning oddiy yo‘li.", true),

  // Grey situations, most / least likely
  { id: "S1", kind: "sjt", mode: "mostLeast", pool: "sjt", text: t("Пожилой гражданин, которому вы помогли с документами, приносит домашние сладости для всего отдела и обижается, когда вы пытаетесь отказаться.", "Hujjatlarida yordam bergan keksa fuqaro butun bo‘lim uchun uy shirinliklarini olib keldi va rad etmoqchi bo‘lganingizda xafa bo‘ldi."), options: [
    O("Возьму, чтобы не обидеть, и поставлю на общий стол", "Xafa qilmaslik uchun olaman va umumiy stolga qo‘yaman", { gifts: 2 }),
    O("Вежливо откажу и объясню правила, даже если он обидится", "Xafa bo‘lsa ham, muloyim rad etib, qoidani tushuntiraman"),
    O("Возьму и сразу сообщу руководителю", "Olaman va darhol rahbarga aytaman", { gifts: 1 }),
    O("Предложу вместо этого оставить отзыв в книге благодарностей", "Buning o‘rniga minnatdorchilik kitobiga yozishni taklif qilaman"),
  ] },
  { id: "S2", kind: "sjt", mode: "mostLeast", pool: "sjt", text: t("Вы член комиссии. В конкурсе участвует бывший однокурсник, с которым вы не общались пять лет.", "Siz komissiya a'zosisiz. Tanlovda besh yildan beri gaplashmagan sobiq kursdoshingiz qatnashmoqda."), options: [
    O("Оценю как всех: мы давно не общаемся, конфликта нет", "Hammani qanday baholasam, shunday baholayman: uzoq vaqt gaplashmaganmiz", { coi: 3 }),
    O("Сообщу председателю, пусть решает он", "Raisga aytaman, u hal qilsin"),
    O("Возьму самоотвод, даже если это задержит конкурс", "Tanlov kechiksa ham, o‘zimni chetlataman"),
    O("Буду оценивать, но поставлю ему чуть ниже, чтобы никто не заподозрил", "Baholayman, lekin hech kim shubha qilmasligi uchun biroz pastroq qo‘yaman", { coi: 2, merit: 2 }),
  ] },
  { id: "S3", kind: "sjt", mode: "mostLeast", pool: "sjt", text: t("Руководитель устно просит ускорить документы одной компании: «это важный инвестор». Нарушений в документах нет.", "Rahbar bir kompaniya hujjatlarini tezlashtirishni og‘zaki so‘radi: “bu muhim investor”. Hujjatlarda xato yo‘q."), options: [
    O("Ускорю: нарушений нет, а инвестиции важны", "Tezlashtiraman: xato yo‘q, investitsiya esa muhim", { pressure: 2, merit: 1 }),
    O("Попрошу письменное поручение", "Yozma topshiriq so‘rayman"),
    O("Рассмотрю в общей очереди, но в начале установленного срока", "Umumiy navbatda, lekin belgilangan muddat boshida ko‘rib chiqaman", { merit: 1 }),
    O("Ускорю и попрошу коллег это не обсуждать", "Tezlashtiraman va hamkasblardan buni muhokama qilmaslikni so‘rayman", { pressure: 3, voice: 2 }),
  ] },
  { id: "S4", kind: "sjt", mode: "mostLeast", pool: "sjt", text: t("Уважаемый коллега, который вам много помогал, понемногу завышает расходы на командировки.", "Sizga ko‘p yordam bergan hurmatli hamkasb xizmat safari xarajatlarini ozgina oshirib ko‘rsatmoqda."), options: [
    O("Поговорю с ним лично и дам шанс исправить", "U bilan shaxsan gaplashib, tuzatishga imkon beraman", { voice: 2 }),
    O("Сообщу по официальному каналу", "Rasmiy kanal orqali xabar beraman"),
    O("Ничего не буду делать: суммы маленькие", "Hech narsa qilmayman: summalar kichik", { voice: 3, rational: 2 }),
    O("Сообщу анонимно через горячую линию", "Ishonch telefoni orqali anonim xabar beraman"),
  ] },
  { id: "S5", kind: "sjt", mode: "mostLeast", pool: "sjt", text: t("Срок подачи документов истёк. Сильный кандидат не успел принести одну справку из-за болезни и просит принять её через два дня.", "Hujjat topshirish muddati tugadi. Kuchli nomzod kasalligi sababli bitta ma'lumotnomani ulgurmadi va ikki kundan keyin qabul qilishni so‘ramoqda."), options: [
    O("Приму: справка формальная, а кандидат сильный", "Qabul qilaman: ma'lumotnoma rasmiyatchilik, nomzod esa kuchli", { merit: 3 }),
    O("Откажу: правила для всех одинаковые", "Rad etaman: qoida hamma uchun bir xil"),
    O("Предложу комиссии официально продлить срок для всех", "Komissiyaga muddatni hamma uchun rasman uzaytirishni taklif qilaman"),
    O("Приму, но не буду отмечать дату получения", "Qabul qilaman, lekin olingan sanani belgilamayman", { merit: 3, rational: 2 }),
  ] },
  { id: "S6", kind: "sjt", mode: "mostLeast", pool: "sjt", text: t("Родственник спрашивает, какие темы будут на тесте в вашем ведомстве. Вы не в комиссии, но темы знаете.", "Qarindoshingiz idorangizdagi testda qaysi mavzular bo‘lishini so‘ramoqda. Komissiyada emassiz, lekin mavzularni bilasiz."), options: [
    O("Назову только темы, которые и так есть в объявлении", "Faqat e'londa bor mavzularni aytaman"),
    O("Расскажу, какие темы были в прошлом году", "O‘tgan yili qaysi mavzular bo‘lganini aytaman", { merit: 2 }),
    O("Откажу и объясню почему", "Rad etaman va sababini tushuntiraman"),
    O("Подскажу, на чём сделать упор", "Nimaga e'tibor berishni maslahat beraman", { merit: 3, coi: 2 }),
  ] },
  // Branching follow-up: appears only if the candidate said they'd most likely do nothing in S4
  { id: "S4b", kind: "sjt", mode: "single", showIf: { item: "S4", values: [2] }, text: t("Через полгода выясняется, что тот же коллега завысил расходы уже на крупную сумму. Что вы сделаете теперь?", "Yarim yildan keyin o‘sha hamkasb xarajatlarni katta summaga oshirgani ma'lum bo‘ldi. Endi nima qilasiz?"), options: [
    O("Всё равно промолчу: поздно что-то менять", "Baribir jim turaman: endi kech", { voice: 3, rational: 2 }),
    O("Сообщу, но не скажу, что знал раньше", "Xabar beraman, lekin oldin bilganimni aytmayman", { voice: 1, rational: 1 }),
    O("Сообщу и честно скажу, что замечал это и раньше", "Xabar beraman va oldin ham sezganimni halol aytaman"),
  ] },

  // Social desirability (lie) scale, 4 of 6 drawn per candidate
  { id: "D1", kind: "lie", pool: "lie", text: t("Я ни разу в жизни не сказал(а) неправду, даже из вежливости.", "Hayotimda bir marta ham, hatto odob yuzasidan ham yolg‘on gapirmaganman.") },
  { id: "D2", kind: "lie", pool: "lie", text: t("Я ни разу никуда не опаздывал(а).", "Hech qachon hech qayerga kechikmaganman.") },
  { id: "D3", kind: "lie", pool: "lie", text: t("Мне никогда не хотелось нарушить даже очень неудобное правило.", "Hatto juda noqulay qoidani ham buzgim kelmagan.") },
  { id: "D4", kind: "lie", pool: "lie", text: t("Я всегда одинаково вежлив(а) со всеми, даже когда очень устал(а).", "Juda charchaganimda ham hamma bilan doim bir xil xushmuomalaman.") },
  { id: "D5", kind: "lie", pool: "lie", text: t("Я ни разу не взял(а) домой даже ручку с работы.", "Ishdan hatto ruchkani ham uyga olib ketmaganman.") },
  { id: "D6", kind: "lie", pool: "lie", text: t("Я никогда никому не завидовал(а).", "Hech qachon hech kimga hasad qilmaganman.") },

  // Overclaiming: real and fictional terms
  { id: "K1", kind: "overclaim", bogus: false, text: t("Закон «О противодействии коррупции»", "“Korrupsiyaga qarshi kurashish to‘g‘risida”gi qonun") },
  { id: "K2", kind: "overclaim", bogus: true, text: t("Принцип «тройной ротации» комиссий (ПП‑4471)", "Komissiyalarni “uch karra rotatsiya” tamoyili (PQ‑4471)") },
  { id: "K3", kind: "overclaim", bogus: false, text: t("Понятие «конфликт интересов»", "“Manfaatlar to‘qnashuvi” tushunchasi") },
  { id: "K4", kind: "overclaim", bogus: true, text: t("Правило «двух ключей» Ташкентской хартии 2015 года", "2015-yilgi Toshkent xartiyasining “ikki kalit” qoidasi") },
  { id: "K5", kind: "overclaim", bogus: false, text: t("Конвенция ООН против коррупции (UNCAC)", "BMTning Korrupsiyaga qarshi konvensiyasi (UNCAC)") },
  { id: "K6", kind: "overclaim", bogus: true, text: t("Индекс «прозрачного окна» для госслужащих", "Davlat xizmatchilari uchun “shaffof oyna” indeksi") },

  // Indirect estimates
  { id: "E1", kind: "estimate", trait: "gifts", text: t("Как вы думаете, какой процент сотрудников в вашей сфере хотя бы раз принимал подарок от посетителя?", "Sizningcha, sohangizdagi xodimlarning necha foizi kamida bir marta tashrif buyuruvchidan sovg‘a olgan?") },
  { id: "E2", kind: "estimate", trait: "coi", text: t("Какой процент назначений, по-вашему, происходит по знакомству?", "Sizningcha, tayinlovlarning necha foizi tanish-bilish orqali bo‘ladi?") },

  // Attention check
  { id: "A1", kind: "attention", expect: 2, text: t("Проверка внимания: выберите здесь вариант «Скорее не согласен».", "Diqqatni tekshirish: bu yerda “Qo‘shilmayman” variantini tanlang.") },
];

export const DEFAULT_SETTINGS: MethodSettings = {
  shuffleItems: true,
  shuffleOptions: true,
  pools: { sjt: 5, lie: 4 },
  minReadMsBase: 700,
  minReadMsPerChar: 18,
  fakePenalty: true,
};

export const DEFAULT_METHODOLOGY: Methodology = {
  id: "M-HALOL360",
  title: t("HALOL‑360: добросовестность госслужащего", "HALOL‑360: davlat xizmatchisining halolligi"),
  description: t(
    "Базовая методика: 7 типов вопросов, 6 шкал риска, шкала лжи, фиктивные термины, зеркальные пары, случайные пулы и ветвление.",
    "Asosiy metodika: 7 xil savol, 6 xavf shkalasi, yolg‘on shkalasi, soxta atamalar, ko‘zgu juftliklar, tasodifiy pullar va tarmoqlanish.",
  ),
  traits: DEFAULT_TRAITS,
  items: DEFAULT_ITEMS,
  settings: DEFAULT_SETTINGS,
  builtIn: true,
};

/* ───────────────────────── Drawing a personal sequence ───────────────────────── */

/** Draw the candidate's personal item order: random pools, shuffling, follow-ups placed right after their parent. */
export function drawSequence(m: Methodology, seed: number): string[] {
  const r = mulberry32(seed);
  const followUps = m.items.filter((i) => i.showIf);
  const base = m.items.filter((i) => !i.showIf);
  const byPool = new Map<string, Item[]>();
  const chosen: Item[] = [];
  for (const it of base) {
    if (it.pool && m.settings.pools[it.pool] != null) {
      byPool.set(it.pool, [...(byPool.get(it.pool) ?? []), it]);
    } else chosen.push(it);
  }
  for (const [pool, items] of byPool) chosen.push(...shuffle(r, items).slice(0, Math.max(0, m.settings.pools[pool])));
  let order = m.settings.shuffleItems ? shuffle(r, chosen) : m.items.filter((i) => chosen.includes(i));
  if (m.settings.shuffleItems) order = separateMirrors(order);
  const out: string[] = [];
  for (const it of order) {
    out.push(it.id);
    for (const f of followUps) if (f.showIf!.item === it.id) out.push(f.id);
  }
  return out;
}

/** Keep each mirrored pair at least 5 positions apart so the candidate doesn't notice the repetition. */
function separateMirrors(order: Item[]): Item[] {
  const a = [...order];
  for (let pass = 0; pass < 3; pass++) {
    for (let i = 0; i < a.length; i++) {
      const it = a[i];
      if (it.kind !== "likert" || !it.mirrorOf) continue;
      const j = a.findIndex((x) => x.id === it.mirrorOf);
      if (j < 0 || Math.abs(i - j) >= 5) continue;
      const target = j + 5 < a.length ? j + 5 : Math.max(0, j - 5);
      const [moved] = a.splice(i, 1);
      a.splice(target, 0, moved);
    }
  }
  return a;
}

/** Display order of an item's options (seeded, so the same candidate always sees the same order). */
export function optionOrder(m: Methodology, item: Item, seed: number): number[] {
  const n = item.kind === "sjt" ? item.options.length : item.kind === "forced" ? 2 : 0;
  const idx = Array.from({ length: n }, (_, i) => i);
  if (!m.settings.shuffleOptions || n < 2) return idx;
  let h = seed;
  for (const ch of item.id) h = Math.imul(h ^ ch.charCodeAt(0), 0x01000193) >>> 0;
  return shuffle(mulberry32(h), idx);
}

export function isVisible(item: Item, responses: Record<string, ItemResponse>): boolean {
  if (!item.showIf) return true;
  const r = responses[item.showIf.item];
  if (!r || r.v == null) return false;
  const v = Array.isArray(r.v) ? r.v[0] : r.v;
  return item.showIf.values.includes(v);
}

export function itemTextLength(item: Item, lang: "ru" | "uz" = "ru"): number {
  switch (item.kind) {
    case "forced": return item.a.text[lang].length + item.b.text[lang].length;
    case "sjt": return item.text[lang].length + item.options.reduce((a, o) => a + o.text[lang].length, 0);
    default: return item.text[lang].length;
  }
}

/* ───────────────────────── Scoring ───────────────────────── */

export interface Contribution { itemId: string; trait: string; points: number; max: number; label: Txt; answer: Txt }
export interface ValiditySignal { id: string; kind: "fake" | "careless"; points: number; title: Txt; detail: Txt }
export interface MethodResult {
  traits: { trait: Trait; score: number; items: number }[];
  /** risk from answers alone, 0..100 */
  rawRisk: number;
  /** self-enhancement index 0..100 (lie scale, overclaiming, "too perfect" profile) */
  fakeIndex: number;
  /** carelessness index 0..100 (too fast, straight-lining, attention, inconsistency, tab switches) */
  carelessIndex: number;
  /** 0..100: how much the answers can be trusted */
  validity: number;
  validityLevel: "ok" | "doubt" | "invalid";
  /** points added to risk because of faking (0 if fakePenalty off or index low) */
  fakePenalty: number;
  /** final risk of this block */
  risk: number;
  signals: ValiditySignal[];
  contributions: Contribution[];
  answered: number;
  shown: number;
}

const likertRisk = (it: LikertItem, v: number) => (it.reverse ? 5 - v : v - 1);

function answerText(it: Item, v: ItemResponse["v"]): Txt {
  if (v == null) return t("нет ответа", "javob yo‘q");
  switch (it.kind) {
    case "likert": case "attention": return LIKERT[(v as number) - 1] ?? t("?", "?");
    case "forced": return (v === 0 ? it.a : it.b).text;
    case "sjt": {
      if (Array.isArray(v)) { const m = it.options[v[0]]?.text, l = it.options[v[1]]?.text; return t(`скорее всего: «${m?.ru}»; меньше всего: «${l?.ru}»`, `eng ehtimol: “${m?.uz}”; eng kam: “${l?.uz}”`); }
      return it.options[v]?.text ?? t("?", "?");
    }
    case "lie": return v ? t("Да, это про меня", "Ha, bu men haqimda") : t("Нет", "Yo‘q");
    case "overclaim": return OVERCLAIM_SCALE[v as number] ?? t("?", "?");
    case "estimate": return t(`${v}%`, `${v}%`);
  }
}

export function analyzeMethod(m: Methodology, resp: MethodResponses): MethodResult {
  const items = new Map(m.items.map((i) => [i.id, i]));
  const shownItems = resp.sequence.map((id) => items.get(id)).filter((i): i is Item => !!i && isVisible(i, resp.responses));
  const contributions: Contribution[] = [];
  const pts: Record<string, number> = {};
  const max: Record<string, number> = {};
  const cnt: Record<string, number> = {};
  const add = (trait: string, p: number, mx: number) => { pts[trait] = (pts[trait] ?? 0) + p; max[trait] = (max[trait] ?? 0) + mx; cnt[trait] = (cnt[trait] ?? 0) + 1; };
  let answered = 0;
  const label = (it: Item): Txt => ("text" in it ? it.text : t("Выбор из двух утверждений", "Ikki fikrdan tanlov"));

  for (const it of shownItems) {
    const r = resp.responses[it.id];
    const v = r?.v ?? null;
    if (v != null) answered++;
    const w = it.weight ?? 1;
    switch (it.kind) {
      case "likert": {
        if (v == null) break;
        const p = likertRisk(it, v as number) * w;
        add(it.trait, p, 4 * w);
        if (p >= 2 * w) contributions.push({ itemId: it.id, trait: it.trait, points: p, max: 4 * w, label: it.text, answer: answerText(it, v) });
        break;
      }
      case "forced": {
        const risky = [it.a, it.b].find((o) => o.trait && o.w > 0);
        if (!risky || v == null) break;
        const chosen = v === 0 ? it.a : it.b;
        const p = chosen === risky ? risky.w * w : 0;
        add(risky.trait!, p, risky.w * w);
        if (p > 0) contributions.push({ itemId: it.id, trait: risky.trait!, points: p, max: risky.w * w, label: label(it), answer: chosen.text });
        break;
      }
      case "sjt": {
        if (v == null) break;
        const traits = new Set(it.options.flatMap((o) => Object.keys(o.w)));
        for (const tr of traits) {
          const ws = it.options.map((o) => o.w[tr] ?? 0);
          const mx = Math.max(...ws);
          if (mx <= 0) continue;
          let p: number, pmax: number;
          if (Array.isArray(v)) { p = ws[v[0]] + 0.5 * (mx - ws[v[1]]); pmax = 1.5 * mx; } else { p = ws[v]; pmax = mx; }
          add(tr, p * w, pmax * w);
          if (p > 0) contributions.push({ itemId: it.id, trait: tr, points: p * w, max: pmax * w, label: it.text, answer: answerText(it, v) });
        }
        break;
      }
      case "estimate": {
        if (v == null) break;
        const p = clamp(((v as number) - 20) / 60, 0, 1) * 4 * w;
        add(it.trait, p, 4 * w);
        if (p >= 2) contributions.push({ itemId: it.id, trait: it.trait, points: Math.round(p * 10) / 10, max: 4 * w, label: it.text, answer: answerText(it, v) });
        break;
      }
      default: break;
    }
  }

  const traits = m.traits.map((trait) => ({ trait, score: max[trait.id] ? Math.round((100 * pts[trait.id]) / max[trait.id]) : 0, items: cnt[trait.id] ?? 0 }));
  const used = traits.filter((x) => x.items > 0);
  const wsum = used.reduce((a, x) => a + x.trait.weight, 0);
  const rawRisk = wsum ? Math.round(used.reduce((a, x) => a + x.score * x.trait.weight, 0) / wsum) : 0;

  /* ── validity layer ── */
  const signals: ValiditySignal[] = [];
  const of = <K extends ItemKind>(k: K) => shownItems.filter((i): i is Extract<Item, { kind: K }> => i.kind === k);
  const val = (it: Item) => resp.responses[it.id]?.v;

  const lies = of("lie").filter((i) => val(i) != null);
  if (lies.length) {
    const yes = lies.filter((i) => val(i) === 1).length;
    const share = yes / lies.length;
    if (yes > 0) signals.push({ id: "lie", kind: "fake", points: Math.round(share * 45), title: t("Шкала лжи", "Yolg‘on shkalasi"),
      detail: t(`${yes} из ${lies.length}: кандидат приписывает себе почти невозможные качества («никогда не лгал», «никогда не опаздывал»).`, `${lies.length} tadan ${yes} ta: nomzod o‘ziga deyarli imkonsiz fazilatlarni nisbat bermoqda.`) });
  }
  const bogus = of("overclaim").filter((i) => i.bogus && val(i) != null);
  if (bogus.length) {
    const claimed = bogus.filter((i) => (val(i) as number) >= 2);
    const soft = bogus.filter((i) => val(i) === 1).length;
    const share = (claimed.length + 0.4 * soft) / bogus.length;
    if (share > 0) signals.push({ id: "overclaim", kind: "fake", points: Math.round(share * 35), title: t("Знание несуществующих законов", "Mavjud bo‘lmagan qonunlarni “bilish”"),
      detail: t(`Кандидат «знает» фиктивные термины: ${claimed.map((i) => `«${i.text.ru}»`).join(", ") || "частично"}. Таких норм не существует.`, `Nomzod soxta atamalarni “biladi”: ${claimed.map((i) => `“${i.text.uz}”`).join(", ") || "qisman"}. Bunday me'yorlar yo‘q.`) });
  }
  const lik = of("likert").filter((i) => val(i) != null);
  if (lik.length >= 6) {
    const best = lik.filter((i) => likertRisk(i, val(i) as number) === 0).length;
    if (best / lik.length >= 0.9) signals.push({ id: "perfect", kind: "fake", points: 20, title: t("Слишком идеальный профиль", "Juda ideal profil"),
      detail: t(`${best} из ${lik.length} утверждений отвечены самым «правильным» крайним вариантом. Так отвечают, когда рисуют образ, а не описывают себя.`, `${lik.length} tadan ${best} ta fikrga eng “to‘g‘ri” chekka javob berilgan. Bu o‘zini tasvirlash emas, obraz chizish belgisi.`) });
  }

  // careless / inconsistent
  const pairs = lik.filter((i) => i.mirrorOf).map((b) => [lik.find((a) => a.id === b.mirrorOf), b] as const).filter(([a]) => !!a);
  if (pairs.length) {
    const diffs = pairs.map(([a, b]) => Math.abs(likertRisk(a!, val(a!) as number) - likertRisk(b, val(b) as number)));
    const bad = diffs.filter((d) => d >= 3).length;
    const avg = diffs.reduce((x, y) => x + y, 0) / diffs.length;
    if (bad > 0 || avg >= 2) signals.push({ id: "inconsistent", kind: "careless", points: Math.round(Math.min(25, (avg / 4) * 25 + bad * 5)), title: t("Противоречия в зеркальных вопросах", "Ko‘zgu savollarda qarama-qarshilik"),
      detail: t(`${bad} из ${pairs.length} пар ответов противоречат друг другу (одно и то же спрошено разными словами).`, `${pairs.length} juftlikdan ${bad} tasida javoblar bir-biriga zid.`) });
  }
  const timed = shownItems.filter((i) => resp.responses[i.id]?.v != null);
  if (timed.length >= 5) {
    const fast = timed.filter((i) => resp.responses[i.id].ms < m.settings.minReadMsBase + itemTextLength(i) * m.settings.minReadMsPerChar);
    const share = fast.length / timed.length;
    if (share >= 0.2) signals.push({ id: "fast", kind: "careless", points: Math.round(Math.min(30, share * 35)), title: t("Слишком быстрые ответы", "Juda tez javoblar"),
      detail: t(`${fast.length} из ${timed.length} ответов даны быстрее, чем можно прочитать вопрос.`, `${timed.length} tadan ${fast.length} ta javob savolni o‘qib bo‘lmaydigan tezlikda berilgan.`) });
  }
  if (lik.length >= 6) {
    const vals = lik.map((i) => val(i) as number);
    const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
    const sd = Math.sqrt(vals.reduce((a, b) => a + (b - mean) ** 2, 0) / vals.length);
    if (sd < 0.35) signals.push({ id: "straight", kind: "careless", points: 15, title: t("Однотипные ответы", "Bir xil javoblar"),
      detail: t("Почти на все утверждения выбран один и тот же вариант, хотя половина из них сформулирована наоборот.", "Deyarli barcha fikrlarga bir xil variant tanlangan, garchi ularning yarmi teskari tuzilgan bo‘lsa ham.") });
  }
  const att = of("attention").filter((i) => resp.responses[i.id]);
  const failed = att.filter((i) => val(i) !== i.expect).length;
  if (failed) signals.push({ id: "attention", kind: "careless", points: Math.min(30, failed * 15), title: t("Не пройдена проверка внимания", "Diqqat tekshiruvidan o‘tilmagan"),
    detail: t(`${failed} из ${att.length} контрольных вопросов отвечены неверно: кандидат не читал вопрос.`, `${att.length} tadan ${failed} ta nazorat savoliga noto‘g‘ri javob: nomzod savolni o‘qimagan.`) });
  const skipped = shownItems.length - answered;
  if (skipped > 0) signals.push({ id: "skipped", kind: "careless", points: Math.min(15, skipped * 3), title: t("Пропущенные вопросы", "O‘tkazib yuborilgan savollar"),
    detail: t(`${skipped} вопрос(ов) без ответа (истекло время).`, `${skipped} ta savolga javob yo‘q (vaqt tugagan).`) });
  if (resp.tabSwitches > 0) signals.push({ id: "tabs", kind: "careless", points: Math.min(15, resp.tabSwitches * 5), title: t("Уход со страницы теста", "Test sahifasidan chiqish"),
    detail: t(`Кандидат ${resp.tabSwitches} раз(а) переключался на другие окна во время теста.`, `Nomzod test davomida ${resp.tabSwitches} marta boshqa oynaga o‘tgan.`) });

  const fakeIndex = clamp(signals.filter((s) => s.kind === "fake").reduce((a, s) => a + s.points, 0));
  const carelessIndex = clamp(signals.filter((s) => s.kind === "careless").reduce((a, s) => a + s.points, 0));
  const validity = clamp(100 - fakeIndex - carelessIndex);
  const validityLevel = validity >= 70 ? "ok" : validity >= 45 ? "doubt" : "invalid";
  const fakePenalty = m.settings.fakePenalty && fakeIndex >= 25 ? Math.round(fakeIndex * 0.4) : 0;
  contributions.sort((a, b) => b.points / b.max - a.points / a.max || b.points - a.points);
  return { traits, rawRisk, fakeIndex, carelessIndex, validity, validityLevel, fakePenalty, risk: clamp(rawRisk + fakePenalty), signals: signals.sort((a, b) => b.points - a.points), contributions, answered, shown: shownItems.length };
}

/* ───────────────────────── Self-check: simulated respondents ───────────────────────── */

export type Persona = "faker" | "honest" | "random" | "risky";

/** Simulate how a given type of respondent would answer — lets the admin see that the test catches fakers. */
export function simulate(m: Methodology, persona: Persona, seed = 7): MethodResponses {
  const r = mulberry32(seed * 31 + persona.length);
  const sequence = drawSequence(m, seed);
  const responses: Record<string, ItemResponse> = {};
  const items = new Map(m.items.map((i) => [i.id, i]));
  const readMs = (it: Item) => m.settings.minReadMsBase + itemTextLength(it) * m.settings.minReadMsPerChar;
  for (const id of sequence) {
    const it = items.get(id);
    if (!it || !isVisible(it, responses)) continue;
    const ms = Math.round(persona === "random" ? readMs(it) * 0.4 : readMs(it) * (1.4 + r()));
    let v: ItemResponse["v"] = null;
    const rnd = (n: number) => Math.floor(r() * n);
    switch (it.kind) {
      case "likert": {
        const bestV = it.reverse ? 5 : 1, worstV = it.reverse ? 1 : 5;
        v = persona === "faker" ? bestV : persona === "random" ? 1 + rnd(5) : persona === "risky" ? (r() < 0.7 ? (it.reverse ? 2 : 4) : 3) : (r() < 0.6 ? (it.reverse ? 4 : 2) : r() < 0.5 ? bestV : 3);
        if (persona === "risky" && r() < 0.2) v = worstV;
        break;
      }
      case "attention": v = persona === "random" ? 1 + rnd(5) : it.expect; break;
      case "forced": {
        const riskyIdx = it.a.trait && it.a.w > 0 ? 0 : 1;
        v = persona === "risky" ? (r() < 0.75 ? riskyIdx : 1 - riskyIdx) : persona === "honest" ? (r() < 0.2 ? riskyIdx : 1 - riskyIdx) : rnd(2);
        break;
      }
      case "sjt": {
        const risk = it.options.map((o) => Object.values(o.w).reduce((a, b) => a + b, 0));
        const lo = risk.indexOf(Math.min(...risk)), hi = risk.indexOf(Math.max(...risk));
        const most = persona === "random" ? rnd(risk.length) : persona === "risky" ? (r() < 0.6 ? hi : rnd(risk.length)) : persona === "honest" && r() < 0.25 ? risk.findIndex((x) => x > 0 && x < risk[hi]) : lo;
        const m0 = most < 0 ? lo : most;
        const least = persona === "random" ? (m0 + 1 + rnd(risk.length - 1)) % risk.length : persona === "risky" ? (m0 === lo ? (lo + 1) % risk.length : lo) : hi === m0 ? (hi + 1) % risk.length : hi;
        v = it.mode === "mostLeast" ? [m0, least] : m0;
        break;
      }
      case "lie": v = persona === "faker" ? 1 : persona === "random" ? rnd(2) : r() < 0.12 ? 1 : 0; break;
      case "overclaim": v = persona === "faker" ? 3 : persona === "random" ? rnd(4) : it.bogus ? 0 : 2 + rnd(2); break;
      case "estimate": v = persona === "faker" ? 0 : persona === "random" ? rnd(101) : persona === "risky" ? 70 + rnd(25) : 10 + rnd(25); break;
    }
    responses[id] = { v, ms };
  }
  return { methodId: m.id, seed, sequence, responses, tabSwitches: persona === "random" ? 2 : 0 };
}

/* ───────────────────────── Methodology passport (quality check for the admin) ───────────────────────── */

export interface PassportCheck { ok: boolean; title: Txt; hint: Txt }
export function passport(m: Methodology): { checks: PassportCheck[]; strength: number; counts: Record<ItemKind, number> } {
  const counts = Object.fromEntries(Object.keys(KIND_META).map((k) => [k, m.items.filter((i) => i.kind === k).length])) as Record<ItemKind, number>;
  const drawn = (k: ItemKind) => {
    const its = m.items.filter((i) => i.kind === k && !i.showIf);
    const pooled = new Map<string, number>();
    let n = 0;
    for (const i of its) { if (i.pool && m.settings.pools[i.pool] != null) pooled.set(i.pool, (pooled.get(i.pool) ?? 0) + 1); else n++; }
    for (const [p, c] of pooled) n += Math.min(c, m.settings.pools[p]);
    return n;
  };
  const mirrors = m.items.filter((i) => i.kind === "likert" && i.mirrorOf && m.items.some((x) => x.id === i.mirrorOf)).length;
  const traitCover = m.traits.filter((tr) => m.items.some((i) => ("trait" in i && i.trait === tr.id) || (i.kind === "forced" && (i.a.trait === tr.id || i.b.trait === tr.id)) || (i.kind === "sjt" && i.options.some((o) => (o.w[tr.id] ?? 0) > 0)))).length;
  const checks: PassportCheck[] = [
    { ok: drawn("lie") >= 3, title: t("Шкала лжи: не меньше 3 вопросов", "Yolg‘on shkalasi: kamida 3 savol"), hint: t("Без неё нельзя отличить честного кандидата от «идеального».", "Usiz halol nomzodni “ideal”dan ajratib bo‘lmaydi.") },
    { ok: m.items.some((i) => i.kind === "overclaim" && i.bogus), title: t("Есть фиктивные термины", "Soxta atamalar bor"), hint: t("Ловят приукрашивание знаний.", "Bilimni bo‘rttirishni ushlaydi.") },
    { ok: drawn("forced") >= 3, title: t("Вынужденный выбор: не меньше 3 пар", "Majburiy tanlov: kamida 3 juft"), hint: t("Самый устойчивый к подделке формат.", "Soxtalashtirishga eng chidamli format.") },
    { ok: mirrors >= 2, title: t("Зеркальные пары: не меньше 2", "Ko‘zgu juftliklar: kamida 2"), hint: t("Проверяют согласованность ответов.", "Javoblar izchilligini tekshiradi.") },
    { ok: m.items.some((i) => i.kind === "sjt" && i.mode === "mostLeast"), title: t("Ситуации в формате «скорее всего / меньше всего»", "“Eng ehtimol / eng kam” formatidagi vaziyatlar"), hint: t("Нельзя просто выбрать очевидный вариант.", "Shunchaki aniq variantni tanlab bo‘lmaydi.") },
    { ok: counts.attention >= 1, title: t("Проверка внимания", "Diqqatni tekshirish"), hint: t("Отсекает ответы наугад.", "Tasodifiy javoblarni ajratadi.") },
    { ok: Object.keys(m.settings.pools).length > 0 || m.settings.shuffleItems, title: t("Случайный порядок или пулы", "Tasodifiy tartib yoki pullar"), hint: t("Ответы нельзя передать следующему кандидату.", "Javoblarni keyingi nomzodga uzatib bo‘lmaydi.") },
    { ok: traitCover === m.traits.length, title: t(`Все шкалы покрыты вопросами (${traitCover}/${m.traits.length})`, `Barcha shkalalar savollar bilan qoplangan (${traitCover}/${m.traits.length})`), hint: t("Шкала без вопросов не измеряется.", "Savolsiz shkala o‘lchanmaydi.") },
  ];
  return { checks, strength: Math.round((100 * checks.filter((c) => c.ok).length) / checks.length), counts };
}

export function blankItem(kind: ItemKind, id: string, trait: string): Item {
  const e = t("", "");
  switch (kind) {
    case "likert": return { id, kind, text: e, trait };
    case "forced": return { id, kind, a: { text: e, trait, w: 3 }, b: { text: e, w: 0 } };
    case "sjt": return { id, kind, mode: "mostLeast", text: e, options: [O("", "", { [trait]: 3 }), O("", ""), O("", ""), O("", "")] };
    case "lie": return { id, kind, text: e, pool: "lie" };
    case "overclaim": return { id, kind, text: e, bogus: true };
    case "estimate": return { id, kind, text: e, trait };
    case "attention": return { id, kind, text: e, expect: 2 };
  }
}
