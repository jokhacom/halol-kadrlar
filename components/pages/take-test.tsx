"use client";
import { AlertTriangle, ArrowLeft, CheckCircle2, PlayCircle, Timer } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { PageHeader } from "@/components/app-shell";
import { Badge, Button, Card, CardContent, CardDescription, CardHeader, CardTitle, useToast } from "@/components/ui/primitives";
import { useI18n } from "@/lib/i18n";
import { Link, useQuery } from "@/lib/nav";
import { useStore } from "@/lib/store";
import { DEFAULT_TEST_TIME_LIMIT_SEC, TEST_QUESTIONS } from "@/lib/test-bank";
import { cn } from "@/lib/utils";

/** Candidate: built-in timed multiple-choice test for a live competition. */
export default function TakeTestPage() {
  const s = useStore();
  const { t } = useI18n();
  const toast = useToast();
  const cid = useQuery().get("cid") ?? "";
  const cand = s.myCandidates.find((c) => c.id === cid);
  const comp = s.data.competitions.find((c) => c.id === cand?.competitionId);
  const meta = cand?.testMeta;
  const started = !!meta && !meta.finishedAt;
  const limit = meta?.timeLimitSec ?? comp?.testTimeLimitSec ?? DEFAULT_TEST_TIME_LIMIT_SEC;

  const [answers, setAnswers] = useState<(number | null)[]>(() => TEST_QUESTIONS.map(() => null));
  const [left, setLeft] = useState(limit);
  const switches = useRef(0);
  const [switchCount, setSwitchCount] = useState(0);
  const submitted = useRef(false);

  const submit = useCallback((timedOut: boolean) => {
    if (!cand || submitted.current) return;
    submitted.current = true;
    const r = s.submitTest(cand.id, answers, switches.current, timedOut);
    toast.show(t(r.ok ? r.message ?? "" : r.error), r.ok ? "ok" : "err");
    if (!r.ok) submitted.current = false;
  }, [cand, answers, s, t, toast]);

  // Countdown from the recorded start time (survives page reloads)
  useEffect(() => {
    if (!started || !meta) return;
    const tick = () => {
      const remaining = Math.max(0, limit - Math.floor((Date.now() - new Date(meta.startedAt).getTime()) / 1000));
      setLeft(remaining);
      if (remaining <= 0) submit(true);
    };
    tick();
    const id = setInterval(tick, 500);
    return () => clearInterval(id);
  }, [started, meta, limit, submit]);

  // Leaving the test window is recorded (feeds risk rule R6.2)
  useEffect(() => {
    if (!started) return;
    const onVis = () => {
      if (document.visibilityState === "hidden") { switches.current += 1; setSwitchCount(switches.current); }
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [started]);

  const back = <Link href="/mening-arizalarim" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" />{t("Mening arizalarim")}</Link>;
  if (!cand || !comp) return <div className="space-y-4">{back}<Card className="p-8 text-center text-sm">{t("Ariza topilmadi")}</Card></div>;

  if (meta?.finishedAt) {
    return (
      <div className="space-y-6">
        {back}
        <Card className="p-8 text-center">
          <CheckCircle2 className="mx-auto h-10 w-10 text-teal-600" />
          <h1 className="mt-3 text-xl font-semibold">{t("Test topshirildi")}</h1>
          <p className="mt-2 text-4xl font-semibold tabular-nums text-brand">{cand.test}<span className="text-lg text-muted-foreground">/100</span></p>
          <p className="mt-2 text-sm text-muted-foreground">{meta.correct}/{meta.total} {t("to‘g‘ri")} · {meta.durationSec} {t("soniya")} · {t("oynadan chiqish")}: {meta.tabSwitches ?? 0}{meta.timedOut ? ` · ${t("vaqt tugadi")}` : ""}</p>
          <p className="mt-4 text-sm">{t("Natija avtomatik hisoblandi va audit jurnaliga yozildi. Keyingi bosqich — komissiya suhbati.")}</p>
        </Card>
        {toast.node}
      </div>
    );
  }

  if (!started) {
    return (
      <div className="space-y-6">
        {back}
        <PageHeader title="Onlayn test" subtitle={`${comp.code} · ${comp.title}`} icon={Timer} />
        <Card>
          <CardHeader><CardTitle>{t("Test qoidalari")}</CardTitle><CardDescription>{t("Diqqat bilan o‘qing")}</CardDescription></CardHeader>
          <CardContent className="space-y-3 text-sm">
            <ul className="list-disc space-y-1 pl-5">
              <li>{TEST_QUESTIONS.length} {t("ta savol, har biri 10 ball. Bitta to‘g‘ri javob.")}</li>
              <li>{t("Vaqt")}: {Math.round(limit / 60)} {t("daqiqa. Vaqt tugaganda test avtomatik topshiriladi.")}</li>
              <li>{t("Test faqat bir marta topshiriladi. Boshlash vaqti audit jurnaliga yoziladi.")}</li>
              <li>{t("Test oynasidan chiqish (boshqa oyna yoki ilovaga o‘tish) qayd etiladi va xavf tahliliga tushadi.")}</li>
            </ul>
            <Button onClick={() => { const r = s.startTest(cand.id); if (!r.ok) toast.show(t(r.error), "err"); }}><PlayCircle className="h-4 w-4" />{t("Testni boshlash")}</Button>
          </CardContent>
        </Card>
        {toast.node}
      </div>
    );
  }

  const answered = answers.filter((a) => a != null).length;
  const mm = String(Math.floor(left / 60)).padStart(2, "0");
  const ss = String(left % 60).padStart(2, "0");
  return (
    <div className="space-y-5">
      <div className="sticky top-14 z-20 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-background/95 px-4 py-3 shadow-sm backdrop-blur">
        <div className="min-w-0"><p className="font-mono text-xs text-brand">{comp.code} · {cand.id}</p><p className="text-sm font-medium">{t("Javob berildi")}: {answered}/{TEST_QUESTIONS.length}</p></div>
        <div className="flex items-center gap-3">
          {switchCount > 0 && <Badge variant="amber"><AlertTriangle className="h-3 w-3" />{t("oynadan chiqish")}: {switchCount}</Badge>}
          <span className={cn("rounded-lg px-3 py-1.5 font-mono text-lg font-semibold tabular-nums", left < 60 ? "bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-300" : "bg-muted")}>{mm}:{ss}</span>
        </div>
      </div>
      {TEST_QUESTIONS.map((q, i) => (
        <Card key={i}>
          <CardContent className="space-y-3 p-5">
            <p className="text-sm font-medium"><span className="mr-2 font-mono text-brand">{i + 1}.</span>{q.q}</p>
            <div className="grid gap-2">
              {q.options.map((o, j) => (
                <label key={j} className={cn("flex cursor-pointer items-start gap-3 rounded-lg border px-3 py-2 text-sm transition", answers[i] === j ? "border-brand bg-brand-50 dark:bg-brand/15" : "border-border hover:bg-muted")}>
                  <input type="radio" name={`q${i}`} className="mt-0.5 accent-brand" checked={answers[i] === j} onChange={() => setAnswers(answers.map((a, k) => (k === i ? j : a)))} />
                  <span>{o}</span>
                </label>
              ))}
            </div>
          </CardContent>
        </Card>
      ))}
      <div className="flex flex-wrap items-center justify-end gap-3">
        {answered < TEST_QUESTIONS.length && <span className="text-xs text-muted-foreground">{TEST_QUESTIONS.length - answered} {t("ta savolga javob berilmagan")}</span>}
        <Button onClick={() => submit(false)}><CheckCircle2 className="h-4 w-4" />{t("Testni yakunlash")}</Button>
      </div>
      {toast.node}
    </div>
  );
}
