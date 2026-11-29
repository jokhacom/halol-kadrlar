"use client";
import {
  ArrowLeft, ArrowRight, CheckCircle2, ClipboardList, Download, FileText, Gauge, Lock, Plus, Printer, RotateCcw, Scale,
  Shuffle, Siren, Sparkles, Trash2, UserPlus, Users, Wand2,
} from "lucide-react";
import { useMemo, useState } from "react";
import { PageHeader } from "@/components/app-shell";
import { Disclaimer, RiskBadge, RiskExplanation, RiskGauge } from "@/components/risk";
import { Badge, Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Dialog, Input, Label, Select, Table, Td, Textarea, Th, useToast } from "@/components/ui/primitives";
import { fictionalName } from "@/lib/data";
import { useI18n } from "@/lib/i18n";
import { Link } from "@/lib/nav";
import { levelLabel } from "@/lib/risk";
import { mulberry32, clamp } from "@/lib/rng";
import { rankCandidates, round1 } from "@/lib/scoring";
import { useStore } from "@/lib/store";
import type { Candidate, Competition, InterviewCriterion, Weights } from "@/lib/types";
import { cn, downloadFile, fmtDateTime } from "@/lib/utils";

const STEPS = ["Tanlov", "Mezonlar", "Nomzodlar", "Baholash", "Yakunlash", "Natija va hisobot"];
const FAR = "2099-01-01T00:00:00.000Z";
const rng = () => mulberry32(Math.floor(Math.random() * 1e9));

export default function SimulatorPage() {
  const s = useStore();
  const { t } = useI18n();
  const toast = useToast();
  const sims = s.data.competitions.filter((c) => c.simulated);
  const [activeId, setActiveId] = useState<string | null>(sims.at(-1)?.id ?? null);
  const comp = s.data.competitions.find((c) => c.id === activeId && c.simulated) ?? null;
  const cands = useMemo(() => s.data.candidates.filter((c) => c.competitionId === comp?.id), [s.data.candidates, comp?.id]);
  const [step, setStep] = useState(comp ? (comp.finalized ? 5 : 3) : 0);
  const [scenarioLog, setScenarioLog] = useState<string[]>([]);
  const [running, setRunning] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const result = comp ? s.results[comp.id] : null;

  const msg = (r: { ok: boolean; message?: string; error?: string } | { ok: true; message?: string } | { ok: false; error: string }) => {
    if (!r.ok) toast.show(t((r as { error: string }).error), "err");
    else if ((r as { message?: string }).message) toast.show(t((r as { message: string }).message));
    return r.ok;
  };

  // ---------- Fictional suspicious scenario ----------
  async function runScenario() {
    setRunning(true);
    setScenarioLog([]);
    const wait = (ms: number) => new Promise((res) => setTimeout(res, ms));
    const log = (m: string) => setScenarioLog((l) => [...l, m]);
    const r = rng();
    const id = `SIM-${Date.now().toString(36).slice(-4).toUpperCase()}`;
    const committee = [...s.data.evaluators].sort(() => r() - 0.5).slice(0, 3).map((e) => e.id);
    const nowIso = () => new Date().toISOString();
    const opened = new Date(Date.now() - 5 * 86400000).toISOString();
    const base: Competition = {
      id, code: `SIM-2026-${id.slice(4)}`, title: "Moliya nazoratchisi lavozimiga tanlov (simulyatsiya)", orgId: "O4", position: "Moliya nazoratchisi",
      vacancies: 1, stage: "Suhbat", createdAt: new Date(Date.now() - 7 * 86400000).toISOString(), createdBy: s.user?.fullName ?? "",
      applicationsOpenedAt: opened, weights: { test: 40, practical: 30, interview: 30 },
      interviewCriteria: [{ name: "Kasbiy bilim", weight: 40 }, { name: "Vaziyatli masalani yechish", weight: 30 }, { name: "Muloqot va kasbiy etika", weight: 30 }],
      committee, finalized: false, overrides: [], simulated: true,
    };
    s.upsertCompetition(base);
    setActiveId(id);
    setStep(5);
    log("Fiktiv tanlov yaratildi: 6 nomzod, 3 a'zoli komissiya");
    await wait(700);

    const mk = (n: number, test: number, practical: number, iv: number[], comments: string[] = []): Candidate => ({
      id: `${id}-${n}`, competitionId: id, fullName: fictionalName(r), birthYear: 1990 + n, phone: "+998 00 *** ** **",
      test, practical, appeals: [],
      interviews: committee.map((ev, i) => ({ evaluatorId: ev, score: iv[i], comment: comments[i] ?? "Simulyatsiya bahosi", submittedAt: nowIso() })),
    });
    const list = [
      mk(1, 94, 90, [24, 20, 22], ["Javoblari qoniqarsiz", "Tajribasi yetarli emas", ""]),
      mk(2, 58, 55, [62, 60, 80], ["O‘rtacha", "O‘rtacha", "A'lo, juda mos nomzod"]),
      mk(3, 81, 78, [79, 83, 77]),
      mk(4, 74, 70, [72, 75, 70]),
      mk(5, 67, 72, [69, 66, 71]),
      mk(6, 86, 83, [84, 88, 82]),
    ];
    s.upsertCandidates(list);
    for (const c of list) for (const iv of c.interviews) {
      const ev = s.data.evaluators.find((e) => e.id === iv.evaluatorId)!;
      s.audit({ actorId: ev.id, actorName: ev.fullName, role: "committee", action: "EVALUATION_SUBMITTED", competitionId: id, candidateId: c.id, field: `Suhbat (${ev.fullName})`, newValue: String(iv.score) });
    }
    log(`${list[0].id}: test 94, amaliy 90 — suhbatda 20–24 ball qo‘yildi`);
    await wait(900);

    const evC = s.data.evaluators.find((e) => e.id === committee[2])!;
    s.replaceDeclarations(id, [{ id: `MT-${id}`, evaluatorId: evC.id, competitionId: id, candidateId: list[1].id, relation: "Yaqin qarindosh (o‘zi e'lon qilgan)", description: "Simulyatsiya: a'zo e'lon qilgan, lekin baholashdan chetlashmagan", declaredAt: nowIso(), recused: false, source: "self" }]);
    s.audit({ actorId: evC.id, actorName: evC.fullName, role: "committee", action: "COI_DECLARED", competitionId: id, candidateId: list[1].id, newValue: "Yaqin qarindosh", reason: "Chetlashmagan" });
    log(`Baholovchi C (${evC.fullName}) ${list[1].id} bilan munosabatni e'lon qildi, ammo baholashda qatnashdi`);
    await wait(900);

    s.upsertCompetition({ ...base, finalized: true, finalizedAt: nowIso(), stage: "Yakunlangan" });
    s.audit({ actorId: committee[0], actorName: s.data.evaluators.find((e) => e.id === committee[0])!.fullName, role: "committee", action: "EVALUATIONS_FINALIZED", competitionId: id, newValue: "Yakunlandi" });
    log("Baholash yakunlandi va natijalar qulflandi");
    await wait(800);

    const boosted = { ...list[1], interviews: list[1].interviews.map((iv, i) => (i === 2 ? { ...iv, score: 99 } : iv)) };
    s.upsertCandidates([boosted, ...list.filter((c) => c.id !== boosted.id)]);
    s.audit({ actorId: evC.id, actorName: evC.fullName, role: "committee", action: "SCORE_MODIFIED", competitionId: id, candidateId: boosted.id, field: `Suhbat (${evC.fullName})`, oldValue: "80", newValue: "99", reason: "", afterFinalization: true });
    log(`Yakunlangandan keyin ${boosted.id} bahosi sababsiz 80 → 99 ga o‘zgartirildi (audit jurnali qayd etdi)`);
    await wait(900);

    const newW: Weights = { test: 25, practical: 25, interview: 50 };
    s.upsertCompetition({ ...base, finalized: true, finalizedAt: nowIso(), stage: "Yakunlangan", weights: newW });
    s.audit({ action: "CRITERIA_MODIFIED", competitionId: id, field: "Vaznlar", oldValue: "Test 40% / Amaliy 30% / Suhbat 30%", newValue: "Test 25% / Amaliy 25% / Suhbat 50%", reason: "" });
    log("Arizalar boshlangandan keyin suhbat vazni 30% → 50% ga oshirildi");
    await wait(900);

    s.upsertCompetition({ ...base, finalized: true, finalizedAt: nowIso(), stage: "Yakunlangan", weights: newW, overrides: [{ candidateId: boosted.id, fromRank: 3, toRank: 1, by: s.user?.fullName ?? "", ts: nowIso() }] });
    s.audit({ action: "RANKING_OVERRIDE", competitionId: id, candidateId: boosted.id, field: "Reyting", oldValue: "3-o‘rin", newValue: "1-o‘rin", reason: "" });
    log(`Avtomatik reyting izohsiz o‘zgartirildi: ${boosted.id} 3-o‘rindan 1-o‘ringa`);
    await wait(400);
    log("Tahlil yakunlandi — dashboard va Tekshiruv markazi signalni ko‘rmoqda");
    setRunning(false);
  }

  function newSimulation() {
    setActiveId(null);
    setStep(0);
    setScenarioLog([]);
  }

  return (
    <div>
      <PageHeader
        title="Tanlov simulyatori"
        subtitle="Fiktiv tanlov yarating, nomzodlarni baholang va xavf mexanizmi har bir qadamni qanday tahlil qilishini real vaqtda kuzating."
        icon={Wand2}
        actions={<>
          {comp && <Button variant="outline" onClick={newSimulation}><Plus className="h-4 w-4" />{t("Yangi simulyatsiya")}</Button>}
          <Button variant="danger" onClick={runScenario} disabled={running} className={cn(!running && "animate-pulse-ring")}>
            <Siren className="h-4 w-4" />{t("Sun'iy korrupsiya xavfi holatini yaratish")}
          </Button>
        </>}
      />

      {sims.length > 1 && (
        <div className="mb-4 flex flex-wrap items-center gap-2 text-sm">
          <span className="text-muted-foreground">{t("Simulyatsiyalar")}:</span>
          {sims.map((c) => (
            <button key={c.id} onClick={() => { setActiveId(c.id); setStep(c.finalized ? 5 : 3); }} className={cn("rounded-full border px-3 py-1 text-xs", c.id === comp?.id ? "border-brand bg-brand-50 text-brand dark:bg-brand/15" : "border-border hover:bg-muted")}>{c.code}</button>
          ))}
        </div>
      )}

      <Stepper step={step} setStep={(n) => comp && setStep(n)} enabled={!!comp} />

      <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1fr)_420px]">
        <div className="min-w-0 space-y-6">
          {scenarioLog.length > 0 && <ScenarioLog log={scenarioLog} running={running} />}
          {step === 0 && <StepCreate onCreated={(id) => { setActiveId(id); setStep(1); }} />}
          {comp && step === 1 && <StepCriteria comp={comp} msg={msg} next={() => setStep(2)} />}
          {comp && step === 2 && <StepCandidates comp={comp} cands={cands} next={() => setStep(3)} />}
          {comp && step === 3 && <StepEvaluate comp={comp} cands={cands} msg={msg} next={() => setStep(4)} />}
          {comp && step === 4 && <StepFinalize comp={comp} cands={cands} msg={msg} next={() => setStep(5)} />}
          {comp && step === 5 && <StepResults comp={comp} cands={cands} openReport={() => setReportOpen(true)} />}
          {comp && (
            <div className="flex justify-between">
              <Button variant="ghost" disabled={step === 0} onClick={() => setStep(Math.max(0, step - 1))}><ArrowLeft className="h-4 w-4" />{t("Orqaga")}</Button>
              {step < 5 && <Button variant="outline" onClick={() => setStep(step + 1)}>{t("Keyingi qadam")}<ArrowRight className="h-4 w-4" /></Button>}
            </div>
          )}
        </div>

        <aside className="xl:sticky xl:top-20 xl:self-start">
          <Card className="overflow-hidden">
            <div className="flex items-center justify-between bg-gradient-to-r from-navy to-navy-700 px-5 py-3 text-white">
              <div className="flex items-center gap-2 text-sm font-semibold"><Gauge className="h-4 w-4 text-blue-300" />{t("Jonli xavf tahlili")}</div>
              <span className="flex items-center gap-1.5 text-[11px] text-blue-200"><span className="h-1.5 w-1.5 animate-pulse rounded-full bg-teal-400" />{t("real vaqtda")}</span>
            </div>
            <CardContent className="pt-5">
              {result ? (
                <>
                  <RiskExplanation result={result} compact />
                  <div className="mt-4 grid grid-cols-2 gap-2">
                    <Link href={`/xavf-tahlili?id=${comp!.id}`} className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-border text-xs font-medium hover:bg-muted"><Scale className="h-3.5 w-3.5" />{t("To‘liq tahlil")}</Link>
                    <Link href="/dashboard" className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-navy text-xs font-medium text-white hover:bg-navy-700 dark:bg-white dark:text-navy"><Gauge className="h-3.5 w-3.5" />{t("Dashboardda ko‘rish")}</Link>
                  </div>
                </>
              ) : (
                <div className="flex flex-col items-center py-6 text-center">
                  <RiskGauge score={0} animate={false} />
                  <p className="mt-4 text-sm text-muted-foreground">{t("Tanlov yarating yoki sun'iy xavf holatini ishga tushiring — tahlil shu yerda paydo bo‘ladi.")}</p>
                </div>
              )}
            </CardContent>
          </Card>
        </aside>
      </div>

      {comp && result && <ReportDialog open={reportOpen} onClose={() => setReportOpen(false)} comp={comp} cands={cands} />}
      {toast.node}
    </div>
  );
}

function Stepper({ step, setStep, enabled }: { step: number; setStep: (n: number) => void; enabled: boolean }) {
  const { t } = useI18n();
  return (
    <ol className="grid grid-cols-3 gap-2 md:grid-cols-6">
      {STEPS.map((label, i) => (
        <li key={label}>
          <button disabled={!enabled && i > 0} onClick={() => setStep(i)} className={cn("group flex w-full items-center gap-2 rounded-xl border p-2.5 text-left transition disabled:opacity-50",
            i === step ? "border-brand bg-brand-50 shadow-sm dark:bg-brand/15" : i < step ? "border-teal-600/30 bg-card" : "border-border bg-card hover:border-brand/40")}>
            <span className={cn("grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-semibold", i === step ? "bg-brand text-white" : i < step ? "bg-teal-600 text-white" : "bg-muted text-muted-foreground")}>
              {i < step ? <CheckCircle2 className="h-4 w-4" /> : i + 1}
            </span>
            <span className="truncate text-xs font-medium">{t(label)}</span>
          </button>
        </li>
      ))}
    </ol>
  );
}

function ScenarioLog({ log, running }: { log: string[]; running: boolean }) {
  const { t } = useI18n();
  return (
    <Card className="border-red-500/30 bg-gradient-to-br from-red-50 to-card dark:from-red-500/10">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-red-700 dark:text-red-300"><Siren className="h-4 w-4" />{t("Sun'iy xavf ssenariysi")}</CardTitle>
        <CardDescription>{t("Barcha shaxslar va tashkilotlar fiktiv. Ssenariy faqat tizim imkoniyatlarini namoyish qilish uchun.")}</CardDescription>
      </CardHeader>
      <CardContent>
        <ol className="space-y-2">
          {log.map((l, i) => (
            <li key={i} className="flex animate-fade-in items-start gap-3 text-sm">
              <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-red-600 text-[10px] font-semibold text-white">{i + 1}</span>
              <span>{t(l)}</span>
            </li>
          ))}
          {running && <li className="flex items-center gap-2 pl-8 text-xs text-muted-foreground"><span className="h-1.5 w-1.5 animate-ping rounded-full bg-red-500" />{t("tahlil qilinmoqda…")}</li>}
        </ol>
      </CardContent>
    </Card>
  );
}

function StepCreate({ onCreated }: { onCreated: (id: string) => void }) {
  const s = useStore();
  const { t } = useI18n();
  const [title, setTitle] = useState("Yetakchi mutaxassis");
  const [orgId, setOrgId] = useState("O1");
  const [vacancies, setVacancies] = useState(1);
  const [committee, setCommittee] = useState<string[]>(s.data.evaluators.slice(1, 4).map((e) => e.id));
  const toggle = (id: string) => setCommittee((c) => (c.includes(id) ? c.filter((x) => x !== id) : c.length >= 5 ? c : [...c, id]));
  const valid = title.trim().length >= 3 && committee.length >= 3;
  function create() {
    const id = `SIM-${Date.now().toString(36).slice(-4).toUpperCase()}`;
    const tpl = s.templates[0];
    s.upsertCompetition({
      id, code: `SIM-2026-${id.slice(4)}`, title: `${title.trim()} lavozimiga tanlov (simulyatsiya)`, orgId, position: title.trim(), vacancies,
      stage: "Ariza qabul qilish", createdAt: new Date().toISOString(), createdBy: s.user?.fullName ?? "", applicationsOpenedAt: FAR,
      weights: tpl.weights, interviewCriteria: tpl.interviewCriteria, committee, finalized: false, overrides: [], simulated: true,
    });
    onCreated(id);
  }
  return (
    <Card>
      <CardHeader><CardTitle>1. {t("Fiktiv tanlov yaratish")}</CardTitle><CardDescription>{t("Lavozim, tashkilot va mustaqil komissiya tarkibini belgilang.")}</CardDescription></CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="sm:col-span-2"><Label>{t("Lavozim nomi")}</Label><Input value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} /></div>
          <div><Label>{t("Bo‘sh o‘rinlar")}</Label><Input type="number" min={1} max={5} value={vacancies} onChange={(e) => setVacancies(Math.max(1, Math.min(5, Number(e.target.value))))} /></div>
        </div>
        <div><Label>{t("Tashkilot (fiktiv)")}</Label>
          <Select className="w-full" value={orgId} onChange={(e) => setOrgId(e.target.value)}>{s.data.organizations.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</Select>
        </div>
        <div>
          <Label>{t("Komissiya a'zolari (3–5 nafar)")} — {committee.length}</Label>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {s.data.evaluators.map((e) => (
              <button key={e.id} onClick={() => toggle(e.id)} className={cn("flex items-center gap-2 rounded-lg border p-2 text-left text-sm transition", committee.includes(e.id) ? "border-brand bg-brand-50 dark:bg-brand/15" : "border-border hover:bg-muted")}>
                <span className={cn("grid h-6 w-6 place-items-center rounded-full text-[10px] font-semibold", committee.includes(e.id) ? "bg-brand text-white" : "bg-muted")}>{committee.includes(e.id) ? String.fromCharCode(65 + committee.indexOf(e.id)) : e.id.slice(1)}</span>
                <span className="min-w-0"><span className="block truncate font-medium">{e.fullName}</span><span className="block truncate text-[11px] text-muted-foreground">{t(e.position)}</span></span>
              </button>
            ))}
          </div>
        </div>
        <Button onClick={create} disabled={!valid}><Plus className="h-4 w-4" />{t("Tanlov yaratish")}</Button>
      </CardContent>
    </Card>
  );
}

function StepCriteria({ comp, msg, next }: { comp: Competition; msg: (r: never) => boolean; next: () => void }) {
  const s = useStore();
  const { t } = useI18n();
  const [w, setW] = useState<Weights>(comp.weights);
  const [crit, setCrit] = useState<InterviewCriterion[]>(comp.interviewCriteria);
  const [reason, setReason] = useState("");
  const total = w.test + w.practical + w.interview;
  const critTotal = crit.reduce((a, c) => a + c.weight, 0);
  const started = comp.applicationsOpenedAt !== FAR;
  function save() {
    const r = s.updateCompetitionWeights(comp.id, w, reason);
    if (!(msg as (r: unknown) => boolean)(r)) return;
    s.upsertCompetition({ ...comp, weights: w, interviewCriteria: crit });
    next();
  }
  const slider = (key: keyof Weights, label: string, color: string) => (
    <div>
      <div className="mb-1 flex items-center justify-between text-sm"><span className="font-medium">{t(label)}</span><span className="tabular-nums font-semibold">{w[key]}%</span></div>
      <input type="range" min={0} max={100} step={5} value={w[key]} onChange={(e) => setW({ ...w, [key]: Number(e.target.value) })} className="w-full" style={{ accentColor: color }} aria-label={t(label)} />
    </div>
  );
  return (
    <Card>
      <CardHeader><CardTitle>2. {t("Baholash mezonlari va vaznlar")}</CardTitle><CardDescription>{t("Mezonlar arizalar qabuli boshlanishidan oldin e'lon qilinadi. Keyingi o‘zgartirishlar xavf sifatida belgilanadi.")}</CardDescription></CardHeader>
      <CardContent className="space-y-5">
        <div className="flex flex-wrap gap-2">
          {s.templates.map((tp) => <Button key={tp.id} size="sm" variant="outline" onClick={() => { setW(tp.weights); setCrit(tp.interviewCriteria); }}><ClipboardList className="h-3.5 w-3.5" />{t(tp.name)}</Button>)}
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {slider("test", "Yozma test", "#2a78d6")}
          {slider("practical", "Amaliy topshiriq", "#1baf7a")}
          {slider("interview", "Suhbat", "#6250d6")}
        </div>
        <div className="flex h-3 overflow-hidden rounded-full bg-muted">
          <div style={{ width: `${w.test}%`, background: "#2a78d6" }} /><div className="border-l-2 border-card" style={{ width: `${w.practical}%`, background: "#1baf7a" }} /><div className="border-l-2 border-card" style={{ width: `${w.interview}%`, background: "#6250d6" }} />
        </div>
        <p className={cn("text-sm", total === 100 ? "text-teal-700 dark:text-teal-300" : "text-red-600")}>{t("Jami")}: {total}% {total !== 100 && `— ${t("100% bo‘lishi kerak")}`}</p>
        <div>
          <Label>{t("Tuzilmaviy suhbat mezonlari")} ({t("jami")} {critTotal}%)</Label>
          <div className="space-y-2">
            {crit.map((c, i) => (
              <div key={i} className="flex gap-2">
                <Input value={c.name} maxLength={60} onChange={(e) => setCrit(crit.map((x, k) => (k === i ? { ...x, name: e.target.value } : x)))} />
                <Input type="number" className="w-24" min={0} max={100} value={c.weight} onChange={(e) => setCrit(crit.map((x, k) => (k === i ? { ...x, weight: Number(e.target.value) } : x)))} />
              </div>
            ))}
          </div>
        </div>
        {started && (
          <div className="rounded-xl border border-amber-500/40 bg-amber-50 p-3 dark:bg-amber-500/10">
            <p className="text-sm font-medium text-amber-900 dark:text-amber-200">{t("Arizalar qabuli boshlangan. O‘zgartirish asos bilan audit jurnaliga yoziladi va R3.4 indikatorini ishga tushiradi.")}</p>
            <Textarea className="mt-2" placeholder={t("O‘zgartirish asosi (kamida 10 belgi)")} value={reason} onChange={(e) => setReason(e.target.value)} />
          </div>
        )}
        <Button onClick={save} disabled={total !== 100 || critTotal !== 100}>{t("Mezonlarni tasdiqlash")}<ArrowRight className="h-4 w-4" /></Button>
      </CardContent>
    </Card>
  );
}

function StepCandidates({ comp, cands, next }: { comp: Competition; cands: Candidate[]; next: () => void }) {
  const s = useStore();
  const { t } = useI18n();
  const [name, setName] = useState("");
  const open = () => { if (comp.applicationsOpenedAt === FAR) s.upsertCompetition({ ...comp, applicationsOpenedAt: new Date().toISOString(), stage: "Test" }); };
  const add = (names: string[]) => {
    open();
    const start = cands.reduce((m, c) => Math.max(m, Number(c.id.split("-").pop())), 0);
    s.upsertCandidates(names.map((n, i) => ({ id: `${comp.id}-${start + i + 1}`, competitionId: comp.id, fullName: n, birthYear: 1985 + ((start + i) % 15), phone: "+998 00 *** ** **", test: null, practical: null, interviews: [], appeals: [] })));
  };
  return (
    <Card>
      <CardHeader><CardTitle>3. {t("Nomzodlarni qo‘shish")}</CardTitle><CardDescription>{t("Faqat fiktiv ismlardan foydalaning. Birinchi nomzod qo‘shilganda arizalar qabuli boshlanadi.")}</CardDescription></CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-col gap-2 sm:flex-row">
          <Input placeholder={t("Nomzod F.I.Sh. (fiktiv)")} value={name} maxLength={60} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && name.trim() && (add([name.trim()]), setName(""))} />
          <Button onClick={() => { if (name.trim()) { add([name.trim()]); setName(""); } }} disabled={!name.trim()}><UserPlus className="h-4 w-4" />{t("Qo‘shish")}</Button>
          <Button variant="outline" onClick={() => { const r = rng(); add(Array.from({ length: 5 }, () => fictionalName(r))); }}><Shuffle className="h-4 w-4" />{t("5 ta fiktiv nomzod")}</Button>
        </div>
        {cands.length ? (
          <ul className="divide-y divide-border rounded-xl border border-border">
            {cands.map((c) => (
              <li key={c.id} className="flex items-center gap-3 px-3 py-2 text-sm">
                <span className="font-mono text-xs text-muted-foreground">{c.id}</span><span className="flex-1">{c.fullName}</span>
                {!comp.finalized && <button onClick={() => s.removeCandidate(c.id)} className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-red-600" aria-label={t("O‘chirish")}><Trash2 className="h-4 w-4" /></button>}
              </li>
            ))}
          </ul>
        ) : <p className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">{t("Hali nomzod qo‘shilmagan")}</p>}
        <Button onClick={next} disabled={cands.length < 2}>{t("Baholashga o‘tish")}<ArrowRight className="h-4 w-4" /></Button>
      </CardContent>
    </Card>
  );
}

function ScoreCell({ value, onCommit, locked }: { value: number | null | undefined; onCommit: (v: number) => void; locked: boolean }) {
  const [v, setV] = useState(value == null ? "" : String(value));
  const [prev, setPrev] = useState(value);
  if (value !== prev) { setPrev(value); setV(value == null ? "" : String(value)); }
  return (
    <div className="relative">
      <input inputMode="numeric" value={v} onChange={(e) => setV(e.target.value.replace(/[^\d.]/g, "").slice(0, 5))}
        onBlur={() => { if (v === "" || Number(v) === value) return; onCommit(Number(v)); }}
        onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
        className={cn("h-9 w-16 rounded-md border border-border bg-card px-2 text-center text-sm tabular-nums outline-none focus:border-brand focus:ring-2 focus:ring-brand/20", locked && "bg-muted/60")} aria-label="ball" />
      {locked && <Lock className="pointer-events-none absolute -right-1 -top-1 h-3 w-3 text-muted-foreground" />}
    </div>
  );
}

function StepEvaluate({ comp, cands, msg, next }: { comp: Competition; cands: Candidate[]; msg: (r: never) => boolean; next: () => void }) {
  const s = useStore();
  const { t } = useI18n();
  const m = msg as (r: unknown) => boolean;
  const [pending, setPending] = useState<null | { label: string; apply: (reason: string) => unknown }>(null);
  const [reason, setReason] = useState("");
  const [coi, setCoi] = useState({ evaluatorId: comp.committee[0], candidateId: cands[0]?.id ?? "", relation: "", recused: true });
  const evs = comp.committee.map((id) => s.data.evaluators.find((e) => e.id === id)!);

  const commit = (label: string, apply: (reason?: string) => unknown) => {
    if (comp.finalized) { setReason(""); setPending({ label, apply }); return; }
    m(apply());
  };
  function fillRandom() {
    const r = rng();
    const ability = new Map(cands.map((c) => [c.id, 55 + r() * 40]));
    const base = new Map<string, number>();
    for (const c of cands) {
      const a = ability.get(c.id)!;
      const tv = c.test ?? Math.round(clamp(a + (r() - 0.5) * 12));
      const pv = c.practical ?? Math.round(clamp(a + (r() - 0.5) * 12));
      if (c.test == null) s.setScore({ candidateId: c.id, field: "test", value: tv });
      if (c.practical == null) s.setScore({ candidateId: c.id, field: "practical", value: pv });
      base.set(c.id, (tv + pv) / 2);
    }
    setTimeout(() => {
      for (const c of cands) for (const ev of evs) {
        if (c.interviews.some((i) => i.evaluatorId === ev.id)) continue;
        if (s.data.declarations.some((d) => d.competitionId === comp.id && d.evaluatorId === ev.id && d.candidateId === c.id && d.recused)) continue;
        const sc = Math.round(clamp(base.get(c.id)! + (r() - 0.5) * 14));
        s.submitEvaluation({ competitionId: comp.id, candidateId: c.id, evaluatorId: ev.id, criteriaScores: comp.interviewCriteria.map(() => sc), comment: "Simulyatsiya bahosi" });
      }
    }, 50);
  }
  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="flex-row items-start justify-between gap-3 space-y-0">
          <div><CardTitle>4. {t("Natijalarni kiritish")}</CardTitle><CardDescription>{t("Yozma test, amaliy topshiriq va har bir komissiya a'zosining suhbat bahosi (0–100). Har bir kiritish audit jurnaliga yoziladi.")}</CardDescription></div>
          {!comp.finalized && <Button variant="outline" size="sm" onClick={fillRandom}><Sparkles className="h-3.5 w-3.5" />{t("Realistik baholar")}</Button>}
        </CardHeader>
        <CardContent>
          <Table>
            <thead><tr><Th>{t("Nomzod")}</Th><Th className="text-center">{t("Test")}</Th><Th className="text-center">{t("Amaliy")}</Th>{evs.map((e, i) => <Th key={e.id} className="text-center" title={e.fullName}>{t("Suhbat")} {String.fromCharCode(65 + i)}</Th>)}</tr></thead>
            <tbody>
              {cands.map((c) => (
                <tr key={c.id}>
                  <Td><div className="font-medium">{c.fullName}</div><div className="font-mono text-[11px] text-muted-foreground">{c.id}</div></Td>
                  <Td className="text-center"><div className="flex justify-center"><ScoreCell locked={comp.finalized} value={c.test} onCommit={(v) => commit(`${c.id} — Yozma test → ${v}`, (r) => s.setScore({ candidateId: c.id, field: "test", value: v, reason: r }))} /></div></Td>
                  <Td className="text-center"><div className="flex justify-center"><ScoreCell locked={comp.finalized} value={c.practical} onCommit={(v) => commit(`${c.id} — Amaliy → ${v}`, (r) => s.setScore({ candidateId: c.id, field: "practical", value: v, reason: r }))} /></div></Td>
                  {evs.map((e) => {
                    const iv = c.interviews.find((i) => i.evaluatorId === e.id);
                    const recused = s.data.declarations.some((d) => d.competitionId === comp.id && d.evaluatorId === e.id && d.candidateId === c.id && d.recused);
                    return (
                      <Td key={e.id} className="text-center">
                        {recused ? <Badge variant="teal" title={t("Manfaatlar to‘qnashuvi sababli chetlashgan")}>{t("chetlashgan")}</Badge> : (
                          <div className="flex justify-center"><ScoreCell locked={comp.finalized} value={iv?.score} onCommit={(v) => commit(`${c.id} — Suhbat (${e.fullName}) → ${v}`, (r) => s.submitEvaluation({ competitionId: comp.id, candidateId: c.id, evaluatorId: e.id, criteriaScores: comp.interviewCriteria.map(() => v), comment: "Simulyatsiya bahosi", reason: r }))} /></div>
                        )}
                      </Td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </Table>
          {!comp.finalized && <div className="mt-4 flex justify-end"><Button onClick={next}>{t("Yakunlashga o‘tish")}<ArrowRight className="h-4 w-4" /></Button></div>}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>{t("Manfaatlar to‘qnashuvini e'lon qilish")}</CardTitle><CardDescription>{t("Faqat a'zoning o‘zi e'lon qilgan yoki qonuniy olingan ma'lumotlar ishlatiladi. Familiya, millat yoki tashqi ko‘rinish asosida xulosa chiqarilmaydi.")}</CardDescription></CardHeader>
        <CardContent className="grid gap-3 md:grid-cols-2">
          <div><Label>{t("Komissiya a'zosi")}</Label><Select className="w-full" value={coi.evaluatorId} onChange={(e) => setCoi({ ...coi, evaluatorId: e.target.value })}>{evs.map((e, i) => <option key={e.id} value={e.id}>{String.fromCharCode(65 + i)} — {e.fullName}</option>)}</Select></div>
          <div><Label>{t("Nomzod")}</Label><Select className="w-full" value={coi.candidateId} onChange={(e) => setCoi({ ...coi, candidateId: e.target.value })}>{cands.map((c) => <option key={c.id} value={c.id}>{c.id} — {c.fullName}</option>)}</Select></div>
          <div className="md:col-span-2"><Label>{t("Munosabat turi")}</Label><Input placeholder={t("masalan: avvalgi ish joyidagi rahbar, qarindosh, umumiy biznes")} value={coi.relation} maxLength={200} onChange={(e) => setCoi({ ...coi, relation: e.target.value })} /></div>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={coi.recused} onChange={(e) => setCoi({ ...coi, recused: e.target.checked })} />{t("A'zo ushbu nomzodni baholashdan chetlashadi")}</label>
          <div className="flex justify-end"><Button variant="outline" onClick={() => m(s.declareCOI({ ...coi, competitionId: comp.id, description: "Simulyatsiyada e'lon qilingan" }))}>{t("E'lon qilish")}</Button></div>
        </CardContent>
      </Card>

      <Dialog open={!!pending} onClose={() => setPending(null)} title={t("Yakunlangan natijani o‘zgartirish")}>
        <div className="space-y-3">
          <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-500/10 dark:text-amber-200">{t("Baholash yakunlangan. Yashirin o‘zgartirish mumkin emas: o‘zgarish oldingi va yangi qiymat, sabab va muallif bilan audit jurnaliga yoziladi hamda R3 indikatorini ishga tushiradi.")}</p>
          <p className="font-mono text-xs">{pending?.label}</p>
          <Textarea placeholder={t("O‘zgartirish asosi (kamida 10 belgi)")} value={reason} onChange={(e) => setReason(e.target.value)} />
          <div className="flex justify-end gap-2"><Button variant="ghost" onClick={() => setPending(null)}>{t("Bekor")}</Button><Button variant="amber" onClick={() => { if (m(pending!.apply(reason))) setPending(null); }}>{t("Asos bilan o‘zgartirish")}</Button></div>
        </div>
      </Dialog>
    </div>
  );
}

function StepFinalize({ comp, cands, msg, next }: { comp: Competition; cands: Candidate[]; msg: (r: never) => boolean; next: () => void }) {
  const s = useStore();
  const { t } = useI18n();
  const m = msg as (r: unknown) => boolean;
  const missing = cands.filter((c) => c.test == null || c.practical == null || c.interviews.length === 0).length;
  const ranked = rankCandidates(cands, comp);
  const [ov, setOv] = useState({ candidateId: ranked[1]?.candidate.id ?? "", toRank: 1, reason: "" });
  return (
    <div className="space-y-6">
      <Card>
        <CardHeader><CardTitle>5. {t("Baholashni yakunlash")}</CardTitle><CardDescription>{t("Yakunlangandan so‘ng barcha baholar qulflanadi. Har qanday o‘zgarish faqat asos bilan va ochiq audit izi bilan mumkin.")}</CardDescription></CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <Stat label="Nomzodlar" value={cands.length} />
            <Stat label="To‘liq baholanmagan" value={missing} warn={missing > 0} />
            <Stat label="Komissiya a'zolari" value={comp.committee.length} />
          </div>
          {comp.finalized ? (
            <div className="flex items-center gap-2 rounded-xl border border-teal-600/30 bg-teal-50 p-3 text-sm text-teal-800 dark:bg-teal-500/10 dark:text-teal-300"><Lock className="h-4 w-4" />{t("Baholash yakunlangan")} — {fmtDateTime(comp.finalizedAt ?? "")}</div>
          ) : (
            <Button variant="teal" onClick={() => { if (m(s.finalize(comp.id))) next(); }}><Lock className="h-4 w-4" />{t("Baholashni yakunlash va qulflash")}</Button>
          )}
        </CardContent>
      </Card>
      {comp.finalized && (
        <Card>
          <CardHeader><CardTitle>{t("Avtomatik reytingni qo‘lda o‘zgartirish")}</CardTitle><CardDescription>{t("Izohsiz o‘zgartirish R5.2 indikatorini ishga tushiradi. Tizim qarorni bloklamaydi, lekin uni shaffof qiladi.")}</CardDescription></CardHeader>
          <CardContent className="grid gap-3 md:grid-cols-3">
            <div><Label>{t("Nomzod")}</Label><Select className="w-full" value={ov.candidateId} onChange={(e) => setOv({ ...ov, candidateId: e.target.value })}>{ranked.map((r) => <option key={r.candidate.id} value={r.candidate.id}>{r.rank}. {r.candidate.id}</option>)}</Select></div>
            <div><Label>{t("Yangi o‘rin")}</Label><Input type="number" min={1} max={ranked.length} value={ov.toRank} onChange={(e) => setOv({ ...ov, toRank: Number(e.target.value) })} /></div>
            <div><Label>{t("Izoh")}</Label><Input value={ov.reason} maxLength={300} onChange={(e) => setOv({ ...ov, reason: e.target.value })} /></div>
            <div className="md:col-span-3"><Button variant="outline" onClick={() => m(s.overrideRanking(comp.id, ov.candidateId, ranked.find((r) => r.candidate.id === ov.candidateId)?.rank ?? 0, ov.toRank, ov.reason))}>{t("Reytingni o‘zgartirish")}</Button></div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function Stat({ label, value, warn }: { label: string; value: number | string; warn?: boolean }) {
  const { t } = useI18n();
  return <div className="rounded-xl border border-border p-3"><div className="text-xs text-muted-foreground">{t(label)}</div><div className={cn("text-2xl font-semibold tabular-nums", warn && "text-amber-600")}>{value}</div></div>;
}

export function RankingTable({ comp, cands, showNames = true }: { comp: Competition; cands: Candidate[]; showNames?: boolean }) {
  const { t } = useI18n();
  const s = useStore();
  const ranked = rankCandidates(cands, comp);
  const flagged = new Set(s.results[comp.id]?.indicators.filter((i) => !i.informational).map((i) => i.candidateId));
  return (
    <Table>
      <thead><tr><Th>{t("O‘rin")}</Th><Th>{t("Nomzod")}</Th><Th className="text-right">{t("Test")} ×{comp.weights.test}%</Th><Th className="text-right">{t("Amaliy")} ×{comp.weights.practical}%</Th><Th className="text-right">{t("Suhbat")} ×{comp.weights.interview}%</Th><Th className="text-right">{t("Yakuniy ball")}</Th><Th /></tr></thead>
      <tbody>
        {ranked.map((r) => {
          const ov = comp.overrides.find((o) => o.candidateId === r.candidate.id);
          return (
            <tr key={r.candidate.id} className={cn(flagged.has(r.candidate.id) && "bg-red-50/60 dark:bg-red-500/5")}>
              <Td className="font-semibold tabular-nums">{r.rank}</Td>
              <Td><div className="font-medium">{showNames ? r.candidate.fullName : r.candidate.id}</div>{showNames && <div className="font-mono text-[11px] text-muted-foreground">{r.candidate.id}</div>}</Td>
              <Td className="text-right tabular-nums">{r.breakdown.test ?? "—"} <span className="text-[11px] text-muted-foreground">→ {r.breakdown.testPart}</span></Td>
              <Td className="text-right tabular-nums">{r.breakdown.practical ?? "—"} <span className="text-[11px] text-muted-foreground">→ {r.breakdown.practicalPart}</span></Td>
              <Td className="text-right tabular-nums">{r.breakdown.interview ?? "—"} <span className="text-[11px] text-muted-foreground">→ {r.breakdown.interviewPart}</span></Td>
              <Td className="text-right text-base font-semibold tabular-nums">{r.breakdown.total ?? "—"}</Td>
              <Td className="space-x-1 text-right">
                {r.recommended && <Badge variant="teal">{t("Tavsiya")}</Badge>}
                {flagged.has(r.candidate.id) && <Badge variant="red">{t("Ko‘rib chiqish")}</Badge>}
                {ov && <Badge variant="orange" title={ov.reason || t("izohsiz")}>{t("Qo‘lda")}: {ov.toRank}-{t("o‘rin")}</Badge>}
              </Td>
            </tr>
          );
        })}
      </tbody>
    </Table>
  );
}

function StepResults({ comp, cands, openReport }: { comp: Competition; cands: Candidate[]; openReport: () => void }) {
  const { t } = useI18n();
  return (
    <Card>
      <CardHeader className="flex-row items-start justify-between gap-3 space-y-0">
        <div><CardTitle>6. {t("Reyting va shaffof hisobot")}</CardTitle><CardDescription>{t("Yakuniy ball = Test × vazn + Amaliy × vazn + Suhbat o‘rtachasi × vazn. Qizil qatorlar inson tomonidan ko‘rib chiqilishi kerak.")}</CardDescription></div>
        <Button onClick={openReport}><FileText className="h-4 w-4" />{t("Hisobot yaratish")}</Button>
      </CardHeader>
      <CardContent><RankingTable comp={comp} cands={cands} /></CardContent>
    </Card>
  );
}

export function ReportDialog({ open, onClose, comp, cands }: { open: boolean; onClose: () => void; comp: Competition; cands: Candidate[] }) {
  const s = useStore();
  const { t } = useI18n();
  const result = s.results[comp.id];
  const org = s.data.organizations.find((o) => o.id === comp.orgId);
  const ranked = rankCandidates(cands, comp);
  const trail = s.data.audit.filter((a) => a.competitionId === comp.id);
  const evs = comp.committee.map((id) => s.data.evaluators.find((e) => e.id === id)!);
  function html() {
    const el = document.getElementById("hk-report");
    return `<!doctype html><html lang="uz"><head><meta charset="utf-8"><title>${comp.code} hisobot</title><style>body{font-family:Inter,system-ui,sans-serif;color:#10243A;max-width:900px;margin:32px auto;padding:0 16px;font-size:13px}table{width:100%;border-collapse:collapse;margin:8px 0}td,th{border-bottom:1px solid #e2e8f0;padding:6px;text-align:left}h1{font-size:20px}h2{font-size:15px;margin-top:20px}.muted{color:#64748b}</style></head><body>${el?.innerHTML ?? ""}</body></html>`;
  }
  return (
    <Dialog open={open} onClose={onClose} title={t("Shaffof tanlov hisoboti")} wide>
      <div className="no-print mb-4 flex flex-wrap gap-2">
        <Button size="sm" onClick={() => window.print()}><Printer className="h-3.5 w-3.5" />{t("Chop etish / PDF")}</Button>
        <Button size="sm" variant="outline" onClick={() => downloadFile(`${comp.code}-hisobot.html`, html(), "text/html")}><Download className="h-3.5 w-3.5" />HTML</Button>
        <Button size="sm" variant="outline" onClick={() => downloadFile(`${comp.code}-hisobot.json`, JSON.stringify({ competition: comp, ranking: ranked.map((r) => ({ id: r.candidate.id, rank: r.rank, ...r.breakdown })), risk: result, auditTrail: trail }, null, 2), "application/json")}><Download className="h-3.5 w-3.5" />JSON</Button>
      </div>
      <div id="hk-report" className="print-area space-y-4 text-sm">
        <div className="flex items-start justify-between gap-4 border-b border-border pb-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-brand">HALOL KADRLAR · {t("Shaffof tanlov hisoboti")}</p>
            <h1 className="mt-1 text-xl font-semibold">{comp.title}</h1>
            <p className="muted text-muted-foreground">{comp.code} · {org?.name} · {fmtDateTime(new Date().toISOString())}</p>
          </div>
          <RiskBadge score={result.score} />
        </div>
        <section><h2 className="font-semibold">1. {t("Baholash mezonlari")}</h2>
          <p>{t("Yozma test")} {comp.weights.test}% · {t("Amaliy topshiriq")} {comp.weights.practical}% · {t("Suhbat")} {comp.weights.interview}% — {comp.interviewCriteria.map((c) => `${c.name} ${c.weight}%`).join(", ")}</p>
        </section>
        <section><h2 className="font-semibold">2. {t("Komissiya")}</h2><p>{evs.map((e, i) => `${String.fromCharCode(65 + i)}: ${e.fullName}`).join("; ")}</p></section>
        <section><h2 className="font-semibold">3. {t("Reyting")}</h2>
          <table className="w-full"><thead><tr><th>#</th><th>ID</th><th>{t("Test")}</th><th>{t("Amaliy")}</th><th>{t("Suhbat")}</th><th>{t("Yakuniy ball")}</th></tr></thead>
            <tbody>{ranked.map((r) => <tr key={r.candidate.id}><td>{r.rank}</td><td>{r.candidate.id}</td><td>{r.breakdown.test ?? "—"}</td><td>{r.breakdown.practical ?? "—"}</td><td>{r.breakdown.interview ?? "—"}</td><td><b>{r.breakdown.total ?? "—"}</b></td></tr>)}</tbody></table>
        </section>
        <section><h2 className="font-semibold">4. {t("Xavf tahlili")}: {result.score}/100 — {t(levelLabel(result.level))}</h2>
          <ul className="list-disc pl-5">{result.indicators.map((i, k) => <li key={k}><b>{i.code} {t(i.title)}</b> (+{i.points}): {i.evidence.join("; ")}</li>)}</ul>
          <p className="mt-1"><b>{t("Tavsiya etilgan harakat")}:</b> {t(result.recommendation)}</p>
          <p className="mt-1 muted text-muted-foreground">{t("Ishonchlilik")}: {Math.round(result.confidence * 100)}% · {result.limitations.join(" ")}</p>
        </section>
        <section><h2 className="font-semibold">5. {t("Audit izi")} ({trail.length})</h2>
          <table className="w-full text-xs"><tbody>{trail.slice(-25).map((a) => <tr key={a.id}><td className="font-mono">{fmtDateTime(a.ts)}</td><td>{a.actorName}</td><td>{a.action}</td><td>{a.field} {a.oldValue ? `${a.oldValue} → ` : ""}{a.newValue}</td><td>{a.reason}</td><td className="font-mono">{a.hash.slice(0, 8)}</td></tr>)}</tbody></table>
        </section>
        <Disclaimer />
        <p className="text-[11px] text-muted-foreground">{t("Demo ma'lumotlar — haqiqiy davlat statistikasi emas.")} {t("Ushbu hisobot prototip tomonidan yaratilgan va rasmiy hujjat hisoblanmaydi.")}</p>
      </div>
    </Dialog>
  );
}

export { Users, RotateCcw, round1 };
