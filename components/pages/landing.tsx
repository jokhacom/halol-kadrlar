"use client";
import { ArrowRight, ClipboardList, Mic, PenLine, ShieldCheck, UserCheck } from "lucide-react";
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
            "Nomzod test, esse va suhbatdan o‘tadi. Tizim bitta korrupsion xulq-atvor xavfi foizini va uning sabablarini — nomzodning o‘z javoblaridan iqtiboslar bilan — ko‘rsatadi.",
            "Кандидат проходит тест, пишет эссе и отвечает на вопросы собеседования. Система показывает один процент риска коррупционного поведения и его причины — с цитатами из ответов самого кандидата.",
          )}</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link href="/baho" className={cn(buttonVariants({ size: "lg" }), "px-8 text-base")}>{L("Baholashdan o‘tish", "Пройти оценку")}<ArrowRight className="h-4 w-4" /></Link>
          </div>
        </section>

        <section className="grid gap-4 md:grid-cols-3">
          {[[ClipboardList, L("1. Test", "1. Тест"), L("8 ta hayotiy vaziyat: sovg‘a, qarindosh, bosim, maxfiy savollar.", "8 жизненных ситуаций: подарок, родственник, давление, утечка вопросов.")],
            [PenLine, L("2. Esse", "2. Эссе"), L("Qisqa yozma javob. Tizim xavfli iboralarni topib, iqtibos qiladi.", "Короткий письменный ответ. Система находит рискованные фразы и цитирует их.")],
            [Mic, L("3. Suhbat", "3. Собеседование"), L("3 savol — matn yoki ovoz bilan.", "3 вопроса — текстом или голосом.")]].map(([I, h, p], k) => {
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
          <p className="mt-1 text-sm text-muted-foreground">{L("Ikki nomzod bir xil savollarga turlicha javob bergan — farqni darhol ko‘rasiz.", "Два кандидата ответили на одни и те же вопросы по-разному — разница видна сразу.")}</p>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {demos.map(({ d, r }) => {
              const top = r.findings.filter((f) => f.points > 0).slice(0, 2);
              return (
                <Link key={d.id} href={`/baho?id=${d.id}`} className="flex gap-4 rounded-2xl border border-border bg-card p-5 transition hover:border-brand/40 hover:shadow-md">
                  <div className="w-24 shrink-0 text-center"><div className="text-4xl font-bold tabular-nums" style={{ color: LEVEL_COLOR[r.level] }}>{r.score}%</div></div>
                  <div className="min-w-0">
                    <p className="font-semibold">{d.name}</p>
                    {top.length ? top.map((f, k) => <p key={k} className="mt-1 truncate text-sm text-muted-foreground"><b className="text-foreground">+{f.points}</b> «{f.quote}»</p>)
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
