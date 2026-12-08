"use client";
import {
  Activity, BarChart3, ClipboardCheck, FileSearch, FileText, Gauge, History, Languages, LogOut, Menu, Moon,
  Settings, ShieldAlert, Sun, UserRound, Users, Wand2, X, Briefcase, Lock, Server, FlaskConical,
  BellRing, Wrench,
} from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { DEMO_NOTICE } from "@/lib/data";
import { LANGS, useI18n } from "@/lib/i18n";
import { Link, useNavigate, usePathname } from "@/lib/nav";
import { can, ROLE_LABEL, ROUTE_PERMISSION, type Permission } from "@/lib/rbac";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import { useTheme } from "./providers";
import { Button, Card } from "./ui/primitives";

export const NAV: { href: string; label: string; icon: typeof Gauge; perm: Permission; group: string }[] = [
  { href: "/tanlov", label: "Muhrlangan tanlov", icon: Lock, perm: "sealed:view", group: "Asosiy" },
  { href: "/kuzatuv", label: "Mustaqil kuzatuvchi", icon: BellRing, perm: "observer:view", group: "Asosiy" },
  { href: "/baholar", label: "Test moduli: signal, verdikt emas", icon: ClipboardCheck, perm: "assessments:view", group: "Modul" },
  { href: "/konstruktor", label: "Test konstruktori", icon: Wrench, perm: "methods:manage", group: "Modul" },
  { href: "/mening-arizalarim", label: "Mening arizalarim", icon: UserRound, perm: "own_application:view", group: "Tanlovlar" },
  { href: "/baholash", label: "Baholash", icon: ClipboardCheck, perm: "evaluate", group: "Tanlovlar" },
  { href: "/dashboard", label: "Dashboard", icon: Gauge, perm: "dashboard:view", group: "Tanlovlar" },
  { href: "/tanlovlar", label: "Tanlovlar", icon: Briefcase, perm: "competitions:view", group: "Tanlovlar" },
  { href: "/nomzodlar", label: "Nomzodlar", icon: Users, perm: "candidates:view", group: "Tanlovlar" },
  { href: "/xavf-tahlili", label: "AI Xavf tahlili", icon: ShieldAlert, perm: "risk:view", group: "Nazorat" },
  { href: "/tekshiruv", label: "Tekshiruv markazi", icon: FileSearch, perm: "cases:view", group: "Nazorat" },
  { href: "/simulyator", label: "Tanlov simulyatori", icon: Wand2, perm: "simulator:use", group: "Nazorat" },
  { href: "/shaffoflik", label: "Shaffoflik tarixi", icon: History, perm: "audit:view", group: "Shaffoflik" },
  { href: "/hisobotlar", label: "Hisobotlar", icon: BarChart3, perm: "reports:view", group: "Shaffoflik" },
  { href: "/sozlamalar", label: "Sozlamalar", icon: Settings, perm: "settings:manage", group: "Tizim" },
  { href: "/profil", label: "Mening profilim", icon: UserRound, perm: "profile:edit", group: "Asosiy" },
];

export function Logo({ light, compact }: { light?: boolean; compact?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <div className="relative grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-brand to-navy shadow-md shadow-brand/30">
        <svg viewBox="0 0 24 24" className="h-5 w-5 text-white" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 2.5 4 5.5v6c0 5 3.4 8.7 8 10 4.6-1.3 8-5 8-10v-6l-8-3Z" />
          <path d="m8.5 12 2.5 2.5 4.5-5" />
        </svg>
      </div>
      {!compact && (
        <div className="leading-none">
          <div className={cn("text-[15px] font-bold tracking-[0.08em]", light ? "text-white" : "text-navy dark:text-white")}>HALOL KADRLAR</div>
          <div className={cn("mt-1 text-[10px] font-medium uppercase tracking-[0.14em]", light ? "text-blue-200/80" : "text-muted-foreground")}>GovTech · prototip</div>
        </div>
      )}
    </div>
  );
}

export function LangSwitcher({ light }: { light?: boolean }) {
  const { lang, setLang, t } = useI18n();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const h = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, []);
  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen(!open)} aria-label={t("Til")} className={cn("flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold transition", light ? "text-white hover:bg-white/10" : "hover:bg-muted")}>
        <Languages className="h-4 w-4" />{LANGS.find((l) => l.id === lang)!.short}
      </button>
      {open && (
        <div className="absolute right-0 z-50 mt-1 w-48 animate-fade-in overflow-hidden rounded-xl border border-border bg-card p-1 text-foreground shadow-xl">
          {LANGS.map((l) => (
            <button key={l.id} onClick={() => { setLang(l.id); setOpen(false); }} className={cn("flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm hover:bg-muted", lang === l.id && "font-semibold text-brand")}>
              {l.label}<span className="text-[10px] text-muted-foreground">{l.short}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function ThemeToggle({ light }: { light?: boolean }) {
  const { theme, toggle } = useTheme();
  const { t } = useI18n();
  return (
    <button onClick={toggle} aria-label={t("Mavzu")} className={cn("grid h-9 w-9 place-items-center rounded-lg transition", light ? "text-white hover:bg-white/10" : "hover:bg-muted")}>
      {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
    </button>
  );
}

export function DemoBanner() {
  const { t } = useI18n();
  const { live } = useStore();
  if (live) return null;
  return (
    <div className="no-print flex items-center justify-center gap-2 bg-navy px-4 py-1.5 text-center text-[11px] font-medium text-blue-100">
      <FlaskConical className="h-3.5 w-3.5 shrink-0 text-amber-300" />
      <span>{t(DEMO_NOTICE)} {t("Prototip davlat tizimlariga ulanmagan va rasmiy sertifikatlanmagan.")}</span>
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const store = useStore();
  const { t } = useI18n();
  const path = usePathname();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const role = store.role;

  const routeKey = Object.keys(ROUTE_PERMISSION).find((r) => path === r || path.startsWith(r + "/"));
  const needed = routeKey ? ROUTE_PERMISSION[routeKey] : undefined;
  const allowed = !needed || store.allows(needed);

  useEffect(() => {
    if (store.ready && !store.user) navigate("/kirish");
  }, [store.ready, store.user]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (store.ready && store.user && routeKey) store.logAccess(routeKey, allowed);
    setMobileOpen(false);
  }, [path, store.ready, store.user?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!store.ready || !store.user) {
    return <div className="grid min-h-screen place-items-center"><Activity className="h-6 w-6 animate-pulse text-brand" /></div>;
  }
  // Live site: only the working sections (contest, observer, settings, profile). The extended prototype stays in the demo.
  const LIVE_NAV = ["/tanlov", "/kuzatuv", "/sozlamalar", "/profil"];
  const items = NAV.filter((n) => store.allows(n.perm) && (!store.live || LIVE_NAV.includes(n.href)));
  const groups = [...new Set(items.map((i) => i.group))];

  const renderGroup = (g: string) => (
    <div key={g}>
      <p className="mb-1.5 px-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-blue-200/50">{t(g)}</p>
      <ul className="space-y-0.5">
        {items.filter((i) => i.group === g).map((i) => {
          const active = path === i.href || path.startsWith(i.href + "/");
          return (
            <li key={i.href}>
              <Link href={i.href} className={cn("group flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition", active ? "bg-white/10 font-medium text-white shadow-[inset_2px_0_0_#60a5fa]" : "text-blue-100/75 hover:bg-white/5 hover:text-white")}>
                <i.icon className={cn("h-4 w-4", active ? "text-blue-300" : "text-blue-200/60 group-hover:text-blue-200")} />{t(i.label)}
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );

  const sidebar = (
    <nav className="flex h-full flex-col gap-6 overflow-y-auto px-3 py-5">
      <Link href="/" className="px-2"><Logo light /></Link>
      {store.role === "candidate" && (
        <Link href={store.live ? "/tanlov" : "/tanlov?s=2"} className="rounded-lg bg-brand px-3 py-2 text-center text-sm font-medium text-white hover:bg-brand/90">{t(store.live ? "Mening arizam" : "Kod olish va test")}</Link>
      )}
      {groups.filter((g) => g === "Asosiy" || (store.live && g === "Tizim")).map((g) => renderGroup(g))}
      {!store.live && groups.some((g) => g !== "Asosiy") && (
        <details className="group/more" open={groups.filter((g) => g !== "Asosiy").some((g) => items.some((i) => i.group === g && (path === i.href || path.startsWith(i.href + "/"))))}>
          <summary className="cursor-pointer list-none rounded-lg px-3 py-2 text-sm text-blue-100/75 hover:bg-white/5 hover:text-white">{t("Yana (kengaytirilgan prototip)")} ▾</summary>
          <div className="mt-3 space-y-5">{groups.filter((g) => g !== "Asosiy").map((g) => renderGroup(g))}</div>
        </details>
      )}
      <div className="mt-auto rounded-xl border border-white/10 bg-white/5 p-3 text-xs text-blue-100/80">
        <div className="flex items-center gap-2 font-medium text-white">
          {store.sync === "shared" || store.serverMode ? <Server className="h-3.5 w-3.5 text-teal-300" /> : <FlaskConical className="h-3.5 w-3.5 text-amber-300" />}
          {t(store.sync === "shared" ? "Umumiy baza" : store.serverMode ? "Server rejimi" : "Demo rejim")}
        </div>
        <p className="mt-1 leading-relaxed">{t(store.sync === "shared" ? "Ma'lumotlar Supabase bazasida saqlanadi va barcha qurilmalarda ko‘rinadi." : store.serverMode ? "Autentifikatsiya server tomonida tekshirildi. Ma'lumotlar brauzerda saqlanadi." : "Ma'lumotlar faqat shu brauzerda saqlanadi.")}</p>
      </div>
    </nav>
  );

  return (
    <div className="min-h-screen">
      <DemoBanner />
      <div className="flex">
        <aside className="no-print sticky top-0 hidden h-screen w-64 shrink-0 bg-navy lg:block">{sidebar}</aside>
        {mobileOpen && (
          <div className="fixed inset-0 z-40 lg:hidden" onClick={() => setMobileOpen(false)}>
            <div className="absolute inset-0 bg-navy-950/60" />
            <aside className="absolute inset-y-0 left-0 w-72 animate-fade-in bg-navy" onClick={(e) => e.stopPropagation()}>
              <button onClick={() => setMobileOpen(false)} className="absolute right-3 top-5 text-white" aria-label="Yopish"><X className="h-5 w-5" /></button>
              {sidebar}
            </aside>
          </div>
        )}
        <div className="min-w-0 flex-1">
          <header className="no-print sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-border bg-background/85 px-4 backdrop-blur md:px-6">
            <button onClick={() => setMobileOpen(true)} className="rounded-lg p-2 hover:bg-muted lg:hidden" aria-label="Menyu"><Menu className="h-5 w-5" /></button>
            <div className="lg:hidden"><Logo compact /></div>
            <div className="ml-auto flex items-center gap-1">
              <SyncBadge />
              <LangSwitcher />
              <ThemeToggle />
              <div className="mx-2 hidden h-6 w-px bg-border sm:block" />
              {store.superadmin && (
                <select aria-label={t("Rol sifatida ko‘rish")} title={t("Rol sifatida ko‘rish")} value={store.viewAs} onChange={(e) => store.setViewAs(e.target.value as typeof store.viewAs)}
                  className="h-8 rounded-lg border border-border bg-background px-2 text-xs">
                  {(["admin", "committee", "auditor", "candidate"] as const).map((r) => <option key={r} value={r}>{t(ROLE_LABEL[r])}</option>)}
                </select>
              )}
              <Link href="/profil" aria-label={t("Sozlamalar")} title={t("Sozlamalar")}
                className={cn("flex h-9 items-center gap-1.5 rounded-lg px-2 text-sm hover:bg-muted", path === "/profil" && "bg-muted")}>
                <Settings className="h-4 w-4" /><span className="hidden md:inline">{t("Sozlamalar")}</span>
              </Link>
              <Link href="/profil" className="hidden rounded-lg px-1 text-left hover:bg-muted sm:block" title={t("Mening profilim")}>
                <div className="text-sm font-medium leading-tight">{store.user.fullName}</div>
                <div className="text-[11px] text-muted-foreground">{store.superadmin ? t("Superadministrator") : t(ROLE_LABEL[store.user.role])}</div>
              </Link>
              <Button variant="ghost" size="icon" onClick={() => setConfirmLogout(true)} aria-label={t("Chiqish")} title={t("Chiqish")}><LogOut className="h-4 w-4" /></Button>
            </div>
          </header>
          {confirmLogout && (
            <div className="fixed inset-0 z-50 grid place-items-center bg-navy-950/60 p-4" role="dialog" aria-modal="true" aria-labelledby="logout-q" onClick={() => setConfirmLogout(false)}>
              <Card className="w-full max-w-sm space-y-4 p-5" onClick={(e) => e.stopPropagation()}>
                <p id="logout-q" className="text-base font-semibold">{t("Rostdan ham chiqmoqchimisiz?")}</p>
                <div className="flex justify-end gap-2">
                  <Button variant="outline" autoFocus onClick={() => setConfirmLogout(false)}>{t("Yo‘q")}</Button>
                  <Button variant="danger" onClick={() => { setConfirmLogout(false); store.logout(); navigate("/kirish"); }}><LogOut className="h-4 w-4" />{t("Ha, chiqish")}</Button>
                </div>
              </Card>
            </div>
          )}
          <main className="mx-auto w-full max-w-[1400px] px-4 py-6 md:px-6 lg:py-8">
            {allowed ? children : <Forbidden />}
          </main>
        </div>
      </div>
    </div>
  );
}

function Forbidden() {
  const { t } = useI18n();
  return (
    <Card className="mx-auto mt-10 max-w-md p-8 text-center">
      <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-full bg-red-50 text-red-600 dark:bg-red-500/10"><Lock className="h-5 w-5" /></div>
      <h2 className="text-lg font-semibold">{t("Ruxsat yo‘q")}</h2>
      <p className="mt-1 text-sm text-muted-foreground">{t("Sizning rolingiz ushbu bo‘limga kirish huquqiga ega emas. Urinish kirish jurnaliga yozildi.")}</p>
    </Card>
  );
}

export function PageHeader({ title, subtitle, icon: Icon, actions }: { title: string; subtitle?: string; icon?: typeof Gauge; actions?: ReactNode }) {
  const { t } = useI18n();
  return (
    <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
      <div className="flex items-start gap-3">
        {Icon && <div className="mt-0.5 hidden h-11 w-11 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand ring-1 ring-brand/15 dark:bg-brand/15 sm:grid"><Icon className="h-5 w-5" /></div>}
        <div>
          <h1 className="text-2xl font-semibold tracking-tight md:text-[28px]">{t(title)}</h1>
          {subtitle && <p className="mt-1 max-w-3xl text-sm text-muted-foreground">{t(subtitle)}</p>}
        </div>
      </div>
      {actions && <div className="no-print flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export { FileText };

/** Shows whether data is saved in the shared database (visible on every device) or only in this browser. */
function SyncBadge() {
  const { sync, syncError } = useStore();
  const { lang } = useI18n();
  const ru = lang === "ru";
  if (sync === "connecting") return null;
  const shared = sync === "shared" && !syncError;
  const label = sync === "local" ? (ru ? "Только этот браузер" : "Faqat shu brauzer") : syncError ? (ru ? "База: ошибка" : "Baza: xato") : (ru ? "Общая база" : "Umumiy baza");
  const title = syncError ?? (sync === "local"
    ? (ru ? "Данные сохраняются только в этом браузере. Чтобы видеть их на других устройствах, подключите Supabase." : "Ma'lumotlar faqat shu brauzerda saqlanadi. Boshqa qurilmalarda ko‘rish uchun Supabase ulang.")
    : (ru ? "Данные сохраняются в общей базе Supabase и видны на всех устройствах." : "Ma'lumotlar Supabase umumiy bazasida saqlanadi va barcha qurilmalarda ko‘rinadi."));
  return (
    <span title={title} className={cn("mr-1 hidden items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium sm:flex", shared ? "bg-teal-50 text-teal-800 dark:bg-teal-500/10 dark:text-teal-200" : syncError ? "bg-red-50 text-red-800 dark:bg-red-500/10 dark:text-red-200" : "bg-muted text-muted-foreground")}>
      <span className={cn("h-1.5 w-1.5 rounded-full", shared ? "bg-teal-500" : syncError ? "bg-red-500" : "bg-muted-foreground")} />{label}
    </span>
  );
}
