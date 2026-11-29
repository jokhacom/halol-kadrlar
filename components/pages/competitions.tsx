"use client";
import { ArrowLeft, Briefcase, Lock, Plus, Search, Users } from "lucide-react";
import { useMemo, useState } from "react";
import { PageHeader } from "@/components/app-shell";
import { RiskBadge } from "@/components/risk";
import { Badge, Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Input, Select, Table, Td, Th } from "@/components/ui/primitives";
import { useI18n } from "@/lib/i18n";
import { Link, useNavigate, useQuery } from "@/lib/nav";
import { useStore } from "@/lib/store";
import type { Stage } from "@/lib/types";
import { fmtDate } from "@/lib/utils";
import { CommitteeMatrix } from "./risk-analysis";
import { RankingTable, ReportDialog } from "./simulator";
import { NewCompetitionDialog } from "./new-competition";

const STAGES: Stage[] = ["Ariza qabul qilish", "Test", "Amaliy topshiriq", "Suhbat", "Yakunlangan"];

export default function CompetitionsPage() {
  const q = useQuery();
  const id = q.get("id");
  return id ? <CompetitionDetail id={id} /> : <CompetitionList />;
}

function useVisibleCompetitions() {
  const s = useStore();
  return s.allows("competitions:view_all") ? s.data.competitions : s.data.competitions.filter((c) => s.user?.evaluatorId && c.committee.includes(s.user.evaluatorId));
}

function CompetitionList() {
  const s = useStore();
  const { t } = useI18n();
  const navigate = useNavigate();
  const comps = useVisibleCompetitions();
  const [search, setSearch] = useState("");
  const [stage, setStage] = useState("all");
  const [org, setOrg] = useState("all");
  const [creating, setCreating] = useState(false);
  const rows = useMemo(() => comps.filter((c) => (stage === "all" || c.stage === stage) && (org === "all" || c.orgId === org) && `${c.code} ${c.title}`.toLowerCase().includes(search.toLowerCase())).sort((a, b) => Number(!!b.live) - Number(!!a.live)), [comps, search, stage, org]);
  return (
    <div className="space-y-5">
      <PageHeader title="Tanlovlar" subtitle={s.allows("competitions:view_all") ? "Davlat tashkilotlaridagi ishga qabul tanlovlari (fiktiv)." : "Sizga biriktirilgan tanlovlar."} icon={Briefcase}
        actions={s.allows("settings:manage") ? <Button onClick={() => setCreating(true)}><Plus className="h-4 w-4" />{t("Yangi tanlov e'lon qilish")}</Button> : undefined} />
      {creating && <NewCompetitionDialog open={creating} onClose={() => setCreating(false)} onCreated={(id) => { setCreating(false); navigate(`/tanlovlar?id=${id}`); }} />}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        {STAGES.map((st) => <Card key={st} className="p-3"><div className="text-xs text-muted-foreground">{t(st)}</div><div className="text-xl font-semibold tabular-nums">{comps.filter((c) => c.stage === st).length}</div></Card>)}
      </div>
      <Card>
        <div className="grid gap-2 border-b border-border p-3 md:grid-cols-[1fr_200px_260px]">
          <div className="relative"><Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" /><Input className="pl-9" placeholder={t("Qidirish")} value={search} onChange={(e) => setSearch(e.target.value)} /></div>
          <Select value={stage} onChange={(e) => setStage(e.target.value)}><option value="all">{t("Barcha bosqichlar")}</option>{STAGES.map((st) => <option key={st} value={st}>{t(st)}</option>)}</Select>
          <Select value={org} onChange={(e) => setOrg(e.target.value)}><option value="all">{t("Barcha tashkilotlar")}</option>{s.data.organizations.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</Select>
        </div>
        <Table>
          <thead><tr><Th>{t("Kod")}</Th><Th>{t("Lavozim")}</Th><Th>{t("Tashkilot")}</Th><Th>{t("Bosqich")}</Th><Th className="text-right">{t("Nomzodlar")}</Th><Th>{t("Arizalar boshlangan")}</Th><Th>{t("Xavf bahosi")}</Th></tr></thead>
          <tbody>
            {rows.map((c) => (
              <tr key={c.id} onClick={() => navigate(`/tanlovlar?id=${c.id}`)} className="cursor-pointer hover:bg-muted/40">
                <Td className="font-mono text-xs font-semibold text-brand">{c.code}</Td>
                <Td className="font-medium">{c.position}{c.simulated && <Badge variant="red" className="ml-1">SIM</Badge>}{c.live && <Badge variant="teal" className="ml-1">{t("Yangi")}</Badge>}</Td>
                <Td className="max-w-[260px] truncate text-xs text-muted-foreground">{s.data.organizations.find((o) => o.id === c.orgId)?.name}</Td>
                <Td><Badge variant={c.stage === "Yakunlangan" ? "navy" : "default"}>{c.finalized && <Lock className="h-3 w-3" />}{t(c.stage)}</Badge></Td>
                <Td className="text-right tabular-nums">{s.data.candidates.filter((x) => x.competitionId === c.id).length}</Td>
                <Td className="text-xs tabular-nums">{c.applicationsOpenedAt.startsWith("2099") ? "—" : fmtDate(c.applicationsOpenedAt)}</Td>
                <Td>{s.allows("risk:view") ? <RiskBadge score={s.results[c.id].score} /> : <span className="text-xs text-muted-foreground">—</span>}</Td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Card>
    </div>
  );
}

function CompetitionDetail({ id }: { id: string }) {
  const s = useStore();
  const { t } = useI18n();
  const [report, setReport] = useState(false);
  const comps = useVisibleCompetitions();
  const comp = comps.find((c) => c.id === id);
  if (!comp) return <Card className="p-8 text-center text-sm">{t("Tanlov topilmadi yoki sizga biriktirilmagan.")} <Link href="/tanlovlar" className="text-brand">{t("Orqaga")}</Link></Card>;
  const cands = s.data.candidates.filter((c) => c.competitionId === comp.id);
  const org = s.data.organizations.find((o) => o.id === comp.orgId);
  const showNames = s.allows("candidates:pii") || s.role === "committee";
  return (
    <div className="space-y-6">
      <Link href="/tanlovlar" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" />{t("Tanlovlar")}</Link>
      <Card className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="font-mono text-xs text-brand">{comp.code}</p>
            <h1 className="mt-1 text-xl font-semibold tracking-tight">{comp.title}</h1>
            <p className="text-sm text-muted-foreground">{org?.name} · {t(org?.region ?? "")}</p>
          </div>
          <div className="flex items-center gap-2">
            {comp.live && s.allows("settings:manage") && !comp.finalized && (
              <Select aria-label={t("Bosqich")} value={comp.stage} onChange={(e) => s.setCompetitionStage(comp.id, e.target.value as Stage)}>
                {STAGES.filter((st) => st !== "Amaliy topshiriq" && st !== "Yakunlangan").map((st) => <option key={st} value={st}>{t(st)}</option>)}
              </Select>
            )}
            {s.allows("risk:view") && <Link href={`/xavf-tahlili?id=${comp.id}`}><RiskBadge score={s.results[comp.id].score} /></Link>}
            {s.allows("reports:view") && <Button size="sm" variant="outline" onClick={() => setReport(true)}>{t("Hisobot")}</Button>}
          </div>
        </div>
        <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-5">
          {[["Bosqich", t(comp.stage)], ["Bo‘sh o‘rinlar", comp.vacancies], ["Yaratgan", comp.createdBy], ["Arizalar boshlangan", comp.applicationsOpenedAt.startsWith("2099") ? "—" : fmtDate(comp.applicationsOpenedAt)], ["Yakunlangan", comp.finalizedAt ? fmtDate(comp.finalizedAt) : "—"]].map(([k, v]) => (
            <div key={String(k)}><dt className="text-xs text-muted-foreground">{t(String(k))}</dt><dd className="font-medium">{v}</dd></div>
          ))}
        </dl>
      </Card>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>{t("E'lon qilingan baholash mezonlari")}</CardTitle><CardDescription>{t("Arizalar boshlanishidan oldin qulflangan")}</CardDescription></CardHeader>
          <CardContent className="space-y-3 text-sm">
            {([["Yozma test", comp.weights.test, "#2a78d6"], ["Amaliy topshiriq", comp.weights.practical, "#1baf7a"], ["Suhbat", comp.weights.interview, "#6250d6"]] as const).filter(([, w]) => w > 0).map(([l, w, c]) => (
              <div key={l}><div className="mb-1 flex justify-between"><span>{t(l)}</span><span className="font-semibold tabular-nums">{w}%</span></div><div className="h-2 rounded-full bg-muted"><div className="h-2 rounded-full" style={{ width: `${w}%`, background: c }} /></div></div>
            ))}
            <p className="pt-2 text-xs text-muted-foreground">{t("Suhbat mezonlari")}: {comp.interviewCriteria.map((c) => `${t(c.name)} (${c.weight}%)`).join(", ")}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><Users className="h-4 w-4" />{t("Komissiya")}</CardTitle></CardHeader>
          <CardContent>
            <ul className="space-y-2">
              {comp.committee.map((e, i) => {
                const ev = s.data.evaluators.find((x) => x.id === e)!;
                return <li key={e} className="flex items-center gap-3 text-sm"><span className="grid h-8 w-8 place-items-center rounded-full bg-brand-50 text-xs font-semibold text-brand dark:bg-brand/15">{String.fromCharCode(65 + i)}</span><div><div className="font-medium">{ev.fullName}{i === 0 && <Badge variant="navy" className="ml-2">{t("Rais")}</Badge>}</div><div className="text-xs text-muted-foreground">{t(ev.position)}</div></div></li>;
              })}
            </ul>
          </CardContent>
        </Card>
      </div>
      <Card><CardHeader><CardTitle>{t("Reyting (avtomatik hisoblangan)")}</CardTitle></CardHeader><CardContent><RankingTable comp={comp} cands={cands} showNames={showNames} /></CardContent></Card>
      {s.allows("risk:view") && <Card><CardHeader><CardTitle>{t("Komissiya baholarini solishtirish")}</CardTitle></CardHeader><CardContent><CommitteeMatrix compId={comp.id} /></CardContent></Card>}
      {report && <ReportDialog open={report} onClose={() => setReport(false)} comp={comp} cands={cands} />}
    </div>
  );
}
