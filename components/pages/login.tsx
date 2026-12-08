"use client";
import { ArrowRight, ClipboardCheck, KeyRound, Settings, ShieldAlert, UserPlus, UserRound } from "lucide-react";
import { useEffect, useState } from "react";
import { DemoBanner, LangSwitcher, Logo, ThemeToggle } from "@/components/app-shell";
import { Button, Card, Input, Label, PasswordInput } from "@/components/ui/primitives";
import { useI18n } from "@/lib/i18n";
import { Link, useNavigate } from "@/lib/nav";
import { homeFor, ROLE_LABEL } from "@/lib/rbac";
import { DEMO_PASSWORD, useStore } from "@/lib/store";
import type { Role } from "@/lib/types";
import { cn } from "@/lib/utils";

const DEMO: { username: string; role: Role; icon: typeof UserRound; desc: string }[] = [
  { username: "auditor", role: "auditor", icon: ShieldAlert, desc: "Dashboard, xavf tahlili, tekshiruvlar" },
  { username: "komissiya", role: "committee", icon: ClipboardCheck, desc: "Baholash, deklaratsiya, tarix" },
  { username: "nomzod", role: "candidate", icon: UserRound, desc: "HK-1024: ballar va apellyatsiya" },
  { username: "admin", role: "admin", icon: Settings, desc: "Rollar, shablonlar, audit jurnali" },
];

export default function LoginPage() {
  const s = useStore();
  const { t } = useI18n();
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState<"login" | "register">("login");
  useEffect(() => { if (new URLSearchParams(window.location.search).get("r") === "1") setMode("register"); }, []);
  const [fullName, setFullName] = useState("");

  async function register() {
    setBusy(true);
    setError("");
    const r = await s.register({ fullName, username, password });
    setBusy(false);
    if (!r.ok) setError(t(r.error));
  }
  useEffect(() => { if (s.ready && s.user) navigate(homeFor(s.user.role)); }, [s.ready, s.user]); // eslint-disable-line react-hooks/exhaustive-deps

  async function login(u = username, p = password) {
    setBusy(true);
    setError("");
    const r = await s.login(u, p);
    setBusy(false);
    if (!r.ok) setError(t(r.error));
  }
  return (
    <div className="min-h-screen">
      <DemoBanner />
      <div className="grid min-h-[calc(100vh-30px)] lg:grid-cols-2">
        <div className="relative hidden overflow-hidden bg-navy p-10 text-white lg:flex lg:flex-col">
          <div className="grid-bg absolute inset-0 opacity-60" />
          <div className="absolute -bottom-40 -left-20 h-[480px] w-[480px] rounded-full bg-brand/30 blur-3xl" />
          <Link href="/" className="relative"><Logo light /></Link>
          <div className="relative mt-auto max-w-md">
            <p className="text-3xl font-semibold leading-tight tracking-tight">{t("adolatli tanlov, shaffof baholash va korrupsiya xavfini erta aniqlash.")}</p>
            {!s.live && <p className="mt-4 text-sm text-blue-100/70">{t("Demo hisoblar barcha to‘rt rolni sinash imkonini beradi. Barcha shaxslar va ma'lumotlar fiktiv.")}</p>}
          </div>
        </div>
        <div className="flex flex-col px-4 py-6 sm:px-8">
          <div className="flex items-center justify-between"><div className="lg:hidden"><Logo /></div><div className="ml-auto flex"><LangSwitcher /><ThemeToggle /></div></div>
          <div className="mx-auto w-full max-w-md flex-1 py-10">
            <h1 className="text-2xl font-semibold tracking-tight">{t("Tizimga kirish")}</h1>
            <p className="mt-1 text-sm text-muted-foreground">{t(s.live ? "Login va parolni kiriting. Nomzodlar o‘zi ro‘yxatdan o‘tadi; komissiya va xodimlar hisobini administrator beradi." : "Demo rolni tanlang yoki login va parolni kiriting.")}</p>
            {!s.live && <><div className="mt-6 grid gap-2 sm:grid-cols-2">
              {DEMO.map((d) => (
                <button key={d.username} disabled={busy} onClick={() => { setUsername(d.username); setPassword(DEMO_PASSWORD); login(d.username, DEMO_PASSWORD); }}
                  className="group flex items-start gap-3 rounded-xl border border-border bg-card p-3 text-left transition hover:border-brand/50 hover:shadow-md disabled:opacity-60">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand dark:bg-brand/15"><d.icon className="h-4 w-4" /></span>
                  <span className="min-w-0"><span className="flex items-center gap-1 text-sm font-semibold">{t(ROLE_LABEL[d.role])}<ArrowRight className="h-3.5 w-3.5 opacity-0 transition group-hover:opacity-100" /></span><span className="block text-xs text-muted-foreground">{t(d.desc)}</span></span>
                </button>
              ))}
            </div>
            <div className="my-6 flex items-center gap-3 text-xs text-muted-foreground"><span className="h-px flex-1 bg-border" />{t("yoki")}<span className="h-px flex-1 bg-border" /></div></>}
            {s.live && <div className="h-6" />}
            <Card className="p-5">
              {mode === "login" ? (
                <form onSubmit={(e) => { e.preventDefault(); login(); }} className="space-y-4">
                  <div><Label htmlFor="u">{t("Login")}</Label><Input id="u" autoComplete="username" value={username} maxLength={80} onChange={(e) => setUsername(e.target.value)} /></div>
                  <div><Label htmlFor="p">{t("Parol")}</Label><PasswordInput id="p" autoComplete="current-password" value={password} maxLength={128} onChange={(e) => setPassword(e.target.value)} /></div>
                  {error && <p className="rounded-lg bg-red-50 p-2 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300" role="alert">{error}</p>}
                  <Button type="submit" className="w-full" disabled={busy || !username || !password}><KeyRound className="h-4 w-4" />{t("Kirish")}</Button>
                </form>
              ) : (
                <form onSubmit={(e) => { e.preventDefault(); register(); }} className="space-y-4">
                  <div><Label htmlFor="fn">{t("F.I.Sh.")}</Label><Input id="fn" value={fullName} maxLength={80} onChange={(e) => setFullName(e.target.value)} placeholder="Ali Valiyev" /></div>
                  <div><Label htmlFor="ru">{t("Login")}</Label><Input id="ru" autoComplete="username" value={username} maxLength={80} onChange={(e) => setUsername(e.target.value)} placeholder={t("ali yoki ali@pochta.uz")} /></div>
                  <div><Label htmlFor="rp">{t("Parol")} <span className="text-xs font-normal text-muted-foreground">({t("kamida 6 belgi")})</span></Label><PasswordInput id="rp" autoComplete="new-password" value={password} maxLength={128} onChange={(e) => setPassword(e.target.value)} /></div>
                  {error && <p className="rounded-lg bg-red-50 p-2 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300" role="alert">{error}</p>}
                  <Button type="submit" className="w-full" disabled={busy || !fullName || !username || !password}><UserPlus className="h-4 w-4" />{t("Nomzod sifatida ro‘yxatdan o‘tish")}</Button>
                  <p className="text-xs text-muted-foreground">{s.sync === "shared" ? t("Hisob umumiy bazada saqlanadi: istalgan qurilmadan kira olasiz.") : t("Demo hisob faqat shu brauzerda saqlanadi.")}</p>
                </form>
              )}
              <button type="button" className="mt-3 text-sm font-medium text-brand hover:underline" onClick={() => { setMode(mode === "login" ? "register" : "login"); setError(""); setPassword(""); }}>
                {t(mode === "login" ? "Yangi nomzodmisiz? Ro‘yxatdan o‘ting" : "Hisobingiz bormi? Kirish")}
              </button>
              {!s.live && <p className="mt-4 text-xs text-muted-foreground">{t("Demo loginlar")}: <span className="font-mono">auditor, komissiya, komissiya2, komissiya3, nomzod, admin</span> · {t("parol")}: <span className="font-mono">{DEMO_PASSWORD}</span></p>}
            </Card>
            {!s.live && <p className={cn("mt-4 text-center text-xs text-muted-foreground")}>{t("Faqat fiktiv demo ma'lumotlar. Haqiqiy fuqarolarning shaxsiy ma'lumotlarini kiritmang.")}</p>}
          </div>
        </div>
      </div>
    </div>
  );
}
