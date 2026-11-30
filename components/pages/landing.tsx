"use client";
import { ArrowRight, Briefcase, ClipboardList, Mic, PenLine, ShieldCheck, UserCheck } from "lucide-react";
import { DemoBanner, LangSwitcher, Logo, ThemeToggle } from "@/components/app-shell";
import { LEVEL_COLOR } from "@/components/risk";
import { buttonVariants } from "@/components/ui/primitives";
import { useI18n } from "@/lib/i18n";
import { analyzeAssessment, DEMO_ASSESSMENTS } from "@/lib/integrity";
import { Link } from "@/lib/nav";
import { homeFor } from "@/lib/rbac";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";

/** One clear entry point: take the assessment, see an example, or log in as a reviewer. */
export default function LandingPage() {
  const s = useStore();
  const { lang } = useI18n();
  const L = (uz: string, ru: string) => (lang === "ru" ? ru : uz);
  const reviewer = s.user && s.user.role !== "candidate" ? homeFor(s.user.role) : "/kirish";
  const demos = DEMO_ASSESSMENTS.map((d) => ({ d, r: analyzeAssessment(d.input) }));
  return (
    <div className="min-h-screen bg-background">
      <DemoBanner />
      <header className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4">
        <Logo />
        <div className="flex items-center gap-1">
          <LangSwitcher /><ThemeToggle />
          <Link href={reviewer} className={cn(buttonVariants({ size: "sm", variant: "outline" }), "ml-2")}>{L("Tekshiruvchi uchun kirish", "Вход для проверяющего")}</Link>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 pb-16">
        <section className="py-10 text-center md:py-16">
          <h1 className="text-3xl font-semibold tracking-tight md:text-5xl">{L("Nomzodning halolligini baholash", "Оценка добросовестности кандидата")}</h1>
          <p className="mx-auto mt-4 max-w-2xl text-lg text-muted-foreground">{L(
            "Avtomatik tizim: “to‘g‘ri” javoblarni tanlab o‘zini oq ko‘rsatib bo‘lmaydi. Test, “Ish kuni” simulyatsiyasi, esse va suhbat solishtiriladi; natijani hech kim qo‘lda o‘zgartira olmaydi, har qanday aralashuv mustaqil kuzatuvchiga boradi.",
            "Автоматическая система: показать себя «белым», выбирая правильные ответы, не получится. Тест, симуляция «Рабочий день», эссе и собеседование сверяются между собой; результат никто не может изменить вручную, любое вмешательство уходит независимому наблюдателю.",
          )}</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link href="/baho" className={cn(buttonVariants({ size: "lg" }), "px-8 text-base")}>{L("Baholashdan o‘tish", "Пройти оценку")}<ArrowRight className="h-4 w-4" /></Link>
          </div>
        </section>

        <section className="grid gap-4 md:grid-cols-4">
          {[[ClipboardList, L("1. Test", "1. Тест"), L("“To‘g‘ri” javobsiz: majburiy tanlov, kulrang vaziyatlar, yolg‘on shkalasi, soxta qonunlar.", "Без «правильных» ответов: вынужденный выбор, серые ситуации, шкала лжи, фиктивные законы.")],
            [Briefcase, L("2. Ish kuni", "2. Рабочий день"), L("Pochta, KPI va soat — orasida yashirin vasvasalar. So‘z emas, ish baholanadi.", "Почта, KPI и часы — среди задач спрятаны соблазны. Оцениваются поступки, а не слова.")],
            [PenLine, L("3. Esse", "3. Эссе"), L("Qisqa yozma javob. Tizim xavfli iboralarni topib, iqtibos qiladi.", "Короткий письменный ответ. Система находит рискованные фразы и цитирует их.")],
            [Mic, L("4. Suhbat", "4. Собеседование"), L("3 savol — matn yoki ovoz bilan. Testga zid javoblar belgilanadi.", "3 вопроса — текстом или голосом. Противоречия с тестом отмечаются.")]].map(([I, h, p], k) => {
            const Icon = I as typeof Mic;
            return (
              <div key={k} className="rounded-2xl border border-border bg-card p-5">
                <Icon className="h-6 w-6 text-brand" />
                <h3 className="mt-3 font-semibold">{h as string}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{p as string}</p>
              </div>
            );
          })}
        </section>

        <section className="mt-12">
          <h2 className="text-xl font-semibold">{L("Tayyor namunalarni ko‘ring", "Посмотрите готовые примеры")}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{L("Uch nomzod: halol, xavfli va “oq” javoblarni tanlagan — oxirgisi ham ushlanadi.", "Три кандидата: честный, рискованный и тот, кто выбирал только «белые» ответы — его система тоже ловит.")}</p>
          <div className="mt-4 grid gap-4 md:grid-cols-3">
            {demos.map(({ d, r }) => {
              const top = [...(r.cross ?? []), ...r.findings.filter((f) => f.points > 0 && !f.source.ru.startsWith("Сверка"))].slice(0, 2);
              return (
                <Link key={d.id} href={`/baho?id=${d.id}`} className="flex gap-4 rounded-2xl border border-border bg-card p-5 transition hover:border-brand/40 hover:shadow-md">
                  <div className="w-20 shrink-0 text-center"><div className="text-3xl font-bold tabular-nums" style={{ color: LEVEL_COLOR[r.level] }}>{r.score}%</div>{r.method && <div className="mt-1 text-[11px] leading-tight text-muted-foreground">{L("ishonchlilik", "достоверность")}<br /><b className="text-sm" style={{ color: r.method.validityLevel === "ok" ? LEVEL_COLOR.past : LEVEL_COLOR.kritik }}>{r.method.validity}%</b></div>}</div>
                  <div className="min-w-0">
                    <p className="font-semibold">{d.name}</p>
                    {top.length ? top.map((f, k) => <p key={k} className="mt-1 line-clamp-2 text-sm text-muted-foreground"><b className="text-foreground">+{f.points}</b> {lang === "ru" ? f.label.ru : f.label.uz}</p>)
                      : <p className="mt-1 text-sm text-muted-foreground">{L("Javoblar halol: rad etish, xabar berish, qonunga tayanish.", "Ответы добросовестные: отказ, готовность сообщить, опора на закон.")}</p>}
                    <p className="mt-2 text-sm font-medium text-brand">{L("Batafsil →", "Подробнее →")}</p>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>

        <section className="mt-12 grid gap-4 md:grid-cols-2">
          <div className="flex gap-3 rounded-2xl border border-border bg-card p-5">
            <UserCheck className="h-6 w-6 shrink-0 text-brand" />
            <div><p className="font-semibold">{L("Tekshiruvchi uchun", "Для проверяющего")}</p><p className="mt-1 text-sm text-muted-foreground">{L("Barcha nomzodlar ro‘yxati va ularning foizi. Login: auditor, parol: Demo2026!", "Список всех кандидатов с их процентом. Логин: auditor, пароль: Demo2026!")}</p></div>
          </div>
          <div className="flex gap-3 rounded-2xl border border-amber-500/30 bg-amber-50 p-5 dark:bg-amber-500/10">
            <ShieldCheck className="h-6 w-6 shrink-0 text-amber-600" />
            <p className="text-sm text-amber-900 dark:text-amber-100">{L(
              "Foiz — korrupsiya isboti emas, balki tekshiruvchi uchun signal. Ism, familiya, millat, jins va yosh hisobga olinmaydi. Yakuniy qarorni inson qabul qiladi.",
              "Процент — не доказательство коррупции, а сигнал для проверяющего. Имя, фамилия, национальность, пол и возраст не учитываются. Окончательное решение принимает человек.",
            )}</p>
          </div>
        </section>
      </main>
    </div>
  );
}
