"use client";
import { ArrowRight, BellRing, EyeOff, Fingerprint, Gavel, Lock, ReceiptText, ShieldCheck, Users } from "lucide-react";
import { DemoBanner, LangSwitcher, Logo, ThemeToggle } from "@/components/app-shell";
import { Button } from "@/components/ui/primitives";
import { useI18n, useSlogan } from "@/lib/i18n";
import { useNavigate } from "@/lib/nav";
import { DEMO_PASSWORD, useStore } from "@/lib/store";

/** One idea: a score that cannot be quietly changed. */
export default function LandingPage() {
  const s = useStore();
  const { lang } = useI18n();
  const slogan = useSlogan();
  const L = (uz: string, ru: string) => (lang === "ru" ? ru : uz);
  const navigate = useNavigate();
  async function demo() { await s.login("admin", DEMO_PASSWORD); navigate("/tanlov?s=1"); }
  const how = [
    [EyeOff, L("Ism emas, kod", "Код вместо имени"), L("Har bir tanlovda yangi kod: komissiya HK-7F3A9C ni ko‘radi, nomzod esa faqat HK-••••9C ni. Ismlar barcha baholar muhrlangandan keyin ochiladi.", "Новый код на каждый конкурс: комиссия видит HK-7F3A9C, а сам кандидат только HK-••••9C. Имена раскрываются после того, как все баллы запечатаны.")],
    [Users, L("Qur'a va to‘qnashuv tekshiruvi", "Жребий и проверка конфликта"), L("Komissiya ochiq kalit bilan qur'a orqali tanlanadi; familiya, tuman, ish joyi mosligi avtomatik tekshiriladi.", "Комиссия выбирается жребием с открытым ключом; совпадения фамилии, района и места работы проверяются автоматически.")],
    [Gavel, L("Hamma uchun bir xil suhbat", "Одинаковое интервью для всех"), L("5 ta savol, har bir ball uchun javob namunasi. Test esa avtomatik baholanadi.", "5 вопросов, у каждого балла есть пример ответа. Тест оценивается автоматически.")],
    [Lock, L("Muhr", "Печать"), L("Ball qo‘yilgan zahoti SHA-256 bilan muhrlanadi va oldingi muhrga bog‘lanadi.", "Балл запечатывается SHA-256 в момент выставления и связывается с предыдущей печатью.")],
    [ReceiptText, L("Nomzodga kvitansiya", "Квитанция кандидату"), L("Nomzod ballar o‘zgarmaganini o‘zi tekshiradi va onlayn apellyatsiya beradi.", "Кандидат сам проверяет, что баллы не менялись, и может подать апелляцию онлайн.")],
    [BellRing, L("Mustaqil kuzatuvchi", "Независимый наблюдатель"), L("Har qanday o‘zgarish korrupsiyaga qarshi nazorat bo‘yicha o‘rinbosarga darhol boradi.", "Любое изменение сразу уходит заместителю по антикоррупционному контролю.")],
  ] as const;
  return (
    <div className="min-h-screen bg-background">
      <DemoBanner />
      <header className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4">
        <Logo />
        <div className="flex items-center gap-1"><LangSwitcher /><ThemeToggle /></div>
      </header>
      <main className="mx-auto max-w-5xl px-4 pb-16">
        <section className="py-10 text-center md:py-16">
          <p className="text-sm font-semibold uppercase tracking-[0.14em] text-brand">{L("Tanlov komissiyasi uchun halollik tizimi", "Система честности для конкурсных комиссий")}</p>
          <h1 className="mt-3 text-4xl font-bold tracking-tight md:text-6xl">{slogan.title}</h1>
          <p className="mt-3 text-xl font-medium text-brand md:text-2xl">{slogan.sub}</p>
          <p className="mx-auto mt-4 max-w-2xl text-lg text-muted-foreground">{L(
            "ARGOS vakansiya va testni avtomatlashtirdi, AssessPro odamni tekshiradi. Suhbat va komissiya qarori esa hamon “qora quti”. HALOL KADRLAR aynan shu bosqichni yopadi: biz tartibni tekshiramiz.",
            "ARGOS автоматизировал вакансии и тест, AssessPro проверяет человека. А интервью и решение комиссии всё ещё «чёрный ящик». HALOL KADRLAR закрывает именно этот этап: мы проверяем процедуру.",
          )}</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            {s.live ? (<>
              <Button size="lg" className="px-8 text-base" onClick={() => navigate("/kirish")}>{L("Kirish", "Войти")}<ArrowRight className="h-4 w-4" /></Button>
              <Button size="lg" variant="outline" className="px-8 text-base" onClick={() => navigate("/kirish?r=1")}>{L("Nomzod sifatida ro‘yxatdan o‘tish", "Регистрация кандидата")}</Button>
            </>) : s.ready && <Button size="lg" className="px-8 text-base" onClick={demo}>{L("Demo: 5 ekran", "Демо: 5 экранов")}<ArrowRight className="h-4 w-4" /></Button>}
          </div>
        </section>
        <section className="grid gap-4 md:grid-cols-3">
          {how.map(([Icon, h, p], k) => (
            <div key={k} className="rounded-2xl border border-border bg-card p-5">
              <Icon className="h-6 w-6 text-brand" />
              <h3 className="mt-3 font-semibold">{h}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{p}</p>
            </div>
          ))}
        </section>
        <section className="mt-10 grid gap-4 md:grid-cols-2">
          <div className="flex gap-3 rounded-2xl border border-border bg-card p-5">
            <Fingerprint className="h-6 w-6 shrink-0 text-brand" />
            <div><p className="font-semibold">{L("Nega bu ishlaydi", "Почему это работает")}</p><p className="mt-1 text-sm text-muted-foreground">{L("Koreya (Kangwon Land: 95% ishga olish tanish orqali) “ko‘r ishga olish”ni joriy qildi; ProZorro hammaga hamma narsani ko‘rsatdi. Korrupsiyani “odam detektorlari” emas, sezdirmay ta'sir qilib bo‘lmaydigan tartiblar kamaytirgan.", "Корея (Kangwon Land: 95% наймов по связям) ввела «слепой найм»; ProZorro показал всё всем. Коррупцию снижали не «детекторы людей», а процедуры, где невозможно повлиять незаметно.")}</p></div>
          </div>
          <div className="flex gap-3 rounded-2xl border border-amber-500/30 bg-amber-50 p-5 dark:bg-amber-500/10">
            <ShieldCheck className="h-6 w-6 shrink-0 text-amber-600" />
            <p className="text-sm text-amber-900 dark:text-amber-100">{L(
              "Biz odamlarga “korrupsiyaga moyillik foizi” qo‘ymaymiz. Halollik testi — faqat suhbatchi uchun signal, verdikt emas. Yakuniy qarorni inson qabul qiladi, lekin uni sezdirmay o‘zgartira olmaydi.",
              "Мы не ставим людям «процент коррупционности». Тест честности — только сигнал интервьюеру, не вердикт. Решение принимает человек, но незаметно изменить его он не может.",
            )}</p>
          </div>
        </section>
      </main>
    </div>
  );
}
