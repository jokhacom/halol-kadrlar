"use client";
import { Calculator, CheckCircle2, Circle, FileText, Info, Send, UserRound } from "lucide-react";
import { useState } from "react";
import { PageHeader } from "@/components/app-shell";
import { Badge, Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Textarea, useToast } from "@/components/ui/primitives";
import { useI18n } from "@/lib/i18n";
import { finalScore, rankCandidates } from "@/lib/scoring";
import { useStore } from "@/lib/store";
import type { AppealStatus } from "@/lib/types";
import { cn, fmtDate, fmtDateTime } from "@/lib/utils";

const FLOW: AppealStatus[] = ["Yuborildi", "Ko‘rib chiqilmoqda", "Qanoatlantirildi"];

export default function MyApplicationsPage() {
  const s = useStore();
  const { t } = useI18n();
  const toast = useToast();
  const [text, setText] = useState("");
  const cand = s.data.candidates.find((c) => c.id === s.user?.candidateId);
  if (!cand) return <Card className="p-8 text-center text-sm">{t("Ariza topilmadi")}</Card>;
  const comp = s.data.competitions.find((c) => c.id === cand.competitionId)!;
  const org = s.data.organizations.find((o) => o.id === comp.orgId);
  const b = finalScore(cand, comp);
  const ranked = rankCandidates(s.data.candidates.filter((c) => c.competitionId === comp.id), comp);
  const me = ranked.find((r) => r.candidate.id === cand.id)!;
  const open = cand.appeals.some((a) => a.status === "Yuborildi" || a.status === "Ko‘rib chiqilmoqda");

  return (
    <div className="space-y-6">
      <PageHeader title="Mening arizalarim" subtitle="Siz o‘z arizangiz, ballaringiz, e'lon qilingan mezonlar va yakuniy ball qanday hisoblanganini ko‘rasiz. Boshqa nomzodlarning shaxsiy ma'lumotlari ko‘rsatilmaydi." icon={UserRound} />
      <Card className="overflow-hidden">
        <div className="grid-bg bg-navy p-6 text-white">
          <p className="font-mono text-xs text-blue-200">{comp.code} · {cand.id}</p>
          <h2 className="mt-1 text-xl font-semibold">{comp.title}</h2>
          <p className="text-sm text-blue-100/80">{org?.name}</p>
          <div className="mt-4 flex flex-wrap gap-2"><Badge variant="navy" className="bg-white/10">{t(comp.stage)}</Badge>{comp.finalized && <Badge variant="navy" className="bg-white/10">{t("Natijalar e'lon qilingan")}</Badge>}</div>
        </div>
        <div className="grid divide-y divide-border sm:grid-cols-4 sm:divide-x sm:divide-y-0">
          {[["Yozma test", b.test], ["Amaliy topshiriq", b.practical], ["Suhbat (o‘rtacha)", b.interview], ["Yakuniy ball", b.total]].map(([l, v], i) => (
            <div key={String(l)} className="p-5"><div className="text-xs text-muted-foreground">{t(String(l))}</div><div className={cn("mt-1 text-3xl font-semibold tabular-nums", i === 3 && "text-brand")}>{v ?? "—"}</div></div>
          ))}
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><Calculator className="h-4 w-4" />{t("Yakuniy ball qanday hisoblandi")}</CardTitle></CardHeader>
          <CardContent className="space-y-3 text-sm">
            {[["Yozma test", b.test, comp.weights.test, b.testPart], ["Amaliy topshiriq", b.practical, comp.weights.practical, b.practicalPart], ["Suhbat (o‘rtacha)", b.interview, comp.weights.interview, b.interviewPart]].map(([l, v, w, p]) => (
              <div key={String(l)} className="flex items-center justify-between rounded-lg bg-muted/50 px-3 py-2"><span>{t(String(l))}</span><span className="font-mono tabular-nums">{v ?? "—"} × {w}% = <b>{p}</b></span></div>
            ))}
            <div className="flex items-center justify-between border-t border-border px-3 pt-3 text-base"><span className="font-semibold">{t("Yakuniy ball")}</span><span className="font-mono font-semibold tabular-nums">{b.total ?? "—"}</span></div>
            <p className="text-muted-foreground">{t("Reytingdagi o‘rningiz")}: <b className="text-foreground">{me.rank}</b> / {ranked.length} · {t("Bo‘sh o‘rinlar")}: {comp.vacancies}</p>
            <div>
              <p className="mb-1 text-xs font-semibold uppercase text-muted-foreground">{t("Komissiya a'zolarining suhbat baholari (anonim)")}</p>
              <div className="flex gap-2">{cand.interviews.map((iv, i) => <div key={i} className="rounded-lg border border-border px-3 py-2 text-center"><div className="text-[11px] text-muted-foreground">{t("A'zo")} {String.fromCharCode(65 + i)}</div><div className="font-semibold tabular-nums">{iv.score}</div></div>)}</div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><FileText className="h-4 w-4" />{t("E'lon qilingan baholash mezonlari")}</CardTitle><CardDescription>{t("Arizalar qabuli boshlanishidan oldin e'lon qilingan")} · {fmtDate(comp.applicationsOpenedAt)}</CardDescription></CardHeader>
          <CardContent className="space-y-2 text-sm">
            <p>{t("Yozma test")}: <b>{comp.weights.test}%</b> · {t("Amaliy topshiriq")}: <b>{comp.weights.practical}%</b> · {t("Suhbat")}: <b>{comp.weights.interview}%</b></p>
            <ul className="list-disc pl-5 text-muted-foreground">{comp.interviewCriteria.map((c) => <li key={c.name}>{t(c.name)} — {c.weight}%</li>)}</ul>
            <p className="flex items-start gap-2 rounded-lg bg-brand-50 p-3 text-xs dark:bg-brand/10"><Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand" />{t("Natija bilan rozi bo‘lmasangiz, apellyatsiya berishingiz mumkin. Apellyatsiya mustaqil ko‘rib chiqiladi va uning holatini shu yerda kuzatasiz.")}</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>{t("Apellyatsiyalar")}</CardTitle></CardHeader>
        <CardContent className="space-y-5">
          {cand.appeals.map((a) => {
            const idx = a.status === "Rad etildi" ? 2 : FLOW.indexOf(a.status);
            const steps = a.status === "Rad etildi" ? ["Yuborildi", "Ko‘rib chiqilmoqda", "Rad etildi"] : FLOW;
            return (
              <div key={a.id} className="rounded-xl border border-border p-4">
                <div className="flex flex-wrap items-center justify-between gap-2"><span className="font-mono text-xs">{a.id} · {fmtDateTime(a.submittedAt)}</span><Badge variant={a.status === "Qanoatlantirildi" ? "teal" : a.status === "Rad etildi" ? "neutral" : "amber"}>{t(a.status)}</Badge></div>
                <p className="mt-2 text-sm">{a.text}</p>
                <ol className="mt-4 flex items-center gap-2">
                  {steps.map((st, i) => (
                    <li key={st} className="flex flex-1 items-center gap-2">
                      {i <= idx ? <CheckCircle2 className="h-5 w-5 shrink-0 text-teal-600" /> : <Circle className="h-5 w-5 shrink-0 text-muted-foreground/40" />}
                      <span className={cn("text-xs", i <= idx ? "font-medium" : "text-muted-foreground")}>{t(st)}</span>
                      {i < steps.length - 1 && <span className={cn("h-px flex-1", i < idx ? "bg-teal-600" : "bg-border")} />}
                    </li>
                  ))}
                </ol>
                {a.response && <p className="mt-3 rounded-lg bg-muted p-3 text-sm"><b>{t("Javob")}:</b> {a.response}</p>}
              </div>
            );
          })}
          {open ? <p className="text-sm text-muted-foreground">{t("Ko‘rib chiqilayotgan apellyatsiyangiz bor. Yangi apellyatsiyani u yakunlangach yuborishingiz mumkin.")}</p> : (
            <div className="space-y-2">
              <Textarea placeholder={t("Apellyatsiya matni (20–2000 belgi)")} value={text} maxLength={2000} onChange={(e) => setText(e.target.value)} />
              <Button onClick={() => { const r = s.submitAppeal(cand.id, text); toast.show(t(r.ok ? r.message ?? "" : r.error), r.ok ? "ok" : "err"); if (r.ok) setText(""); }}><Send className="h-4 w-4" />{t("Apellyatsiya yuborish")}</Button>
            </div>
          )}
        </CardContent>
      </Card>
      {toast.node}
    </div>
  );
}
