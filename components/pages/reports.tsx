"use client";
import { BarChart3, Download, FileJson, FileSpreadsheet, Printer } from "lucide-react";
import { useMemo } from "react";
import { PageHeader } from "@/components/app-shell";
import { LevelStackedBar, SimpleBar } from "@/components/charts";
import { Disclaimer, LEVEL_COLOR, RiskBadge } from "@/components/risk";
import { Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Table, Td, Th } from "@/components/ui/primitives";
import { computeAnalytics, alertReviewStatus } from "@/lib/analytics";
import { DEMO_NOTICE } from "@/lib/data";
import { useI18n } from "@/lib/i18n";
import { levelLabel, RISK_LEVELS, RULE_META, type RuleId } from "@/lib/risk";
import { rankCandidates } from "@/lib/scoring";
import { useStore } from "@/lib/store";
import { downloadFile, fmtDate, toCSV } from "@/lib/utils";

export default function ReportsPage() {
  const s = useStore();
  const { t } = useI18n();
  const an = useMemo(() => computeAnalytics(s.data, s.alerts, s.results), [s.data, s.alerts, s.results]);
  const byRule = (Object.keys(RULE_META) as RuleId[]).map((r) => ({ rule: `${r}`, label: RULE_META[r].short, n: s.alerts.filter((a) => a.rule === r).length }));
  const levels = RISK_LEVELS.map((l) => ({ ...l, n: Object.values(s.results).filter((r) => r.level === l.id).length }));
  const orgRows = s.data.organizations.map((o) => {
    const comps = s.data.competitions.filter((c) => c.orgId === o.id);
    const scores = comps.map((c) => s.results[c.id].score);
    return { org: o.name, type: o.type, comps: comps.length, alerts: s.alerts.filter((a) => comps.some((c) => c.id === a.competitionId)).length, avg: scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 0, max: Math.max(0, ...scores) };
  });

  const exports = [
    { label: "Xavf signallari (CSV)", icon: FileSpreadsheet, run: () => downloadFile("xavf-signallari.csv", toCSV(s.alerts.map((a) => ({ signal: a.key, tanlov: s.data.competitions.find((c) => c.id === a.competitionId)?.code, qoida: a.rule, toifa: a.category, ball: a.score, daraja: levelLabel(a.level), sana: a.createdAt.slice(0, 10), holat: alertReviewStatus(a, s.data), indikatorlar: a.indicators.map((i) => i.code).join(" ") }))), "text/csv") },
    { label: "Tekshiruv ishlari (CSV)", icon: FileSpreadsheet, run: () => downloadFile("tekshiruv-ishlari.csv", toCSV(s.data.cases.map((c) => ({ id: c.id, tanlov: s.data.competitions.find((x) => x.id === c.competitionId)?.code, toifa: c.category, auditor: c.assignedAuditor, holat: c.status, ochilgan: c.createdAt.slice(0, 10), natija: c.outcome ?? "" }))), "text/csv") },
    { label: "Tanlov reytinglari (CSV, psevdonim)", icon: FileSpreadsheet, run: () => downloadFile("reytinglar.csv", toCSV(s.data.competitions.flatMap((comp) => rankCandidates(s.data.candidates.filter((c) => c.competitionId === comp.id), comp).map((r) => ({ tanlov: comp.code, orin: r.rank, nomzod_id: r.candidate.id, test: r.breakdown.test ?? "", amaliy: r.breakdown.practical ?? "", suhbat: r.breakdown.interview ?? "", yakuniy: r.breakdown.total ?? "" })))), "text/csv") },
    { label: "To‘liq tahlil (JSON)", icon: FileJson, run: () => downloadFile("halol-kadrlar-tahlil.json", JSON.stringify({ notice: DEMO_NOTICE, generatedAt: new Date().toISOString(), kpi: an.kpi, results: Object.values(s.results), cases: s.data.cases }, null, 2), "application/json") },
  ];

  return (
    <div className="space-y-6">
      <PageHeader title="Hisobotlar" subtitle="Tahliliy xulosalar va eksport qilinadigan hisobotlar. Barcha raqamlar fiktiv demo ma'lumotlarga asoslangan." icon={BarChart3}
        actions={<Button onClick={() => window.print()}><Printer className="h-4 w-4" />{t("Chop etish")}</Button>} />
      <div className="no-print grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {exports.map((e) => <button key={e.label} onClick={e.run} className="flex items-center gap-3 rounded-2xl border border-border bg-card p-4 text-left transition hover:border-brand/40 hover:shadow-md"><span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-50 text-brand dark:bg-brand/15"><e.icon className="h-5 w-5" /></span><span className="flex-1 text-sm font-medium">{t(e.label)}</span><Download className="h-4 w-4 text-muted-foreground" /></button>)}
      </div>
      <Card className="print-area">
        <CardHeader><p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-brand">HALOL KADRLAR · {t("Davriy monitoring hisoboti")}</p><CardTitle className="text-lg">{t("Ishga qabul jarayonlarida korrupsiya xavflari: umumiy ko‘rinish")}</CardTitle><CardDescription>{t(DEMO_NOTICE)} · {fmtDate(new Date().toISOString())}</CardDescription></CardHeader>
        <CardContent className="space-y-6">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {levels.map((l) => <div key={l.id} className="rounded-xl border border-border p-3"><div className="h-1.5 rounded-full" style={{ background: LEVEL_COLOR[l.id] }} /><div className="mt-2 text-2xl font-semibold tabular-nums">{l.n}</div><div className="text-xs text-muted-foreground">{t(l.label)} · {t("tanlov")}</div></div>)}
          </div>
          <div className="grid gap-6 lg:grid-cols-2">
            <div><h3 className="mb-2 text-sm font-semibold">{t("Qoidalar bo‘yicha signallar")}</h3><SimpleBar data={byRule} xKey="label" yKey="n" name="Signallar" height={220} /></div>
            <div><h3 className="mb-2 text-sm font-semibold">{t("Xavf tendensiyasi (oylar bo‘yicha)")}</h3><LevelStackedBar data={an.trend} xKey="month" height={220} /></div>
          </div>
          <div>
            <h3 className="mb-2 text-sm font-semibold">{t("Tashkilotlar kesimida")}</h3>
            <Table>
              <thead><tr><Th>{t("Tashkilot")}</Th><Th>{t("Soha")}</Th><Th className="text-right">{t("Tanlovlar")}</Th><Th className="text-right">{t("Signallar")}</Th><Th className="text-right">{t("O‘rtacha xavf")}</Th><Th>{t("Eng yuqori")}</Th></tr></thead>
              <tbody>{orgRows.map((r) => <tr key={r.org}><Td className="font-medium">{r.org}</Td><Td className="text-xs">{t(r.type)}</Td><Td className="text-right tabular-nums">{r.comps}</Td><Td className="text-right tabular-nums">{r.alerts}</Td><Td className="text-right tabular-nums">{r.avg}</Td><Td><RiskBadge score={r.max} /></Td></tr>)}</tbody>
            </Table>
          </div>
          <div className="grid gap-4 md:grid-cols-3 text-sm">
            <div className="rounded-xl border border-border p-4"><p className="font-semibold">{t("Asosiy xulosa")}</p><p className="mt-1 text-muted-foreground">{t("Signallarning eng katta qismi suhbat bosqichida yuzaga kelmoqda. Tuzilmaviy suhbat mezonlari va baholovchilar izohini majburiy qilish tavsiya etiladi.")}</p></div>
            <div className="rounded-xl border border-border p-4"><p className="font-semibold">{t("Jarayon samaradorligi")}</p><p className="mt-1 text-muted-foreground">{an.kpi.alerts} {t("ta signaldan")} {s.data.cases.length} {t("tasi bo‘yicha tekshiruv ochilgan")}, {an.kpi.closed} {t("tasi yakunlangan")}.</p></div>
            <div className="rounded-xl border border-border p-4"><p className="font-semibold">{t("Tavsiya")}</p><p className="mt-1 text-muted-foreground">{t("Yakunlangan ballarni o‘zgartirish uchun ikkinchi shaxs tasdig‘ini joriy etish va manfaatlar to‘qnashuvi deklaratsiyasini har bir tanlov oldidan majburiy qilish.")}</p></div>
          </div>
          <Disclaimer />
        </CardContent>
      </Card>
    </div>
  );
}
