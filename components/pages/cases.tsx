"use client";
import { ArrowDownUp, ArrowLeft, FileSearch, History, MessageSquarePlus, Search, Send, UserRound } from "lucide-react";
import { useMemo, useState } from "react";
import { PageHeader } from "@/components/app-shell";
import { RiskBadge, RiskExplanation, StatusBadge } from "@/components/risk";
import { Badge, Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Input, Label, Select, Table, Td, Textarea, Th, useToast } from "@/components/ui/primitives";
import { useI18n } from "@/lib/i18n";
import { Link, useNavigate, useQuery } from "@/lib/nav";
import { combine, levelOf, RULE_META, type RuleId } from "@/lib/risk";
import { useStore } from "@/lib/store";
import { CASE_STATUSES, type CaseStatus, type InvestigationCase } from "@/lib/types";
import { cn, fmtDate, fmtDateTime } from "@/lib/utils";
import { CommitteeMatrix } from "./risk-analysis";

export default function CasesPage() {
  const q = useQuery();
  const id = q.get("id");
  return id ? <CaseDetail id={id} /> : <CaseList />;
}

function useCaseScore() {
  const s = useStore();
  return (c: InvestigationCase) => s.alerts.find((a) => a.key === c.alertKey)?.score ?? 0;
}

function CaseList() {
  const s = useStore();
  const { t } = useI18n();
  const navigate = useNavigate();
  const score = useCaseScore();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<"all" | CaseStatus>("all");
  const [cat, setCat] = useState<"all" | RuleId>("all");
  const [auditor, setAuditor] = useState("all");
  const [sort, setSort] = useState<{ key: "score" | "date" | "id"; dir: 1 | -1 }>({ key: "score", dir: -1 });
  const auditors = [...new Set(s.data.cases.map((c) => c.assignedAuditor))];
  const rows = useMemo(() => s.data.cases
    .filter((c) => {
      const comp = s.data.competitions.find((x) => x.id === c.competitionId);
      const org = s.data.organizations.find((o) => o.id === comp?.orgId);
      const hay = `${c.id} ${comp?.code} ${comp?.title} ${org?.name} ${c.assignedAuditor}`.toLowerCase();
      return (status === "all" || c.status === status) && (cat === "all" || c.category === cat) && (auditor === "all" || c.assignedAuditor === auditor) && hay.includes(search.toLowerCase());
    })
    .sort((a, b) => {
      const v = sort.key === "score" ? score(a) - score(b) : sort.key === "date" ? a.createdAt.localeCompare(b.createdAt) : a.id.localeCompare(b.id);
      return v * sort.dir;
    }), [s.data, search, status, cat, auditor, sort, score]); // eslint-disable-line react-hooks/exhaustive-deps
  const SortTh = ({ k, children }: { k: "score" | "date" | "id"; children: React.ReactNode }) => (
    <Th><button className="inline-flex items-center gap-1 uppercase hover:text-foreground" onClick={() => setSort({ key: k, dir: sort.key === k ? (sort.dir === 1 ? -1 : 1) : -1 })}>{children}<ArrowDownUp className={cn("h-3 w-3", sort.key === k && "text-brand")} /></button></Th>
  );
  const counts = CASE_STATUSES.map((st) => ({ st, n: s.data.cases.filter((c) => c.status === st).length }));
  return (
    <div className="space-y-5">
      <PageHeader title="Tekshiruv markazi" subtitle="Xavf signallari bo‘yicha ochilgan tekshiruv ishlari: dalillar, baholash tarixi, auditor izohlari va qarorlar." icon={FileSearch} />
      <div className="flex flex-wrap gap-2">
        <button onClick={() => setStatus("all")} className={cn("rounded-full border px-3 py-1 text-xs font-medium", status === "all" ? "border-brand bg-brand text-white" : "border-border bg-card hover:bg-muted")}>{t("Barchasi")} · {s.data.cases.length}</button>
        {counts.map(({ st, n }) => <button key={st} onClick={() => setStatus(st)} className={cn("rounded-full border px-3 py-1 text-xs font-medium", status === st ? "border-brand bg-brand text-white" : "border-border bg-card hover:bg-muted")}>{t(st)} · {n}</button>)}
      </div>
      <Card>
        <div className="grid gap-2 border-b border-border p-3 md:grid-cols-[1fr_200px_200px]">
          <div className="relative"><Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" /><Input className="pl-9" placeholder={t("ID, tanlov, tashkilot yoki auditor bo‘yicha qidirish")} value={search} onChange={(e) => setSearch(e.target.value)} /></div>
          <Select value={cat} onChange={(e) => setCat(e.target.value as RuleId | "all")}><option value="all">{t("Barcha toifalar")}</option>{(Object.keys(RULE_META) as RuleId[]).map((r) => <option key={r} value={r}>{r} · {t(RULE_META[r].category)}</option>)}</Select>
          <Select value={auditor} onChange={(e) => setAuditor(e.target.value)}><option value="all">{t("Barcha auditorlar")}</option>{auditors.map((a) => <option key={a}>{a}</option>)}</Select>
        </div>
        <Table>
          <thead><tr><SortTh k="id">{t("Ish ID")}</SortTh><Th>{t("Tashkilot")} / {t("Tanlov")}</Th><SortTh k="date">{t("Sana")}</SortTh><Th>{t("Toifa")}</Th><SortTh k="score">{t("Xavf bahosi")}</SortTh><Th>{t("Mas'ul auditor")}</Th><Th>{t("Holat")}</Th></tr></thead>
          <tbody>
            {rows.map((c) => {
              const comp = s.data.competitions.find((x) => x.id === c.competitionId)!;
              return (
                <tr key={c.id} onClick={() => navigate(`/tekshiruv?id=${c.id}`)} className="cursor-pointer hover:bg-muted/40">
                  <Td className="font-mono text-xs font-semibold text-brand">{c.id}</Td>
                  <Td><div className="max-w-[260px] truncate text-xs text-muted-foreground">{s.data.organizations.find((o) => o.id === comp.orgId)?.name}</div><div className="text-sm font-medium">{comp.code}</div></Td>
                  <Td className="text-xs tabular-nums">{fmtDate(c.createdAt)}</Td>
                  <Td><Badge variant="neutral">{c.category} · {t(RULE_META[c.category as RuleId].category)}</Badge></Td>
                  <Td><RiskBadge score={score(c)} /></Td>
                  <Td className="text-sm">{c.assignedAuditor}</Td>
                  <Td><StatusBadge status={c.status} /></Td>
                </tr>
              );
            })}
          </tbody>
        </Table>
        {!rows.length && <p className="p-8 text-center text-sm text-muted-foreground">{t("Mos ish topilmadi")}</p>}
      </Card>
    </div>
  );
}

function CaseDetail({ id }: { id: string }) {
  const s = useStore();
  const { t } = useI18n();
  const toast = useToast();
  const cs = s.data.cases.find((c) => c.id === id);
  const [newStatus, setNewStatus] = useState<CaseStatus>(cs?.status ?? "Tekshirilmoqda");
  const [statusNote, setStatusNote] = useState("");
  const [note, setNote] = useState("");
  const [req, setReq] = useState("");
  if (!cs) return <p className="text-sm">{t("Ish topilmadi")} · <Link href="/tekshiruv" className="text-brand">{t("Orqaga")}</Link></p>;
  const comp = s.data.competitions.find((c) => c.id === cs.competitionId)!;
  const org = s.data.organizations.find((o) => o.id === comp.orgId);
  const full = s.results[comp.id];
  const alert = s.alerts.find((a) => a.key === cs.alertKey);
  const caseIndicators = alert?.indicators ?? [];
  const caseScore = combine(caseIndicators.map((i) => i.points));
  const caseResult = { ...full, indicators: caseIndicators, score: caseScore, level: levelOf(caseScore), formula: caseIndicators.length ? `100 × (1 − ${caseIndicators.map((i) => `(1 − ${i.points}/100)`).join(" × ")}) = ${caseScore}` : full.formula };
  const history = s.data.audit.filter((a) => a.competitionId === comp.id && ["SCORE_MODIFIED", "CRITERIA_MODIFIED", "CRITERIA_CONFIGURED", "EVALUATIONS_FINALIZED", "RANKING_OVERRIDE", "COI_DECLARED", "COMPETITION_CREATED", "CASE_CREATED", "CASE_STATUS_CHANGED", "EXPLANATION_REQUESTED"].includes(a.action));
  const manage = s.allows("cases:manage");
  const res = (r: { ok: boolean; error?: string; message?: string }, ok = "Saqlandi") => { toast.show(t(r.ok ? r.message ?? ok : r.error!), r.ok ? "ok" : "err"); return r.ok; };

  return (
    <div className="space-y-6">
      <Link href="/tekshiruv" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" />{t("Tekshiruv markazi")}</Link>
      <Card className="overflow-hidden">
        <div className="grid-bg border-b border-border bg-gradient-to-br from-brand-50 to-card p-5 dark:from-brand/10">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="font-mono text-xs font-semibold text-brand">{cs.id}</p>
              <h1 className="mt-1 text-xl font-semibold tracking-tight">{t(RULE_META[cs.category as RuleId].title)}</h1>
              <p className="mt-1 text-sm text-muted-foreground">{comp.code} · {comp.title}</p>
            </div>
            <div className="flex items-center gap-2"><RiskBadge score={caseScore} /><StatusBadge status={cs.status} /></div>
          </div>
          <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
            {[["Tashkilot", org?.name], ["Ochilgan sana", fmtDateTime(cs.createdAt)], ["Toifa", `${cs.category} · ${t(RULE_META[cs.category as RuleId].category)}`], ["Mas'ul auditor", cs.assignedAuditor]].map(([k, v]) => (
              <div key={k}><dt className="text-xs text-muted-foreground">{t(k!)}</dt><dd className="font-medium">{v}</dd></div>
            ))}
          </dl>
        </div>
      </Card>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="min-w-0 space-y-6">
          <Card><CardHeader><CardTitle>{t("Ishga tushgan indikatorlar va dalillar")}</CardTitle></CardHeader><CardContent><RiskExplanation result={caseResult} status={<StatusBadge status={cs.status} />} /></CardContent></Card>
          <Card><CardHeader><CardTitle>{t("Baholash ma'lumotlari")}</CardTitle><CardDescription>{t("Nomzodlar psevdonimlashtirilgan")}</CardDescription></CardHeader><CardContent><CommitteeMatrix compId={comp.id} /></CardContent></Card>
          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2"><History className="h-4 w-4" />{t("Tegishli baholash tarixi")}</CardTitle></CardHeader>
            <CardContent>
              <ol className="relative space-y-3 border-l border-border pl-5">
                {history.map((h) => (
                  <li key={h.id} className="relative">
                    <span className={cn("absolute -left-[25px] top-1.5 h-2.5 w-2.5 rounded-full ring-4 ring-card", h.action === "SCORE_MODIFIED" || h.action === "CRITERIA_MODIFIED" || h.action === "RANKING_OVERRIDE" ? "bg-amber-500" : "bg-brand")} />
                    <div className="flex flex-wrap items-baseline gap-2 text-sm"><span className="font-mono text-[11px] text-muted-foreground">{fmtDateTime(h.ts)}</span><span className="font-medium">{h.actorName}</span><Badge variant="neutral" className="text-[10px]">{h.action}</Badge></div>
                    <p className="text-sm text-muted-foreground">{h.candidateId && <span className="font-mono">{h.candidateId} · </span>}{h.field} {h.oldValue != null && <><span className="line-through">{h.oldValue}</span> → </>}<b className="text-foreground">{h.newValue}</b>{h.action === "SCORE_MODIFIED" && <> · {t("sabab")}: {h.reason || <span className="text-red-600">{t("ko‘rsatilmagan")}</span>}{h.afterFinalization && <Badge variant="red" className="ml-1">{t("yakunlangandan keyin")}</Badge>}</>}</p>
                  </li>
                ))}
              </ol>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6 xl:sticky xl:top-20 xl:self-start">
          {manage ? (
            <Card>
              <CardHeader><CardTitle>{t("Tekshiruv holatini yangilash")}</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                <Select className="w-full" value={newStatus} onChange={(e) => setNewStatus(e.target.value as CaseStatus)}>{CASE_STATUSES.map((st) => <option key={st} value={st}>{t(st)}</option>)}</Select>
                <Textarea placeholder={t("Izoh / xulosa (yakuniy holatlar uchun majburiy)")} value={statusNote} onChange={(e) => setStatusNote(e.target.value)} />
                <Button className="w-full" onClick={() => { if (res(s.setCaseStatus(cs.id, newStatus, statusNote))) setStatusNote(""); }} disabled={newStatus === cs.status && !statusNote}>{t("Holatni saqlash")}</Button>
              </CardContent>
            </Card>
          ) : <p className="rounded-xl border border-border bg-muted/50 p-3 text-sm text-muted-foreground">{t("Faqat ko‘rish rejimi. Tekshiruvni auditor boshqaradi.")}</p>}
          {manage && (
            <Card>
              <CardHeader><CardTitle className="flex items-center gap-2"><Send className="h-4 w-4" />{t("Izoh so‘rash")}</CardTitle><CardDescription>{t("Komissiya raisi yoki baholovchidan yozma tushuntirish so‘rang")}</CardDescription></CardHeader>
              <CardContent className="space-y-3">
                <Textarea placeholder={t("masalan: HK-1024 nomzodning suhbat bahosi asoslarini bayonnoma bilan taqdim eting")} value={req} onChange={(e) => setReq(e.target.value)} />
                <Button variant="outline" className="w-full" onClick={() => { if (res(s.addCaseNote(cs.id, req, "explanation_request"), "So‘rov yuborildi")) setReq(""); }}>{t("So‘rov yuborish")}</Button>
              </CardContent>
            </Card>
          )}
          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2"><MessageSquarePlus className="h-4 w-4" />{t("Auditor izohlari")}</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              {cs.outcome && <div className="rounded-xl border border-teal-600/30 bg-teal-50 p-3 text-sm dark:bg-teal-500/10"><p className="text-xs font-semibold uppercase text-teal-700 dark:text-teal-300">{t("Tekshiruv natijasi")}</p>{cs.outcome}</div>}
              <ul className="space-y-2">
                {[...cs.notes].reverse().map((n) => (
                  <li key={n.id} className={cn("rounded-lg border p-2.5 text-sm", n.kind === "explanation_request" ? "border-orange-500/30 bg-orange-50/50 dark:bg-orange-500/5" : n.kind === "status" ? "border-brand/20 bg-brand-50/40 dark:bg-brand/5" : "border-border")}>
                    <div className="mb-0.5 flex items-center gap-1.5 text-[11px] text-muted-foreground"><UserRound className="h-3 w-3" />{n.author} · {fmtDateTime(n.ts)}{n.kind === "explanation_request" && <Badge variant="orange" className="ml-auto text-[10px]">{t("Izoh so‘ralgan")}</Badge>}</div>
                    {n.text}
                  </li>
                ))}
                {!cs.notes.length && <li className="text-sm text-muted-foreground">{t("Hali izoh yo‘q")}</li>}
              </ul>
              {manage && (
                <div className="space-y-2">
                  <Label>{t("Yangi izoh")}</Label>
                  <Textarea value={note} onChange={(e) => setNote(e.target.value)} />
                  <Button size="sm" onClick={() => { if (res(s.addCaseNote(cs.id, note))) setNote(""); }}>{t("Qo‘shish")}</Button>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
      {toast.node}
    </div>
  );
}

export { Input };
