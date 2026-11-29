"use client";
import { CheckCircle2, ClipboardCheck, History, Lock, Scale } from "lucide-react";
import { useMemo, useState } from "react";
import { PageHeader } from "@/components/app-shell";
import { Badge, Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Input, Label, Select, Table, Td, Textarea, Th, useToast } from "@/components/ui/primitives";
import { useI18n } from "@/lib/i18n";
import { criteriaWeightedScore } from "@/lib/scoring";
import { useStore } from "@/lib/store";
import { cn, fmtDateTime } from "@/lib/utils";
import { ACTION_LABEL } from "./audit";

export default function EvaluatePage() {
  const s = useStore();
  const { t } = useI18n();
  const toast = useToast();
  const me = s.user?.evaluatorId ?? "";
  const comps = s.data.competitions.filter((c) => c.committee.includes(me) && (c.stage === "Suhbat" || c.stage === "Yakunlangan" || c.live)).sort((a, b) => Number(!!b.live) - Number(!!a.live));
  const [compId, setCompId] = useState(comps.find((c) => !c.finalized)?.id ?? comps[0]?.id ?? "");
  const comp = comps.find((c) => c.id === compId);
  const cands = useMemo(() => s.data.candidates.filter((c) => c.competitionId === compId), [s.data.candidates, compId]);
  const [candId, setCandId] = useState<string>("");
  const cand = cands.find((c) => c.id === candId) ?? cands[0];
  const mine = cand?.interviews.find((i) => i.evaluatorId === me);
  const [scores, setScores] = useState<number[]>([]);
  const [comment, setComment] = useState("");
  const [reason, setReason] = useState("");
  const [coi, setCoi] = useState({ candidateId: "", relation: "", recused: true });
  const crit = comp?.interviewCriteria ?? [];
  const cur = crit.map((_, i) => scores[i] ?? mine?.criteriaScores?.[i] ?? mine?.score ?? 70);
  const recused = s.data.declarations.some((d) => d.competitionId === compId && d.evaluatorId === me && d.candidateId === cand?.id && d.recused);
  const isChair = comp?.committee[0] === me;
  const done = cands.filter((c) => c.interviews.some((i) => i.evaluatorId === me)).length;
  const history = s.data.audit.filter((a) => a.actorId === me).slice(-30).reverse();
  const pick = (id: string) => { setCandId(id); setScores([]); setComment(""); setReason(""); };

  function submit() {
    if (!comp || !cand) return;
    if (comment.trim().length < 10) return toast.show(t("Yozma asoslash kamida 10 belgidan iborat bo‘lishi kerak."), "err");
    const r = s.submitEvaluation({ competitionId: comp.id, candidateId: cand.id, evaluatorId: me, criteriaScores: cur, comment: comment.trim(), reason });
    toast.show(t(r.ok ? r.message ?? "Saqlandi" : r.error), r.ok ? "ok" : "err");
    if (r.ok) { setScores([]); setComment(""); setReason(""); }
  }

  if (!comps.length) return <Card className="p-8 text-center text-sm">{t("Sizga biriktirilgan baholash bosqichidagi tanlov yo‘q.")}</Card>;
  return (
    <div className="space-y-6">
      <PageHeader title="Baholash" subtitle="Oldindan belgilangan mezonlar bo‘yicha tuzilmaviy suhbat baholari. Har bir baho yozma asos bilan kiritiladi va o‘zgartirib bo‘lmaydigan audit iziga ega." icon={ClipboardCheck}
        actions={<Select value={compId} onChange={(e) => { setCompId(e.target.value); setCandId(""); }}>{comps.map((c) => <option key={c.id} value={c.id}>{c.code} · {c.position}{c.finalized ? " 🔒" : ""}</option>)}</Select>} />
      {comp && (
        <div className="grid gap-6 lg:grid-cols-[300px_minmax(0,1fr)]">
          <Card className="lg:self-start">
            <CardHeader><CardTitle>{t("Nomzodlar")}</CardTitle><CardDescription>{done}/{cands.length} {t("baholandi")}</CardDescription></CardHeader>
            <CardContent className="space-y-1">
              {cands.map((c) => {
                const ev = c.interviews.find((i) => i.evaluatorId === me);
                const rc = s.data.declarations.some((d) => d.competitionId === compId && d.evaluatorId === me && d.candidateId === c.id && d.recused);
                return (
                  <button key={c.id} onClick={() => pick(c.id)} className={cn("flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm", c.id === cand?.id ? "bg-brand-50 ring-1 ring-brand/20 dark:bg-brand/15" : "hover:bg-muted")}>
                    <span><span className="block font-medium">{c.fullName}</span><span className="font-mono text-[11px] text-muted-foreground">{c.id}</span></span>
                    {rc ? <Badge variant="teal">{t("chetlashgan")}</Badge> : ev ? <span className="flex items-center gap-1 text-xs tabular-nums text-teal-700 dark:text-teal-300"><CheckCircle2 className="h-3.5 w-3.5" />{ev.score}</span> : <Badge variant="neutral">{t("kutilmoqda")}</Badge>}
                  </button>
                );
              })}
            </CardContent>
          </Card>

          <div className="min-w-0 space-y-6">
            {cand && (
              <Card>
                <CardHeader>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <CardTitle>{cand.fullName} <span className="font-mono text-xs font-normal text-muted-foreground">{cand.id}</span></CardTitle>
                    {comp.finalized && <Badge variant="navy"><Lock className="h-3 w-3" />{t("Yakunlangan")}</Badge>}
                  </div>
                  <CardDescription>{t("Yozma test")}: {cand.test ?? "—"}{comp.weights.practical > 0 && <> · {t("Amaliy topshiriq")}: {cand.practical ?? "—"}</>}{cand.testMeta?.durationSec != null && <> · {cand.testMeta.durationSec} {t("soniya")}</>}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {recused ? <p className="rounded-xl border border-teal-600/30 bg-teal-50 p-3 text-sm dark:bg-teal-500/10">{t("Siz ushbu nomzod bo‘yicha manfaatlar to‘qnashuvini e'lon qilib, baholashdan chetlashgansiz.")}</p> : (
                    <>
                      {crit.map((c, i) => (
                        <div key={c.name}>
                          <div className="mb-1 flex justify-between text-sm"><span>{t(c.name)} <span className="text-xs text-muted-foreground">({c.weight}%)</span></span><span className="font-semibold tabular-nums">{cur[i]}</span></div>
                          <input type="range" min={0} max={100} value={cur[i]} onChange={(e) => { const n = [...cur]; n[i] = Number(e.target.value); setScores(n); }} className="w-full accent-brand" aria-label={t(c.name)} />
                        </div>
                      ))}
                      <div className="flex items-center justify-between rounded-xl bg-muted/60 p-3 text-sm"><span>{t("Suhbat bahosi (vaznli)")}</span><span className="text-xl font-semibold tabular-nums">{criteriaWeightedScore(cur, crit.map((c) => c.weight))}</span></div>
                      <div><Label>{t("Yozma asoslash (majburiy)")}</Label><Textarea value={comment} maxLength={1000} onChange={(e) => setComment(e.target.value)} placeholder={mine?.comment || t("Baholash asoslarini aniq yozing")} /></div>
                      {comp.finalized && mine && (
                        <div className="rounded-xl border border-amber-500/40 bg-amber-50 p-3 dark:bg-amber-500/10">
                          <p className="text-sm text-amber-900 dark:text-amber-200">{t("Baholash yakunlangan. Yashirin o‘zgartirish mumkin emas: o‘zgarish oldingi va yangi qiymat, sabab va muallif bilan audit jurnaliga yoziladi hamda R3 indikatorini ishga tushiradi.")}</p>
                          <Input className="mt-2" placeholder={t("O‘zgartirish asosi (kamida 10 belgi)")} value={reason} onChange={(e) => setReason(e.target.value)} />
                        </div>
                      )}
                      <Button onClick={submit}>{t(mine ? "Bahoni yangilash" : "Bahoni saqlash")}</Button>
                    </>
                  )}
                </CardContent>
              </Card>
            )}

            <div className="grid gap-6 xl:grid-cols-2">
              <Card>
                <CardHeader><CardTitle className="flex items-center gap-2"><Scale className="h-4 w-4" />{t("Manfaatlar to‘qnashuvini e'lon qilish")}</CardTitle><CardDescription>{t("Nomzod bilan qarindoshlik, ish yoki moliyaviy munosabat bo‘lsa, baholashdan oldin e'lon qiling.")}</CardDescription></CardHeader>
                <CardContent className="space-y-3">
                  <Select className="w-full" value={coi.candidateId} onChange={(e) => setCoi({ ...coi, candidateId: e.target.value })}><option value="">{t("Nomzodni tanlang")}</option>{cands.map((c) => <option key={c.id} value={c.id}>{c.id} — {c.fullName}</option>)}</Select>
                  <Input placeholder={t("Munosabat turi")} value={coi.relation} maxLength={200} onChange={(e) => setCoi({ ...coi, relation: e.target.value })} />
                  <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={coi.recused} onChange={(e) => setCoi({ ...coi, recused: e.target.checked })} />{t("Ushbu nomzodni baholashdan chetlashaman")}</label>
                  <Button variant="outline" disabled={!coi.candidateId} onClick={() => { const r = s.declareCOI({ evaluatorId: me, competitionId: compId, candidateId: coi.candidateId, relation: coi.relation, description: "A'zo tomonidan e'lon qilingan", recused: coi.recused }); toast.show(t(r.ok ? r.message ?? "" : r.error), r.ok ? "ok" : "err"); if (r.ok) setCoi({ candidateId: "", relation: "", recused: true }); }}>{t("E'lon qilish")}</Button>
                </CardContent>
              </Card>
              <Card>
                <CardHeader><CardTitle className="flex items-center gap-2"><Lock className="h-4 w-4" />{t("Baholashni yakunlash")}</CardTitle><CardDescription>{t("Faqat komissiya raisi barcha baholar kiritilgach yakunlaydi.")}</CardDescription></CardHeader>
                <CardContent className="space-y-3 text-sm">
                  {comp.finalized ? <p className="text-teal-700 dark:text-teal-300">{t("Yakunlangan")}: {fmtDateTime(comp.finalizedAt ?? "")}</p> : isChair ? (
                    <Button variant="teal" onClick={() => { const r = s.finalize(comp.id); toast.show(t(r.ok ? r.message ?? "" : r.error), r.ok ? "ok" : "err"); }}><Lock className="h-4 w-4" />{t("Yakunlash va qulflash")}</Button>
                  ) : <p className="text-muted-foreground">{t("Siz komissiya raisi emassiz.")}</p>}
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader><CardTitle className="flex items-center gap-2"><History className="h-4 w-4" />{t("Mening baholash tarixim")}</CardTitle></CardHeader>
              <CardContent>
                <Table>
                  <thead><tr><Th>{t("Vaqt")}</Th><Th>{t("Amal")}</Th><Th>{t("Obyekt")}</Th><Th>{t("Qiymat")}</Th><Th>{t("Sabab")}</Th></tr></thead>
                  <tbody>{history.map((h) => <tr key={h.id}><Td className="font-mono text-xs">{fmtDateTime(h.ts)}</Td><Td><Badge variant="neutral">{t(ACTION_LABEL[h.action])}</Badge></Td><Td className="font-mono text-xs">{h.competitionId} {h.candidateId}</Td><Td className="text-sm">{h.oldValue && <><span className="line-through text-muted-foreground">{h.oldValue}</span> → </>}{h.newValue}</Td><Td className="text-xs">{h.reason}</Td></tr>)}</tbody>
                </Table>
              </CardContent>
            </Card>
          </div>
        </div>
      )}
      {toast.node}
    </div>
  );
}
