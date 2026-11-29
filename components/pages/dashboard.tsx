"use client";
import { AlertOctagon, ArrowUpRight, Briefcase, CheckCircle2, FileSearch, Gauge, ShieldAlert, Siren, UserCheck } from "lucide-react";
import { useMemo, useState } from "react";
import { PageHeader } from "@/components/app-shell";
import { Donut, LevelStackedBar, ScoreScatter, SimpleBar } from "@/components/charts";
import { LEVEL_COLOR, RiskBadge, StatusBadge } from "@/components/risk";
import { plainReason, ruleName, useL } from "@/components/why-risk";
import { levelOf } from "@/lib/risk";
import { Badge, Card, CardContent, CardDescription, CardHeader, CardTitle, Select, Table, Td, Th } from "@/components/ui/primitives";
import { alertReviewStatus, computeAnalytics } from "@/lib/analytics";
import { useI18n } from "@/lib/i18n";
import { Link } from "@/lib/nav";
import type { RiskLevel } from "@/lib/risk";
import { useStore } from "@/lib/store";
import { cn, fmtDate } from "@/lib/utils";

export default function DashboardPage() {
  const s = useStore();
  const { t } = useI18n();
  const [org, setOrg] = useState("all");
  const [level, setLevel] = useState<"all" | RiskLevel>("all");
  const [includeSim, setIncludeSim] = useState(true);

  const filtered = useMemo(() => {
    const comps = s.data.competitions.filter((c) => (org === "all" || c.orgId === org) && (includeSim || !c.simulated));
    const ids = new Set(comps.map((c) => c.id));
    const alerts = s.alerts.filter((a) => ids.has(a.competitionId) && (level === "all" || a.level === level));
    const data = { ...s.data, competitions: comps, cases: s.data.cases.filter((c) => ids.has(c.competitionId)) };
    return { data, alerts, an: computeAnalytics(data, alerts, s.results) };
  }, [s.data, s.alerts, s.results, org, level, includeSim]);
  const { an, alerts } = filtered;
  const simAlerts = s.alerts.filter((a) => s.data.competitions.find((c) => c.id === a.competitionId)?.simulated);

  const kpis = [
    { label: "Jami tanlovlar", value: an.kpi.competitions, icon: Briefcase, tone: "brand" },
    { label: "Tekshirilgan nomzodlar", value: an.kpi.screened, icon: UserCheck, tone: "brand" },
    { label: "Xavf aniqlangan tanlovlar", value: an.kpi.riskyCompetitions, icon: ShieldAlert, tone: "amber" },
    { label: "Yuqori xavfli holatlar", value: an.kpi.highRisk, icon: AlertOctagon, tone: "red" },
    { label: "Ko‘rib chiqilayotgan holatlar", value: an.kpi.inReview, icon: FileSearch, tone: "orange" },
    { label: "Yakunlangan tekshiruvlar", value: an.kpi.closed, icon: CheckCircle2, tone: "teal" },
  ];
  const tone: Record<string, string> = {
    brand: "bg-brand-50 text-brand dark:bg-brand/15", amber: "bg-amber-50 text-amber-600 dark:bg-amber-500/15", red: "bg-red-50 text-red-600 dark:bg-red-500/15",
    orange: "bg-orange-50 text-orange-600 dark:bg-orange-500/15", teal: "bg-teal-50 text-teal-600 dark:bg-teal-500/15",
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Korrupsiya xavflarini monitoring qilish markazi" subtitle="Davlat tashkilotlariga ishga qabul jarayonlaridagi xavf signallari, baholash naqshlari va tekshiruvlar holati." icon={Gauge}
        actions={<>
          <Select value={org} onChange={(e) => setOrg(e.target.value)} aria-label={t("Tashkilot")}><option value="all">{t("Barcha tashkilotlar")}</option>{s.data.organizations.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</Select>
          <Select value={level} onChange={(e) => setLevel(e.target.value as RiskLevel | "all")} aria-label={t("Xavf darajasi")}><option value="all">{t("Barcha darajalar")}</option><option value="kritik">{t("Kritik xavf")}</option><option value="yuqori">{t("Yuqori xavf")}</option><option value="orta">{t("O‘rta xavf")}</option><option value="past">{t("Past xavf")}</option></Select>
          {s.data.competitions.some((c) => c.simulated) && <label className="flex items-center gap-1.5 text-xs text-muted-foreground"><input type="checkbox" checked={includeSim} onChange={(e) => setIncludeSim(e.target.checked)} />{t("Simulyatsiyalar")}</label>}
        </>}
      />

      {simAlerts.length > 0 && includeSim && (
        <Link href={`/xavf-tahlili?id=${simAlerts[0].competitionId}`} className="flex animate-fade-in items-center gap-3 rounded-2xl border border-red-500/30 bg-gradient-to-r from-red-50 to-card p-4 transition hover:shadow-md dark:from-red-500/10">
          <span className="grid h-10 w-10 shrink-0 animate-pulse-ring place-items-center rounded-full bg-red-600 text-white"><Siren className="h-5 w-5" /></span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold">{t("Simulyatorda yangi xavf signali aniqlandi")}: {simAlerts[0].competitionId}</p>
            <p className="truncate text-xs text-muted-foreground">{simAlerts.length} {t("ta signal")} · {simAlerts.map((a) => t(a.category)).join(", ")}</p>
          </div>
          <RiskBadge score={s.results[simAlerts[0].competitionId].score} />
          <ArrowUpRight className="h-4 w-4 text-muted-foreground" />
        </Link>
      )}

      <TopRisks compIds={filtered.data.competitions.map((c) => c.id)} />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {kpis.map((k, i) => (
          <Card key={k.label} className="animate-fade-in p-4" style={{ animationDelay: `${i * 50}ms` }}>
            <div className={cn("mb-3 grid h-9 w-9 place-items-center rounded-lg", tone[k.tone])}><k.icon className="h-[18px] w-[18px]" /></div>
            <div className="text-[28px] font-semibold leading-none tabular-nums tracking-tight">{k.value}</div>
            <div className="mt-1.5 text-xs leading-snug text-muted-foreground">{t(k.label)}</div>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader><CardTitle>{t("Xavf tendensiyasi (oylar bo‘yicha)")}</CardTitle><CardDescription>{t("Aniqlangan signallar soni, xavf darajasi bo‘yicha · 2026")}</CardDescription></CardHeader>
          <CardContent><LevelStackedBar data={an.trend} xKey="month" /></CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>{t("Xavf signallari holati")}</CardTitle><CardDescription>{t("Signallar bo‘yicha ko‘rib chiqish jarayoni")}</CardDescription></CardHeader>
          <CardContent><Donut height={300} data={an.review} center={<div className="text-center"><div className="text-2xl font-semibold tabular-nums">{an.kpi.alerts}</div><div className="text-[10px] text-muted-foreground">{t("signal")}</div></div>} /></CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>{t("Tashkilotlar bo‘yicha xavf taqsimoti")}</CardTitle><CardDescription>{t("Fiktiv tashkilotlar · signallar soni")}</CardDescription></CardHeader>
          <CardContent><LevelStackedBar data={an.byOrg} xKey="org" horizontal height={320} /></CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>{t("Tanlov bosqichlari bo‘yicha xavf")}</CardTitle><CardDescription>{t("Indikator qaysi bosqichda yuzaga kelgani")}</CardDescription></CardHeader>
          <CardContent><LevelStackedBar data={an.byStage} xKey="stage" height={300} /></CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>{t("Test va suhbat natijalarini solishtirish")}</CardTitle><CardDescription>{t("Har bir nuqta — nomzod. Diagonaldan uzoq nuqtalar mustaqil baholar va suhbat o‘rtasidagi tafovutni bildiradi.")}</CardDescription></CardHeader>
          <CardContent><ScoreScatter normal={an.scatter.normal} flagged={an.scatter.flagged} /></CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>{t("Komissiya baholaridagi nomuvofiqlik")}</CardTitle><CardDescription>{t("Baholovchining boshqa a'zolar o‘rtachasidan o‘rtacha og‘ishi (ball)")}</CardDescription></CardHeader>
          <CardContent><SimpleBar data={an.evalDev} xKey="name" yKey="mad" name="O‘rtacha og‘ish" unit=" ball" refLine={{ y: 8, label: "e'tibor chegarasi" }} colorFn={(d) => ((d.mad as number) >= 8 ? "#ec835a" : "#2a78d6")} height={280} /></CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0"><div><CardTitle>{t("Eng yuqori xavfli signallar")}</CardTitle><CardDescription>{t("Inson tomonidan ko‘rib chiqish uchun navbat")}</CardDescription></div><Link href="/xavf-tahlili" className="text-sm font-medium text-brand hover:underline">{t("Barchasi")} →</Link></CardHeader>
        <CardContent>
          <Table>
            <thead><tr><Th>{t("Tanlov")}</Th><Th>{t("Tashkilot")}</Th><Th>{t("Toifa")}</Th><Th>{t("Sana")}</Th><Th>{t("Xavf bahosi")}</Th><Th>{t("Holat")}</Th></tr></thead>
            <tbody>
              {alerts.slice(0, 8).map((a) => {
                const comp = s.data.competitions.find((c) => c.id === a.competitionId)!;
                const st = alertReviewStatus(a, s.data);
                return (
                  <tr key={a.key} className="hover:bg-muted/40">
                    <Td><Link href={`/xavf-tahlili?id=${comp.id}`} className="font-medium hover:text-brand">{comp.code}</Link><div className="max-w-[240px] truncate text-xs text-muted-foreground">{comp.title}</div></Td>
                    <Td className="max-w-[220px] truncate text-xs">{s.data.organizations.find((o) => o.id === comp.orgId)?.name}</Td>
                    <Td><Badge variant="neutral">{a.rule} · {t(a.category)}</Badge>{comp.simulated && <Badge variant="red" className="ml-1">SIM</Badge>}</Td>
                    <Td className="text-xs tabular-nums">{fmtDate(a.createdAt)}</Td>
                    <Td><RiskBadge score={a.score} /></Td>
                    <Td>{st === "Ko‘rib chiqilmagan" ? <Badge variant="neutral">{t(st)}</Badge> : <StatusBadge status={st} />}</Td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

/** "Why is it risky?" — the top competitions with their risk % and the plain-language reasons, one click to details. */
function TopRisks({ compIds }: { compIds: string[] }) {
  const s = useStore();
  const { lang, t } = useI18n();
  const L = useL();
  const top = compIds.map((id) => s.results[id]).filter((r) => r && r.score > 0).sort((a, b) => b.score - a.score).slice(0, 5);
  if (!top.length) return null;
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><ShieldAlert className="h-4 w-4 text-red-600" />{L("Eng xavfli tanlovlar va nima uchun", "Самые рискованные конкурсы и почему")}</CardTitle>
        <CardDescription>{L("Foiz qaysi qoidalardan va qancha balldan yig‘ilganini ko‘rish uchun qatorni bosing.", "Нажмите на строку, чтобы увидеть, из каких правил и баллов сложился процент.")}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-2">
        {top.map((r) => {
          const comp = s.data.competitions.find((c) => c.id === r.competitionId)!;
          const ctx = { comp, candidates: s.data.candidates.filter((c) => c.competitionId === comp.id), audit: s.data.audit, evaluators: s.data.evaluators };
          const fired = r.indicators.filter((i) => !i.informational && i.points > 0);
          const color = LEVEL_COLOR[levelOf(r.score)];
          return (
            <Link key={comp.id} href={`/xavf-tahlili?id=${comp.id}`} className="flex gap-4 rounded-xl border border-border p-3 transition hover:border-brand/40 hover:shadow-md">
              <div className="w-20 shrink-0 text-center">
                <div className="text-3xl font-bold tabular-nums" style={{ color }}>{r.score}%</div>
                <div className="font-mono text-[11px] text-muted-foreground">{comp.code}</div>
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{comp.title}</p>
                <ul className="mt-1 space-y-0.5">
                  {fired.slice(0, 2).map((i, k) => (
                    <li key={k} className="text-xs"><b className="tabular-nums" style={{ color: LEVEL_COLOR[levelOf(i.points)] }}>+{Math.round(i.points)}</b> <span className="font-medium">{ruleName(lang, i.rule, t)}:</span> <span className="text-muted-foreground">{plainReason(i, ctx, lang)}</span></li>
                  ))}
                  {fired.length > 2 && <li className="text-xs text-brand">{L(`yana ${fired.length - 2} ta sabab →`, `ещё ${fired.length - 2} причин(ы) →`)}</li>}
                </ul>
              </div>
            </Link>
          );
        })}
      </CardContent>
    </Card>
  );
}
