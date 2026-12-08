"use client";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";

export type Lang = "uz" | "uzc" | "ru";
export const LANGS: { id: Lang; label: string; short: string }[] = [
  { id: "uz", label: "O‘zbekcha (lotin)", short: "UZ" },
  { id: "uzc", label: "Ўзбекча (кирилл)", short: "ЎЗ" },
  { id: "ru", label: "Русский", short: "RU" },
];

const APOS = "['‘’ʻʼ`]";
const PAIRS: [RegExp, string][] = [
  [new RegExp(`O${APOS}`, "g"), "Ў"], [new RegExp(`o${APOS}`, "g"), "ў"],
  [new RegExp(`G${APOS}`, "g"), "Ғ"], [new RegExp(`g${APOS}`, "g"), "ғ"],
  [/Sh/g, "Ш"], [/SH/g, "Ш"], [/sh/g, "ш"], [/Ch/g, "Ч"], [/CH/g, "Ч"], [/ch/g, "ч"],
  [/Yo/g, "Ё"], [/yo/g, "ё"], [/Yu/g, "Ю"], [/yu/g, "ю"], [/Ya/g, "Я"], [/ya/g, "я"], [/Ye/g, "Е"], [/ye/g, "е"],
  [new RegExp(APOS, "g"), "ъ"],
];
const SINGLE: Record<string, string> = {
  a: "а", b: "б", d: "д", e: "е", f: "ф", g: "г", h: "ҳ", i: "и", j: "ж", k: "к", l: "л", m: "м", n: "н", o: "о",
  p: "п", q: "қ", r: "р", s: "с", t: "т", u: "у", v: "в", x: "х", y: "й", z: "з", c: "к", w: "в",
};

function translitWord(w: string): string {
  if (/\d/.test(w) || /^[A-Z]{2,}$/.test(w) || /^[A-Z]{1,4}-/.test(w)) return w;
  let s = w;
  // word-initial e -> э
  s = s.replace(/^E/, "Э").replace(/^e/, "э");
  for (const [re, rep] of PAIRS) s = s.replace(re, rep);
  return s.replace(/[A-Za-z]/g, (ch) => {
    const low = ch.toLowerCase();
    const m = SINGLE[low];
    if (!m) return ch;
    return ch === low ? m : m.toUpperCase();
  });
}

export function toCyrillic(text: string): string {
  return text.replace(/\{[^}]*\}|[A-Za-z'‘’ʻʼ`\-0-9]+/g, (tok) => (tok.startsWith("{") ? tok : translitWord(tok)));
}

const RU: Record<string, string> = {
  "Rostdan ham chiqmoqchimisiz?": "Вы действительно хотите выйти?", "Yo‘q": "Нет", "Ha, chiqish": "Да, выйти",
  "Parolni ko‘rsatish": "Показать пароль", "Parolni yashirish": "Скрыть пароль",
  "Superadmin serverda sozlanmagan: Vercel → halol-kadrlar → Settings → Environment Variables da SUPERADMIN_EMAIL va SUPERADMIN_PASSWORD yo‘q (yoki Production uchun belgilanmagan). Qo‘shgach Redeploy qiling.": "Суперадмин не настроен на сервере: в Vercel → halol-kadrlar → Settings → Environment Variables нет SUPERADMIN_EMAIL и SUPERADMIN_PASSWORD (или у них не отмечен Production). После добавления сделайте Redeploy.",
  "Pochta to‘g‘ri, parol esa Vercel’dagi SUPERADMIN_PASSWORD bilan mos emas.": "Почта верная, но пароль не совпадает с SUPERADMIN_PASSWORD в Vercel.",
  "Bu pochta Vercel’dagi SUPERADMIN_EMAIL bilan mos emas.": "Эта почта не совпадает с SUPERADMIN_EMAIL в Vercel.",
  "Mening profilim": "Мой профиль",
  "Mening arizam": "Моя заявка",
  Superadministrator: "Суперадминистратор",
  "Rol sifatida ko‘rish": "Смотреть как роль",
  "ali yoki ali@pochta.uz": "ali или ali@pochta.uz",
  "Umumiy baza": "Общая база",
  "Ma'lumotlar Supabase bazasida saqlanadi va barcha qurilmalarda ko‘rinadi.": "Данные хранятся в базе Supabase и видны на всех устройствах.",
  "Hisob umumiy bazada saqlanadi: istalgan qurilmadan kira olasiz.": "Аккаунт хранится в общей базе: входить можно с любого устройства.",
  "Demo hisob faqat shu brauzerda saqlanadi.": "Демо-аккаунт хранится только в этом браузере.",
  "Bosh sahifa": "Главная", Dashboard: "Дашборд", Tanlovlar: "Конкурсы", Nomzodlar: "Кандидаты",
  "AI Xavf tahlili": "AI анализ рисков", "Tekshiruv markazi": "Центр проверок", "Tanlov simulyatori": "Симулятор конкурса",
  "Shaffoflik tarixi": "История прозрачности", Hisobotlar: "Отчёты", Sozlamalar: "Настройки", Baholash: "Оценивание",
  "Mening arizalarim": "Мои заявки", Chiqish: "Выйти", Kirish: "Войти", "Tizimga kirish": "Вход в систему",
  "Korrupsiya xavflarini monitoring qilish markazi": "Центр мониторинга коррупционных рисков",
  "Jami tanlovlar": "Всего конкурсов", "Tekshirilgan nomzodlar": "Проверено кандидатов",
  "Xavf aniqlangan tanlovlar": "Конкурсы с выявленным риском", "Yuqori xavfli holatlar": "Случаи высокого риска",
  "Ko‘rib chiqilayotgan holatlar": "Случаи на рассмотрении", "Yakunlangan tekshiruvlar": "Завершённые проверки",
  "Past xavf": "Низкий риск", "O‘rta xavf": "Средний риск", "Yuqori xavf": "Высокий риск", "Kritik xavf": "Критический риск",
  Yangi: "Новый", Tekshirilmoqda: "Проверяется", "Izoh so‘ralgan": "Запрошено объяснение", "Xavf tasdiqlanmadi": "Риск не подтверждён",
  "Qo‘shimcha tekshiruvga yuborildi": "Направлено на доп. проверку", Yakunlandi: "Завершено",
  "Demo ma'lumotlar — haqiqiy davlat statistikasi emas.": "Демо-данные — не официальная государственная статистика.",
  "Demo rejim": "Демо-режим", "Server rejimi": "Серверный режим", Nomzod: "Кандидат", "Tanlov komissiyasi": "Конкурсная комиссия",
  Auditor: "Аудитор", Administrator: "Администратор", Qidirish: "Поиск", Saqlash: "Сохранить", Bekor: "Отмена",
  "Xavf darajasi": "Уровень риска", "Xavf bahosi": "Оценка риска", Tashkilot: "Организация", Tanlov: "Конкурс", Sana: "Дата",
  Holat: "Статус", Toifa: "Категория", "Mas'ul auditor": "Ответственный аудитор", Batafsil: "Подробнее",
  "Xavf tendensiyasi (oylar bo‘yicha)": "Динамика рисков (по месяцам)", "Tashkilotlar bo‘yicha xavf taqsimoti": "Распределение рисков по организациям",
  "Tanlov bosqichlari bo‘yicha xavf": "Риски по этапам конкурса", "Test va suhbat natijalarini solishtirish": "Сравнение результатов теста и собеседования",
  "Komissiya baholaridagi nomuvofiqlik": "Несогласованность оценок комиссии", "Xavf signallari holati": "Статус сигналов риска",
  "Ishga tushgan indikatorlar": "Сработавшие индикаторы", "Tasdiqlovchi dalillar": "Подтверждающие данные",
  "Ishonchlilik va ma'lumot cheklovlari": "Достоверность и ограничения данных", "Tavsiya etilgan harakat": "Рекомендуемое действие",
  "Tekshiruv holati": "Статус проверки", "Sun'iy korrupsiya xavfi holatini yaratish": "Создать искусственный сценарий коррупционного риска",
  "Ruxsat yo‘q": "Нет доступа", "Til": "Язык", "Mavzu": "Тема", "Yorug‘": "Светлая", "Qorong‘i": "Тёмная",
  "Barcha holatlar": "Все статусы", "Barcha tashkilotlar": "Все организации", "Barcha darajalar": "Все уровни",
  "Hisobotni yuklab olish": "Скачать отчёт", "Chop etish": "Печать", "Eksport (CSV)": "Экспорт (CSV)",
  "Rol": "Роль", "Foydalanuvchilar": "Пользователи", "Xavf qoidalari": "Правила риска", "Baholash shablonlari": "Шаблоны оценивания",
  "Saqlash muddati": "Срок хранения", "Kirish jurnali": "Журнал доступа", "Yaxlitlikni tekshirish": "Проверить целостность",
  "Nomzodlar soni": "Число кандидатов", "Bosqich": "Этап", "Komissiya": "Комиссия", "Yakuniy ball": "Итоговый балл", "O‘rin": "Место",
  "Apellyatsiya": "Апелляция", "Apellyatsiya yuborish": "Подать апелляцию", "Yozma test": "Письменный тест",
  "Rejali monitoring. Qo‘shimcha harakat talab etilmaydi.": "Плановый мониторинг. Дополнительных действий не требуется.",
  "Komissiyadan yozma izoh so‘rash va auditor tomonidan ko‘rib chiqish.": "Запросить у комиссии письменное объяснение и передать на рассмотрение аудитору.",
  "Tekshiruv ishini ochish, baholash tarixi va izohlarni mustaqil tahlil qilish.": "Открыть дело проверки, независимо проанализировать историю оценок и комментарии.",
  "Zudlik bilan mustaqil tekshiruv. Natijalarni e'lon qilishni tekshiruv yakunigacha to‘xtatib turish tavsiya etiladi (faqat inson qarori bilan).": "Срочная независимая проверка. Рекомендуется приостановить объявление результатов до её завершения (только решением человека).",
  "tekshiruv ochish": "открыть проверку", "Tekshiruv ishi ochildi": "Дело проверки открыто",
  "Nomzodlar bahosi": "Оценки кандидатов", "Metodikalar konstruktori": "Конструктор методик", "Muhrlangan tanlov": "Запечатанный конкурс", "Test moduli: signal, verdikt emas": "Тест-модуль: сигнал, не вердикт", "Test konstruktori": "Конструктор теста", Modul: "Модуль", "Kod olish va test": "Получить код и пройти тест", "Mustaqil kuzatuvchi": "Независимый наблюдатель", "Asosiy": "Главное", "Yana (kengaytirilgan prototip)": "Ещё (расширенный прототип)",
  "Nazorat": "Контроль", "Shaffoflik": "Прозрачность", "Tizim": "Система", "Halollik bahosidan o‘tish": "Пройти оценку",
  "Amaliy topshiriq": "Практическое задание", Suhbat: "Собеседование", "Manfaatlar to‘qnashuvini e'lon qilish": "Заявить о конфликте интересов",
};

export function translate(lang: Lang, s: string): string {
  if (lang === "uz") return s;
  if (lang === "ru") return RU[s] ?? s;
  return toCyrillic(s);
}

interface I18nCtx { lang: Lang; setLang: (l: Lang) => void; t: (s: string) => string; }
const Ctx = createContext<I18nCtx>({ lang: "uz", setLang: () => {}, t: (s) => s });

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>("ru");
  useEffect(() => {
    try {
      const l = localStorage.getItem("hk-lang") as Lang | null;
      if (l && LANGS.some((x) => x.id === l)) setLangState(l);
    } catch {}
  }, []);
  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    try { localStorage.setItem("hk-lang", l); } catch {}
    document.documentElement.lang = l === "ru" ? "ru" : "uz";
  }, []);
  const t = useCallback((s: string) => translate(lang, s), [lang]);
  return <Ctx.Provider value={{ lang, setLang, t }}>{children}</Ctx.Provider>;
}
export const useI18n = () => useContext(Ctx);

/** The product slogan, written out by hand in all three languages (not machine-transliterated). */
export const SLOGAN: Record<Lang, { title: string; sub: string }> = {
  uz: { title: "Lavozimni sotib bo‘lmaydi", sub: "Ballni na soxtalashtirib, na jimgina tuzatib bo‘ladi" },
  uzc: { title: "Лавозимни сотиб бўлмайди", sub: "Баллни на сохталаштириб, на жимгина тузатиб бўлади" },
  ru: { title: "Должность нельзя купить", sub: "Балл нельзя ни подделать, ни тихо исправить" },
};
export const useSlogan = () => SLOGAN[useContext(Ctx).lang];
