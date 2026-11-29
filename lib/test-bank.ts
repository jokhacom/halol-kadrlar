/**
 * Built-in demo test for live competitions: 10 multiple-choice questions on public-service ethics
 * and anti-corruption basics. Auto-scored (10 points per correct answer).
 * Prototype content — a real deployment would draw questions from an approved, rotating question bank.
 */
export interface TestQuestion {
  q: string;
  options: string[];
  answer: number;
}

export const TEST_QUESTIONS: TestQuestion[] = [
  {
    q: "O‘zbekiston Respublikasining “Korrupsiyaga qarshi kurashish to‘g‘risida”gi Qonuni qaysi yilda qabul qilingan?",
    options: ["2012", "2017", "2020", "2022"],
    answer: 1,
  },
  {
    q: "O‘zbekiston Respublikasi Korrupsiyaga qarshi kurashish agentligi qaysi yilda tashkil etilgan?",
    options: ["2016", "2018", "2020", "2023"],
    answer: 2,
  },
  {
    q: "Xalqaro korrupsiyaga qarshi kurash kuni qachon nishonlanadi?",
    options: ["1-may", "9-dekabr", "10-dekabr", "8-mart"],
    answer: 1,
  },
  {
    q: "“Manfaatlar to‘qnashuvi” deganda nima tushuniladi?",
    options: [
      "Ikki tashkilot o‘rtasidagi shartnomaviy nizo",
      "Xodimning shaxsiy manfaati xizmat vazifalarini xolis bajarishiga ta'sir qilishi mumkin bo‘lgan holat",
      "Komissiya a'zolari o‘rtasidagi fikr farqi",
      "Nomzodlar o‘rtasidagi raqobat",
    ],
    answer: 1,
  },
  {
    q: "Tanlov komissiyasi a'zosi nomzodlardan biri uning qarindoshi ekanini bilib qoldi. To‘g‘ri harakat qaysi?",
    options: [
      "Hech kimga aytmasdan xolis baholashga harakat qilish",
      "Nomzodga o‘rtacha ball qo‘yish",
      "Manfaatlar to‘qnashuvini yozma e'lon qilish va ushbu nomzodni baholashdan chetlashish",
      "Nomzodni tanlovdan chiqarib yuborish",
    ],
    answer: 2,
  },
  {
    q: "Tanlovning baholash mezonlari va ularning vaznlari qachon e'lon qilinishi kerak?",
    options: [
      "Arizalar qabul qilish boshlanishidan oldin",
      "Suhbatdan keyin",
      "G‘olib aniqlangandan keyin",
      "Faqat komissiya a'zolariga, e'lon qilinmaydi",
    ],
    answer: 0,
  },
  {
    q: "Tanlovda test vazni 50%, suhbat vazni 50%. Nomzod testdan 80, suhbatdan 60 ball oldi. Yakuniy ball qancha?",
    options: ["60", "65", "70", "140"],
    answer: 2,
  },
  {
    q: "Yakunlangan baholash natijasini o‘zgartirish zarur bo‘lsa, shaffof tizimda nima qilinadi?",
    options: [
      "Eski qiymat o‘chiriladi va yangisi yoziladi",
      "O‘zgarish asosi, muallif, eski va yangi qiymat bilan audit jurnaliga yoziladi",
      "Faqat komissiya raisi og‘zaki tasdiqlaydi",
      "Natijani o‘zgartirib bo‘lmaydi, tanlov bekor qilinadi",
    ],
    answer: 1,
  },
  {
    q: "Davlat xizmatiga qabul qilishda nomzodni baholashda qaysi omil qonuniy va xolis hisoblanadi?",
    options: [
      "Nomzodning familiyasi va kelib chiqishi",
      "Tanish-bilishlarning tavsiyasi",
      "Oldindan e'lon qilingan mezonlar bo‘yicha bilim va ko‘nikmalar",
      "Nomzodning tashqi ko‘rinishi",
    ],
    answer: 2,
  },
  {
    q: "Xodimga xizmat vazifasi bilan bog‘liq qaror evaziga “minnatdorchilik” sifatida pul taklif qilindi. Bu qanday baholanadi?",
    options: [
      "Odatiy mehmondo‘stlik",
      "Pora berish taklifi — rad etish va belgilangan tartibda xabar berish kerak",
      "Agar summa kichik bo‘lsa, ruxsat etiladi",
      "Faqat ish vaqtidan tashqarida bo‘lsa, ruxsat etiladi",
    ],
    answer: 1,
  },
];

export const DEFAULT_TEST_TIME_LIMIT_SEC = 600;

export function scoreTest(answers: (number | null)[]): { correct: number; total: number; score: number } {
  const total = TEST_QUESTIONS.length;
  const correct = TEST_QUESTIONS.reduce((n, q, i) => n + (answers[i] === q.answer ? 1 : 0), 0);
  return { correct, total, score: Math.round((correct / total) * 100) };
}
