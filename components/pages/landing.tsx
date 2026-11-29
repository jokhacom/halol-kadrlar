"use client";
import { ArrowRight, Eye, FileSearch, Fingerprint, Gauge, History, Lock, Scale, ShieldAlert, ShieldCheck, Sparkles, Users, Wand2 } from "lucide-react";
import { DemoBanner, LangSwitcher, Logo, ThemeToggle } from "@/components/app-shell";
import { RiskGauge } from "@/components/risk";
import { buttonVariants } from "@/components/ui/primitives";
import { DEMO_NOTICE } from "@/lib/data";
import { useI18n } from "@/lib/i18n";
import { Link } from "@/lib/nav";
import { useStore } from "@/lib/store";
import { homeFor } from "@/lib/rbac";
import { cn } from "@/lib/utils";

export default function LandingPage() {
  const { t } = useI18n();
  const s = useStore();
  const start = s.user ? homeFor(s.user.role) : "/kirish";
  const rules = [
    [Gauge, "Ballar tafovuti", "Yozma test 95, amaliy 88, suhbat 20 — keskin farq inson tekshiruviga yuboriladi."],
    [Users, "Komissiya anomaliyasi", "85, 88 va 25 — bir a'zoning keskin farqli bahosi aniqlanadi va izoh so‘raladi."],
    [History, "Shubhali o‘zgartirish", "Yakunlangan ball, takroriy yoki sababsiz o‘zgarish, mezonlarni kech o‘zgartirish."],
    [Scale, "Manfaatlar to‘qnashuvi", "Faqat e'lon qilingan va qonuniy olingan ma'lumotlar. Familiya yoki millat bo‘yicha taxmin yo‘q."],
    [Fingerprint, "Shubhali naqshlar", "Bir baholovchidan yuqori ballar konsentratsiyasi, reytingni izohsiz o‘zgartirish."],
  ] as const;
  return (
    <div className="min-h-screen">
      <DemoBanner />
      <header className="relative overflow-hidden bg-navy text-white">
        <div className="grid-bg absolute inset-0 opacity-60" />
        <div className="absolute -right-40 -top-40 h-[520px] w-[520px] rounded-full bg-brand/30 blur-3xl" />
        <nav className="relative mx-auto flex max-w-7xl items-center justify-between px-4 py-5 md:px-6">
          <Logo light />
          <div className="flex items-center gap-1">
            <LangSwitcher light /><ThemeToggle light />
            <Link href={start} className={cn(buttonVariants({ size: "sm" }), "ml-2 bg-white text-navy hover:bg-blue-50")}>{t(s.user ? "Platformaga o‘tish" : "Kirish")}</Link>
          </div>
        </nav>
        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-4 pb-20 pt-10 md:px-6 lg:grid-cols-[1.15fr_1fr] lg:pb-28 lg:pt-16">
          <div className="animate-fade-in">
            <p className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-medium text-blue-100"><Sparkles className="h-3.5 w-3.5 text-amber-300" />{t("Talabalar innovatsion loyihasi · GovTech prototip")}</p>
            <h1 className="mt-5 text-4xl font-semibold leading-[1.08] tracking-tight md:text-6xl">HALOL KADRLAR</h1>
            <p className="mt-4 max-w-xl text-xl font-medium leading-snug text-blue-100 md:text-2xl">{t("adolatli tanlov, shaffof baholash va korrupsiya xavfini erta aniqlash.")}</p>
            <p className="mt-4 max-w-xl text-sm leading-relaxed text-blue-100/75 md:text-base">{t("Davlat tashkilotlariga ishga qabul jarayonida baholash naqshlarini kuzatuvchi, xavf belgilarini tushuntirib beruvchi va mustaqil nazoratni qo‘llab-quvvatlovchi monitoring platformasi. Mavjud tizimlarni almashtirmaydi — ularni to‘ldiradi.")}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href={s.user ? "/simulyator" : "/kirish"} className={cn(buttonVariants({ size: "lg" }), "shadow-lg shadow-brand/40")}><Wand2 className="h-4 w-4" />{t("Simulyatorni sinab ko‘rish")}</Link>
              <Link href={start} className={cn(buttonVariants({ size: "lg", variant: "outline" }), "border-white/20 bg-white/5 text-white hover:bg-white/10")}>{t("Monitoring markazi")}<ArrowRight className="h-4 w-4" /></Link>
            </div>
          </div>
          <div className="animate-fade-in rounded-2xl border border-white/10 bg-white/[0.06] p-5 shadow-2xl backdrop-blur" style={{ animationDelay: "120ms" }}>
            <div className="flex items-center justify-between text-xs text-blue-200"><span className="font-mono">HK-1024 · TL-2026-003</span><span className="flex items-center gap-1.5"><span className="h-1.5 w-1.5 animate-pulse rounded-full bg-red-400" />{t("Kritik signal")}</span></div>
            <div className="mt-3 flex items-end gap-5">
              <div className="text-white [&_.text-muted]:text-white/10"><RiskGauge score={81} size={150} /></div>
              <div className="flex-1 space-y-2 text-sm">
                {[["Yozma test", 95], ["Amaliy topshiriq", 88], ["Suhbat", 20]].map(([l, v]) => (
                  <div key={l as string}><div className="flex justify-between text-xs text-blue-100/80"><span>{t(l as string)}</span><span className="tabular-nums">{v}/100</span></div><div className="mt-1 h-1.5 rounded-full bg-white/10"><div className={cn("h-1.5 rounded-full", (v as number) < 50 ? "bg-red-400" : "bg-blue-400")} style={{ width: `${v}%` }} /></div></div>
                ))}
              </div>
            </div>
            <p className="mt-4 rounded-lg border border-amber-300/30 bg-amber-300/10 p-3 text-sm text-amber-100">{t("Diqqat: Nomzodning test va suhbat natijalari o‘rtasida sezilarli tafovut aniqlandi.")}</p>
            <p className="mt-2 text-[11px] text-blue-200/70">{t("Xavf bahosi korrupsiya isboti emas — yakuniy qaror inson tomonidan qabul qilinadi.")}</p>
          </div>
        </div>
      </header>

      <section className="mx-auto max-w-7xl px-4 py-20 md:px-6">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand">{t("Tushuntiriladigan xavf mexanizmi")}</p>
        <h2 className="mt-2 max-w-2xl text-3xl font-semibold tracking-tight">{t("Beshta ochiq qoida. Har bir ball manbasi ko‘rsatiladi.")}</h2>
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {rules.map(([Icon, title, text], i) => (
            <div key={title} className="group rounded-2xl border border-border bg-card p-5 transition hover:-translate-y-0.5 hover:border-brand/40 hover:shadow-lg">
              <div className="flex items-center justify-between"><div className="grid h-10 w-10 place-items-center rounded-xl bg-brand-50 text-brand dark:bg-brand/15"><Icon className="h-5 w-5" /></div><span className="font-mono text-xs text-muted-foreground">R{i + 1}</span></div>
              <h3 className="mt-4 font-semibold">{t(title)}</h3>
              <p className="mt-1.5 text-sm text-muted-foreground">{t(text)}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="border-y border-border bg-card">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-20 md:px-6 lg:grid-cols-4">
          {[[Eye, "Kuzatish", "Har bir baho, o‘zgarish va qaror xesh-zanjirli audit jurnaliga yoziladi."], [ShieldAlert, "Aniqlash", "Qoidalar mexanizmi xavf bahosi, dalillar va ishonchlilik darajasini hisoblaydi."], [FileSearch, "Tekshirish", "Auditor ish ochadi, izoh so‘raydi va natijani hujjatlashtiradi."], [ShieldCheck, "Shaffoflik", "Nomzod o‘z balli qanday hisoblanganini ko‘radi va apellyatsiya beradi."]].map(([Icon, title, text], i) => {
            const I = Icon as typeof Eye;
            return (
              <div key={title as string}>
                <div className="flex items-center gap-3"><span className="grid h-8 w-8 place-items-center rounded-full bg-navy text-xs font-semibold text-white dark:bg-white dark:text-navy">{i + 1}</span><I className="h-5 w-5 text-brand" /></div>
                <h3 className="mt-4 text-lg font-semibold">{t(title as string)}</h3>
                <p className="mt-1.5 text-sm text-muted-foreground">{t(text as string)}</p>
              </div>
            );
          })}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-20 md:px-6">
        <div className="grid gap-6 lg:grid-cols-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand">{t("To‘rt rol — aniq vakolatlar")}</p>
            <h2 className="mt-2 text-3xl font-semibold tracking-tight">{t("Har kim faqat o‘ziga tegishli ma'lumotni ko‘radi")}</h2>
            <p className="mt-3 text-muted-foreground">{t("Rolga asoslangan kirish server tomonida tekshiriladi. Auditor nomzodlarni psevdonim bo‘yicha ko‘radi, komissiya yakunlangan baholarni yashirincha o‘zgartira olmaydi.")}</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {[["Nomzod", "Ballar, mezonlar, hisoblash tartibi, apellyatsiya"], ["Tanlov komissiyasi", "Tuzilmaviy baholash, yozma asos, deklaratsiya"], ["Auditor", "Xavf dashboardi, tekshiruvlar, izoh so‘rash"], ["Administrator", "Rollar, shablonlar, xavfsizlik, audit jurnali"]].map(([r, d]) => (
              <div key={r} className="rounded-2xl border border-border bg-card p-4"><div className="flex items-center gap-2 font-semibold"><Lock className="h-4 w-4 text-brand" />{t(r)}</div><p className="mt-1 text-sm text-muted-foreground">{t(d)}</p></div>
            ))}
          </div>
        </div>
      </section>

      <footer className="bg-navy text-blue-100/70">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-10 text-sm md:flex-row md:items-center md:justify-between md:px-6">
          <Logo light />
          <p className="max-w-2xl text-xs leading-relaxed">{t(DEMO_NOTICE)} {t("Barcha shaxslar va tashkilotlar fiktiv. Prototip rasmiy sertifikatlanmagan va davlat axborot tizimlariga ulanmagan. Chegaralar rasmiy normativ standart emas.")}</p>
        </div>
      </footer>
    </div>
  );
}
