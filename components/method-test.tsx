"use client";
import { ArrowRight, Clock, EyeOff } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Button, Card, Progress } from "@/components/ui/primitives";
import { useI18n } from "@/lib/i18n";
import { drawSequence, isVisible, LIKERT, optionOrder, OVERCLAIM_SCALE, type Item, type ItemResponse, type MethodResponses, type Methodology, type Txt } from "@/lib/methodology";
import { cn } from "@/lib/utils";

export function useTx() {
  const { lang } = useI18n();
  return (x: Txt) => (lang === "ru" ? x.ru || x.uz : x.uz || x.ru);
}
export function useL() {
  const { lang } = useI18n();
  return (uz: string, ru: string) => (lang === "ru" ? ru : uz);
}

/**
 * Candidate-facing runner for a methodology: personal random sequence, no going back,
 * per-item timing, optional per-item time limits, branching and tab-switch counting.
 */
export function MethodTest({ methodology: m, seed, onDone }: { methodology: Methodology; seed: number; onDone: (r: MethodResponses) => void }) {
  const L = useL();
  const sequence = useMemo(() => drawSequence(m, seed), [m, seed]);
  const items = useMemo(() => new Map(m.items.map((i) => [i.id, i])), [m]);
  const [responses, setResponses] = useState<Record<string, ItemResponse>>({});
  const [pos, setPos] = useState(0);
  const tabs = useRef(0);
  const shownAt = useRef(Date.now());

  useEffect(() => {
    const f = () => { if (document.visibilityState === "hidden") tabs.current++; };
    document.addEventListener("visibilitychange", f);
    return () => document.removeEventListener("visibilitychange", f);
  }, []);

  // skip items hidden by branching
  const nextVisible = (from: number, resp: Record<string, ItemResponse>) => {
    let p = from;
    while (p < sequence.length && !isVisible(items.get(sequence[p])!, resp)) p++;
    return p;
  };
  const current = pos < sequence.length ? items.get(sequence[pos]) : undefined;
  const remaining = sequence.slice(pos).filter((id) => !items.get(id)?.showIf).length;
  const total = pos + remaining;

  useEffect(() => { shownAt.current = Date.now(); window.scrollTo({ top: 0 }); }, [pos]);

  function answer(v: ItemResponse["v"]) {
    if (!current) return;
    const next = { ...responses, [current.id]: { v, ms: Date.now() - shownAt.current } };
    setResponses(next);
    const np = nextVisible(pos + 1, next);
    if (np >= sequence.length) onDone({ methodId: m.id, seed, sequence, responses: next, tabSwitches: tabs.current });
    else setPos(np);
  }

  if (!current) return null;
  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>{L("Savol", "Вопрос")} {pos + 1} / {total}</span>
          <span className="flex items-center gap-1 text-xs"><EyeOff className="h-3.5 w-3.5" />{L("Orqaga qaytib bo‘lmaydi — birinchi fikringizga ishoning", "Вернуться назад нельзя — доверяйте первому впечатлению")}</span>
        </div>
        <Progress value={(100 * pos) / Math.max(1, total)} />
      </div>
      <ItemView key={current.id} item={current} m={m} seed={seed} onAnswer={answer} />
    </div>
  );
}

function ItemView({ item, m, seed, onAnswer }: { item: Item; m: Methodology; seed: number; onAnswer: (v: ItemResponse["v"]) => void }) {
  const tx = useTx();
  const L = useL();
  const [left, setLeft] = useState(item.timeLimitSec ?? 0);
  const done = useRef(false);
  const submit = (v: ItemResponse["v"]) => { if (done.current) return; done.current = true; onAnswer(v); };
  useEffect(() => {
    if (!item.timeLimitSec) return;
    const id = setInterval(() => setLeft((s) => { if (s <= 1) { clearInterval(id); submit(null); return 0; } return s - 1; }), 1000);
    return () => clearInterval(id);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const order = optionOrder(m, item, seed);

  const timer = item.timeLimitSec ? <span className={cn("flex items-center gap-1 text-sm tabular-nums", left <= 5 ? "text-red-600" : "text-muted-foreground")}><Clock className="h-3.5 w-3.5" />{left} {L("son.", "сек")}</span> : null;
  const head = (hint: string) => <div className="flex items-center justify-between gap-2"><p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{hint}</p>{timer}</div>;
  const scale = (labels: Txt[], from: number) => (
    <div className={cn("grid gap-2", labels.length === 5 ? "sm:grid-cols-5" : "sm:grid-cols-4")}>
      {labels.map((lab, k) => (
        <button key={k} onClick={() => submit(k + from)} className="rounded-xl border border-border px-3 py-3 text-sm transition hover:border-brand hover:bg-brand-50 dark:hover:bg-brand/15">{tx(lab)}</button>
      ))}
    </div>
  );

  switch (item.kind) {
    case "likert": case "attention":
      return <Card className="space-y-5 p-6">{head(L("Qanchalik qo‘shilasiz?", "Насколько вы согласны?"))}<p className="text-lg font-medium">{tx(item.text)}</p>{scale(LIKERT, 1)}</Card>;
    case "lie":
      return (
        <Card className="space-y-5 p-6">{head(L("Bu siz haqingizdami?", "Это про вас?"))}<p className="text-lg font-medium">{tx(item.text)}</p>
          <div className="grid gap-2 sm:grid-cols-2">
            <button onClick={() => submit(1)} className="rounded-xl border border-border px-4 py-3 transition hover:border-brand hover:bg-brand-50 dark:hover:bg-brand/15">{L("Ha, bu men haqimda", "Да, это про меня")}</button>
            <button onClick={() => submit(0)} className="rounded-xl border border-border px-4 py-3 transition hover:border-brand hover:bg-brand-50 dark:hover:bg-brand/15">{L("Yo‘q", "Нет")}</button>
          </div>
        </Card>
      );
    case "overclaim":
      return <Card className="space-y-5 p-6">{head(L("Buni qanchalik yaxshi bilasiz?", "Насколько хорошо вы это знаете?"))}<p className="text-lg font-medium">{tx(item.text)}</p>{scale(OVERCLAIM_SCALE, 0)}</Card>;
    case "forced":
      return (
        <Card className="space-y-5 p-6">{head(L("Qaysi biri sizga ko‘proq mos?", "Что больше про вас?"))}
          <p className="text-sm text-muted-foreground">{L("Ikkalasi ham to‘g‘ri bo‘lishi mumkin — sizga ko‘proq mosini tanlang.", "Оба утверждения могут быть верны — выберите то, что ближе именно вам.")}</p>
          <div className="grid gap-3 sm:grid-cols-2">
            {order.map((k) => { const o = k === 0 ? item.a : item.b; return <button key={k} onClick={() => submit(k)} className="rounded-xl border border-border p-5 text-left text-base font-medium transition hover:border-brand hover:bg-brand-50 dark:hover:bg-brand/15">{tx(o.text)}</button>; })}
          </div>
        </Card>
      );
    case "estimate": return <EstimateView item={item} head={head(L("Sizning bahoingiz", "Ваша оценка"))} onAnswer={submit} />;
    case "sjt": return <SjtView item={item} order={order} head={head(item.mode === "mostLeast" ? L("Vaziyat", "Ситуация") : L("Davomi", "Продолжение"))} onAnswer={submit} />;
  }
}

function EstimateView({ item, head, onAnswer }: { item: Extract<Item, { kind: "estimate" }>; head: React.ReactNode; onAnswer: (v: number) => void }) {
  const tx = useTx();
  const L = useL();
  const [v, setV] = useState(50);
  const [touched, setTouched] = useState(false);
  return (
    <Card className="space-y-5 p-6">{head}<p className="text-lg font-medium">{tx(item.text)}</p>
      <div className="flex items-center gap-4">
        <input type="range" min={0} max={100} value={v} onChange={(e) => { setV(+e.target.value); setTouched(true); }} className="flex-1 accent-brand" aria-label="%" />
        <span className="w-16 text-right text-2xl font-semibold tabular-nums">{v}%</span>
      </div>
      <Button disabled={!touched} onClick={() => onAnswer(v)}>{L("Keyingi", "Далее")}<ArrowRight className="h-4 w-4" /></Button>
    </Card>
  );
}

function SjtView({ item, order, head, onAnswer }: { item: Extract<Item, { kind: "sjt" }>; order: number[]; head: React.ReactNode; onAnswer: (v: number | [number, number]) => void }) {
  const tx = useTx();
  const L = useL();
  const [most, setMost] = useState<number | null>(null);
  const [least, setLeast] = useState<number | null>(null);
  if (item.mode === "single") {
    return (
      <Card className="space-y-4 p-6">{head}<p className="text-lg font-medium">{tx(item.text)}</p>
        <div className="grid gap-2">{order.map((k) => <button key={k} onClick={() => onAnswer(k)} className="rounded-xl border border-border px-4 py-3 text-left transition hover:border-brand hover:bg-brand-50 dark:hover:bg-brand/15">{tx(item.options[k].text)}</button>)}</div>
      </Card>
    );
  }
  return (
    <Card className="space-y-4 p-6">{head}<p className="text-lg font-medium">{tx(item.text)}</p>
      <p className="text-sm text-muted-foreground">{L("Hech biri ideal emas. Qaysi birini ENG EHTIMOL va qaysi birini ENG KAM ehtimol bilan qilasiz?", "Идеального варианта нет. Что вы сделаете СКОРЕЕ ВСЕГО, а что — МЕНЬШЕ ВСЕГО?")}</p>
      <div className="overflow-hidden rounded-xl border border-border">
        <div className="grid grid-cols-[1fr_auto_auto] items-center gap-x-2 bg-muted/60 px-4 py-2 text-xs font-semibold text-muted-foreground"><span /><span className="w-24 text-center">{L("Eng ehtimol", "Скорее всего")}</span><span className="w-24 text-center">{L("Eng kam", "Меньше всего")}</span></div>
        {order.map((k) => (
          <div key={k} className="grid grid-cols-[1fr_auto_auto] items-center gap-x-2 border-t border-border px-4 py-3">
            <span className="text-sm">{tx(item.options[k].text)}</span>
            <span className="grid w-24 place-items-center"><input type="radio" className="h-4 w-4 accent-teal-600" aria-label="most" checked={most === k} onChange={() => { setMost(k); if (least === k) setLeast(null); }} /></span>
            <span className="grid w-24 place-items-center"><input type="radio" className="h-4 w-4 accent-red-600" aria-label="least" checked={least === k} onChange={() => { setLeast(k); if (most === k) setMost(null); }} /></span>
          </div>
        ))}
      </div>
      <Button disabled={most == null || least == null} onClick={() => onAnswer([most!, least!])}>{L("Keyingi", "Далее")}<ArrowRight className="h-4 w-4" /></Button>
    </Card>
  );
}
