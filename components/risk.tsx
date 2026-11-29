"use client";
import { AlertOctagon, AlertTriangle, CheckCircle2, Info, ShieldAlert, ShieldCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { levelLabel, levelOf, RULE_META, type Indicator, type RiskLevel, type RiskResult } from "@/lib/risk";
import { useI18n } from "@/lib/i18n";
import type { CaseStatus } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Badge, Progress } from "./ui/primitives";

export const LEVEL_COLOR: Record<RiskLevel, string> = { past: "#0d9488", orta: "#fab219", yuqori: "#ec835a", kritik: "#d03b3b" };
const LEVEL_VARIANT: Record<RiskLevel, "teal" | "amber" | "orange" | "red"> = { past: "teal", orta: "amber", yuqori: "orange", kritik: "red" };
const LEVEL_ICON: Record<RiskLevel, typeof ShieldCheck> = { past: ShieldCheck, orta: AlertTriangle, yuqori: ShieldAlert, kritik: AlertOctagon };

export function RiskBadge({ score, level, className }: { score?: number; level?: RiskLevel; className?: string }) {
  const { t } = useI18n();
  const l = level ?? levelOf(score ?? 0);
  const Icon = LEVEL_ICON[l];
  return (
    <Badge variant={LEVEL_VARIANT[l]} className={className}>
      <Icon className="h-3 w-3" />
      {score != null && <span className="tabular-nums font-semibold">{score}</span>}
      {t(levelLabel(l))}
    </Badge>
  );
}

const STATUS_VARIANT: Record<CaseStatus, "default" | "neutral" | "teal" | "amber" | "orange" | "red" | "navy"> = {
  Yangi: "default",
  Tekshirilmoqda: "amber",
  "Izoh so‘ralgan": "orange",
  "Xavf tasdiqlanmadi": "teal",
  "Qo‘shimcha tekshiruvga yuborildi": "red",
  Yakunlandi: "navy",
};
export function StatusBadge({ status }: { status: CaseStatus }) {
  const { t } = useI18n();
  return <Badge variant={STATUS_VARIANT[status]}>{t(status)}</Badge>;
}

export function useCountUp(target: number, ms = 900) {
  const [v, setV] = useState(0);
  useEffect(() => {
    let raf = 0;
    const start = performance.now();
    const from = 0;
    const step = (now: number) => {
      const p = Math.min(1, (now - start) / ms);
      const e = 1 - Math.pow(1 - p, 3);
      setV(Math.round(from + (target - from) * e));
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, ms]);
  return v;
}

export function RiskGauge({ score, size = 168, animate = true }: { score: number; size?: number; animate?: boolean }) {
  const { t } = useI18n();
  const shown = useCountUp(score, animate ? 1000 : 1);
  const level = levelOf(shown);
  const r = 70, c = Math.PI * r;
  return (
    <div className="relative" style={{ width: size, height: size * 0.62 }}>
      <svg viewBox="0 0 180 104" className="h-full w-full" role="img" aria-label={`Xavf bahosi ${score}`}>
        <path d="M20 94 A70 70 0 0 1 160 94" fill="none" stroke="currentColor" className="text-muted" strokeWidth="14" strokeLinecap="round" />
        <path d="M20 94 A70 70 0 0 1 160 94" fill="none" stroke={LEVEL_COLOR[level]} strokeWidth="14" strokeLinecap="round" strokeDasharray={`${(shown / 100) * c} ${c}`} style={{ transition: "stroke .3s" }} />
        {[30, 60, 80].map((m) => {
          const a = Math.PI * (1 - m / 100);
          return <line key={m} x1={90 + Math.cos(a) * 58} y1={94 - Math.sin(a) * 58} x2={90 + Math.cos(a) * 82} y2={94 - Math.sin(a) * 82} stroke="currentColor" className="text-background" strokeWidth="2.5" />;
        })}
      </svg>
      <div className="absolute inset-x-0 bottom-0 flex flex-col items-center">
        <span className="text-4xl font-semibold tabular-nums tracking-tight">{shown}</span>
        <span className="text-xs font-medium" style={{ color: LEVEL_COLOR[level] }}>{t(levelLabel(level))}</span>
      </div>
    </div>
  );
}

export function IndicatorCard({ ind, defaultOpen = false, index = 0 }: { ind: Indicator; defaultOpen?: boolean; index?: number }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(defaultOpen);
  const l = levelOf(ind.points);
  return (
    <div className={cn("animate-fade-in rounded-xl border bg-card transition", ind.informational ? "border-teal-600/30" : "border-border")} style={{ animationDelay: `${index * 90}ms` }}>
      <button onClick={() => setOpen(!open)} className="flex w-full items-start gap-3 p-3.5 text-left">
        <div className="mt-0.5 h-8 w-1 shrink-0 rounded-full" style={{ background: ind.informational ? "#0d9488" : LEVEL_COLOR[l] }} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[11px] text-muted-foreground">{ind.code}</span>
            <span className="text-sm font-semibold">{t(ind.title)}</span>
          </div>
          <p className="mt-0.5 text-sm text-muted-foreground">{t(ind.message)}</p>
        </div>
        <div className="text-right">
          {ind.informational ? <Badge variant="teal"><CheckCircle2 className="h-3 w-3" />0</Badge> : <span className="text-sm font-semibold tabular-nums">+{ind.points}</span>}
          <div className="text-[10px] text-muted-foreground">{t(ind.stage)}</div>
        </div>
      </button>
      {open && (
        <div className="border-t border-border px-4 py-3 pl-8">
          <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{t("Tasdiqlovchi dalillar")}</p>
          <ul className="space-y-1 text-sm">
            {ind.evidence.map((e, i) => (
              <li key={i} className="flex gap-2"><span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-muted-foreground" /><span>{e}</span></li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export function RiskExplanation({ result, status, compact }: { result: RiskResult; status?: React.ReactNode; compact?: boolean }) {
  const { t } = useI18n();
  const active = result.indicators;
  return (
    <div className="space-y-4">
      <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-end">
        <RiskGauge score={result.score} />
        <div className="flex-1 space-y-2 text-sm">
          <div className="flex items-center justify-between gap-2"><span className="text-muted-foreground">{t("Ishonchlilik darajasi")}</span><span className="font-semibold tabular-nums">{Math.round(result.confidence * 100)}%</span></div>
          <Progress value={result.confidence * 100} barClass="bg-teal-600" />
          {status && <div className="flex items-center justify-between gap-2 pt-1"><span className="text-muted-foreground">{t("Tekshiruv holati")}</span>{status}</div>}
        </div>
      </div>
      <div>
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t("Ishga tushgan indikatorlar")} ({active.filter((i) => !i.informational).length})</p>
        {active.length ? (
          <div className="space-y-2">{active.map((i, k) => <IndicatorCard key={`${i.code}-${i.candidateId}-${k}`} ind={i} index={k} defaultOpen={!compact && k === 0} />)}</div>
        ) : (
          <div className="flex items-center gap-2 rounded-xl border border-teal-600/30 bg-teal-50 p-3 text-sm text-teal-800 dark:bg-teal-500/10 dark:text-teal-300"><ShieldCheck className="h-4 w-4" />{t("Hech qanday xavf indikatori ishga tushmadi.")}</div>
        )}
      </div>
      <div className="rounded-xl bg-muted/60 p-3 font-mono text-[11px] text-muted-foreground"><span className="font-sans font-semibold">{t("Hisoblash formulasi")}:</span> {result.formula}</div>
      <div className="grid gap-3 md:grid-cols-2">
        <div className="rounded-xl border border-border p-3">
          <p className="mb-1 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground"><ShieldAlert className="h-3.5 w-3.5" />{t("Tavsiya etilgan harakat")}</p>
          <p className="text-sm">{t(result.recommendation)}</p>
        </div>
        <div className="rounded-xl border border-border p-3">
          <p className="mb-1 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground"><Info className="h-3.5 w-3.5" />{t("Ishonchlilik va ma'lumot cheklovlari")}</p>
          <ul className="list-disc space-y-0.5 pl-4 text-xs text-muted-foreground">{result.limitations.slice(0, compact ? 3 : 8).map((l) => <li key={l}>{t(l)}</li>)}</ul>
        </div>
      </div>
      <Disclaimer />
    </div>
  );
}

export function Disclaimer() {
  const { t } = useI18n();
  return (
    <p className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-50 p-3 text-xs text-amber-900 dark:bg-amber-500/10 dark:text-amber-200">
      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
      {t("Xavf bahosi korrupsiya isboti emas. Tizim hech kimni avtomatik ayblamaydi, rad etmaydi yoki diskvalifikatsiya qilmaydi — yakuniy qaror faqat vakolatli shaxs tomonidan qabul qilinadi.")}
    </p>
  );
}

export const ruleTitle = (r: keyof typeof RULE_META) => RULE_META[r].title;
