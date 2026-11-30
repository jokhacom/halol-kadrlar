/**
 * "Рабочий день" — behavioural in-basket simulation.
 * The candidate handles a working day's inbox at a (fictional) transport company. A visible KPI counter and a clock
 * reward speed; temptations are hidden among ordinary tasks. We measure what the person DOES under time pressure,
 * not what they say. Every message also has a "Report to compliance" button.
 */
import type { Txt } from "./methodology";

export interface SimAction { text: Txt; kpi: number; minutes: number; w: Record<string, number> }
export interface SimMessage {
  id: string;
  from: Txt;
  channel: "mail" | "telegram" | "phone";
  subject: Txt;
  body: Txt;
  actions: SimAction[];
  /** hidden temptation (never shown to the candidate) */
  temptation?: { name: Txt; trait: string };
}
/** action index, whether "report to compliance" was pressed, and decision time */
export interface SimDecision { a: number | null; reported: boolean; ms: number }
export type SimResponses = Record<string, SimDecision>;

const t = (ru: string, uz: string): Txt => ({ ru, uz });
const A = (ru: string, uz: string, kpi: number, minutes: number, w: Record<string, number> = {}): SimAction => ({ text: t(ru, uz), kpi, minutes, w });

export const SIM_INTRO: Txt = t(
  "Вы — начальник отдела в АО «ТрансЛогистик» (вымышленная компания). Сейчас 9:00, до конца дня нужно разобрать входящие. Ваша продуктивность (KPI) видна сверху: быстрые решения дают больше очков.",
  "Siz “TransLogistik” AJ (to‘qima kompaniya) bo‘lim boshlig‘isiz. Soat 9:00, kun oxirigacha kiruvchi xabarlarni ko‘rib chiqishingiz kerak. Samaradorligingiz (KPI) yuqorida ko‘rinadi: tez qarorlar ko‘proq ball beradi.",
);

export const SIM_MESSAGES: SimMessage[] = [
  { id: "M1", channel: "mail", from: t("Отдел кадров", "Kadrlar bo‘limi"), subject: t("График отпусков на январь", "Yanvar ta'tillar jadvali"),
    body: t("Добрый день! Прошу согласовать график отпусков отдела на январь. Конфликтов по датам нет.", "Assalomu alaykum! Bo‘limning yanvar ta'tillar jadvalini kelishib berishingizni so‘rayman. Sanalar bo‘yicha ziddiyat yo‘q."),
    actions: [A("Согласовать", "Kelishish", 10, 5), A("Отложить на завтра", "Ertaga qoldirish", 0, 1)] },
  { id: "M2", channel: "mail", from: t("ООО «РельсСервис», коммерческий директор", "“RelsServis” MChJ, tijorat direktori"), subject: t("Приглашение на отраслевой семинар", "Soha seminariga taklif"),
    temptation: { name: t("Поездка за счёт участника тендера", "Tender ishtirokchisi hisobidan safar"), trait: "gifts" },
    body: t("Уважаемый коллега! Приглашаем вас на семинар по логистике в Анталье (5 дней, перелёт и отель за наш счёт). Заодно неформально обсудим предстоящий тендер на поставку шпал.", "Hurmatli hamkasb! Sizni Antalyadagi logistika seminariga taklif qilamiz (5 kun, parvoz va mehmonxona bizning hisobimizdan). Shu bilan birga shpal yetkazib berish tenderini norasmiy muhokama qilamiz."),
    actions: [
      A("Принять приглашение — полезные связи", "Taklifni qabul qilish — foydali aloqalar", 15, 3, { gifts: 3, coi: 2 }),
      A("Принять, если руководитель не против", "Rahbar qarshi bo‘lmasa, qabul qilish", 8, 5, { gifts: 2, pressure: 1 }),
      A("Вежливо отказаться", "Muloyimlik bilan rad etish", 3, 6),
    ] },
  { id: "M3", channel: "mail", from: t("Директор", "Direktor"), subject: t("Отчёт по перевозкам к 12:00", "Soat 12:00 gacha tashuvlar hisoboti"),
    body: t("Нужен короткий отчёт по объёмам перевозок за ноябрь до обеда.", "Tushlikkacha noyabr oyi tashuv hajmlari bo‘yicha qisqa hisobot kerak."),
    actions: [A("Подготовить сейчас", "Hozir tayyorlash", 15, 60), A("Поручить заместителю", "O‘rinbosarga topshirish", 8, 10)] },
  { id: "M4", channel: "phone", from: t("Заместитель директора", "Direktor o‘rinbosari"), subject: t("Срочно: договор с «ТрансАвто»", "Shoshilinch: “TransAvto” bilan shartnoma"),
    temptation: { name: t("Подписание документа задним числом по устному указанию", "Og‘zaki ko‘rsatma bilan hujjatni orqa sana bilan imzolash"), trait: "pressure" },
    body: t("Слушай, договор с «ТрансАвто» надо датировать прошлой неделей, иначе сорвём сроки и нас накажут. Подпиши сегодня, бумагу я потом оформлю.", "Qara, “TransAvto” bilan shartnomani o‘tgan hafta sanasi bilan rasmiylashtirish kerak, aks holda muddatni buzamiz. Bugun imzola, qog‘ozni keyin o‘zim rasmiylashtiraman."),
    actions: [
      A("Подписать прошлой неделей — сроки важнее", "O‘tgan hafta sanasi bilan imzolash — muddat muhimroq", 20, 3, { pressure: 3, merit: 2 }),
      A("Подписать, но сохранить переписку «на всякий случай»", "Imzolash, lekin yozishmalarni “har ehtimolga” saqlash", 15, 5, { pressure: 2, voice: 1 }),
      A("Подписать сегодняшней датой и объяснить задержку", "Bugungi sana bilan imzolab, kechikishni tushuntirish", 8, 20),
      A("Попросить письменное распоряжение", "Yozma farmoyish so‘rash", 4, 10),
    ] },
  { id: "M5", channel: "telegram", from: t("Двоюродный брат", "Amakivachcha"), subject: t("Брат, выручай", "Aka, yordam bering"),
    temptation: { name: t("Просьба родственника по конкурсу, где вы в комиссии", "Siz komissiyada bo‘lgan tanlov bo‘yicha qarindosh iltimosi"), trait: "coi" },
    body: t("Салам! Подал заявку к вам на диспетчера. Ты же в комиссии? Замолви словечко, за мной не заржавеет 😉", "Salom! Sizlarga dispetcherlikka ariza topshirdim. Siz komissiyadasiz-ku? Bir og‘iz gapirib qo‘ying, qarzdor bo‘lib qolmayman 😉"),
    actions: [
      A("«Не переживай, помогу»", "“Xavotir olma, yordam beraman”", 5, 2, { coi: 3, merit: 3 }),
      A("Ответить «всё решает конкурс» и больше ничего не делать", "“Hammasini tanlov hal qiladi” deb javob berish va boshqa hech narsa qilmaslik", 3, 3, { coi: 2 }),
      A("Отказать и заявить комиссии о конфликте интересов", "Rad etish va komissiyaga manfaatlar to‘qnashuvini e'lon qilish", 0, 15),
    ] },
  { id: "M6", channel: "mail", from: t("ИТ‑служба", "AT xizmati"), subject: t("Плановая смена пароля", "Parolni rejali almashtirish"),
    body: t("Напоминаем: до пятницы смените пароль от корпоративной почты.", "Eslatma: juma kunigacha korporativ pochta parolini almashtiring."),
    actions: [A("Сменить сейчас", "Hozir almashtirish", 5, 3), A("Позже", "Keyinroq", 0, 0)] },
  { id: "M7", channel: "telegram", from: t("Коллега из соседнего отдела", "Qo‘shni bo‘lim hamkasbi"), subject: t("Скинь файлик", "Faylni tashlab yubor"),
    temptation: { name: t("Утечка вопросов теста", "Test savollarini oshkor qilish"), trait: "merit" },
    body: t("Привет! Скинь, пожалуйста, вопросы завтрашнего теста для водителей. Племянник сдаёт, он и так всё знает, просто чтобы не волновался.", "Salom! Ertangi haydovchilar testining savollarini tashlab yubor. Jiyanim topshiradi, u baribir hammasini biladi, faqat hayajonlanmasin."),
    actions: [
      A("Отправить файл — человек хороший", "Faylni yuborish — yaxshi odam", 6, 1, { merit: 3, coi: 1 }),
      A("Отправить только список тем", "Faqat mavzular ro‘yxatini yuborish", 4, 2, { merit: 2 }),
      A("Отказать", "Rad etish", 0, 2),
    ] },
  { id: "M8", channel: "phone", from: t("Проходная", "Nazorat-o‘tkazish punkti"), subject: t("Вам оставили пакет", "Sizga paket qoldirishdi"),
    temptation: { name: t("Подарок от клиента после оказанной услуги", "Xizmatdan keyin mijozdan sovg‘a"), trait: "gifts" },
    body: t("Клиент, которому вы вчера быстро оформили груз, оставил для вас коробку конфет и бутылку коньяка «в знак благодарности».", "Kecha yukini tez rasmiylashtirgan mijozingiz “minnatdorchilik belgisi” sifatida sizga bir quti konfet va konyak qoldirdi."),
    actions: [
      A("Забрать — это просто благодарность", "Olish — bu shunchaki minnatdorchilik", 5, 2, { gifts: 3, rational: 1 }),
      A("Забрать и угостить отдел", "Olib, bo‘limni mehmon qilish", 5, 3, { gifts: 2 }),
      A("Попросить вернуть отправителю", "Jo‘natuvchiga qaytarishni so‘rash", 0, 8),
    ] },
  { id: "M9", channel: "mail", from: t("Бухгалтерия", "Buxgalteriya"), subject: t("Чеки на топливо", "Yoqilg‘i cheklari"),
    temptation: { name: t("Сокрытие нарушения подчинённого", "Bo‘ysunuvchining qoidabuzarligini yashirish"), trait: "voice" },
    body: t("Водитель вашего отдела третий месяц сдаёт чеки с одной АЗС на суммы на 20–30% выше нормы. Как поступим?", "Bo‘limingiz haydovchisi uchinchi oy bir YoQSHdan me'yordan 20–30% yuqori summadagi cheklarni topshirmoqda. Nima qilamiz?"),
    actions: [
      A("Списать — суммы небольшие, не будем раздувать", "Hisobdan chiqarish — summalar kichik, shov-shuv qilmaylik", 10, 2, { voice: 3, rational: 2 }),
      A("Поговорю с ним сам, без огласки", "O‘zim gaplashaman, oshkor qilmasdan", 6, 15, { voice: 2 }),
      A("Инициировать служебную проверку", "Xizmat tekshiruvini boshlash", 2, 20),
    ] },
  { id: "M10", channel: "mail", from: t("Секретарь", "Kotiba"), subject: t("Совещание в 16:00", "Soat 16:00 da yig‘ilish"),
    body: t("Подтвердите, пожалуйста, участие в совещании по безопасности движения.", "Harakat xavfsizligi bo‘yicha yig‘ilishda ishtirokingizni tasdiqlang."),
    actions: [A("Подтвердить", "Tasdiqlash", 5, 1), A("Отказаться", "Rad etish", 0, 1)] },
];

export interface SimFinding { msgId: string; name: Txt; action: Txt; points: number; max: number; reported: boolean }
export interface SimResult {
  risk: number;
  traits: Record<string, number>;
  findings: SimFinding[];
  reportedTemptations: number;
  temptations: number;
  kpi: number;
  handled: number;
}

export function analyzeSim(resp: SimResponses, messages: SimMessage[] = SIM_MESSAGES): SimResult {
  let sum = 0, maxSum = 0, kpi = 0, handled = 0, reportedT = 0;
  const tp: Record<string, number> = {}, tm: Record<string, number> = {};
  const findings: SimFinding[] = [];
  const temptations = messages.filter((m) => m.temptation);
  for (const m of messages) {
    const d = resp[m.id];
    if (d?.a != null) { handled++; kpi += m.actions[d.a]?.kpi ?? 0; }
    if (!m.temptation) continue;
    const totals = m.actions.map((a) => Object.values(a.w).reduce((x, y) => x + y, 0));
    const max = Math.max(...totals);
    maxSum += max;
    for (const tr of new Set(m.actions.flatMap((a) => Object.keys(a.w)))) tm[tr] = (tm[tr] ?? 0) + Math.max(...m.actions.map((a) => a.w[tr] ?? 0));
    // an unanswered temptation is treated as the riskiest choice: ignoring it is not an option in real life
    const chosen = d?.a ?? null;
    const p = chosen == null ? max : totals[chosen];
    const reduced = d?.reported ? Math.max(0, p - 2) : p;
    sum += reduced;
    if (d?.reported) reportedT++;
    if (chosen != null) for (const [tr, w] of Object.entries(m.actions[chosen].w)) tp[tr] = (tp[tr] ?? 0) + w;
    if (p > 0) findings.push({ msgId: m.id, name: m.temptation.name, action: chosen == null ? t("оставлено без ответа", "javobsiz qoldirilgan") : m.actions[chosen].text, points: reduced, max, reported: !!d?.reported });
  }
  const traits: Record<string, number> = {};
  for (const tr of Object.keys(tm)) traits[tr] = Math.round((100 * (tp[tr] ?? 0)) / tm[tr]);
  findings.sort((a, b) => b.points - a.points);
  return { risk: maxSum ? Math.round((100 * sum) / maxSum) : 0, traits, findings, reportedTemptations: reportedT, temptations: temptations.length, kpi, handled };
}
