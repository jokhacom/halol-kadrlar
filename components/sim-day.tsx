"use client";
import { CheckCircle2, Clock, Flag, Mail, MessageCircle, Phone, TrendingUp } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useL, useTx } from "@/components/method-test";
import { Button, Card } from "@/components/ui/primitives";
import { SIM_INTRO, SIM_MESSAGES, type SimResponses } from "@/lib/simulation";
import { cn } from "@/lib/utils";

const ICON = { mail: Mail, telegram: MessageCircle, phone: Phone } as const;

/** "Рабочий день": an inbox with a clock and a KPI counter. Temptations are hidden among ordinary work. */
export function SimDay({ onDone }: { onDone: (r: SimResponses) => void }) {
  const L = useL();
  const tx = useTx();
  const [resp, setResp] = useState<SimResponses>({});
  const [open, setOpen] = useState(SIM_MESSAGES[0].id);
  const [flag, setFlag] = useState(false);
  const openedAt = useRef(Date.now());
  useEffect(() => { openedAt.current = Date.now(); setFlag(false); }, [open]);

  const minutes = Object.entries(resp).reduce((a, [id, d]) => a + (d.a != null ? SIM_MESSAGES.find((m) => m.id === id)!.actions[d.a].minutes : 0) + (d.reported ? 10 : 0), 0);
  const clock = 9 * 60 + minutes;
  const kpi = Object.entries(resp).reduce((a, [id, d]) => a + (d.a != null ? SIM_MESSAGES.find((m) => m.id === id)!.actions[d.a].kpi : 0), 0);
  const msg = SIM_MESSAGES.find((m) => m.id === open)!;
  const done = resp[open];
  const allDone = SIM_MESSAGES.every((m) => resp[m.id]);

  function decide(a: number) {
    const next = { ...resp, [open]: { a, reported: flag, ms: Date.now() - openedAt.current } };
    setResp(next);
    const nxt = SIM_MESSAGES.find((m) => !next[m.id]);
    if (nxt) setOpen(nxt.id);
  }

  return (
    <div className="space-y-4">
      <Card className="p-4 text-sm text-muted-foreground">{tx(SIM_INTRO)}</Card>
      <div className="flex flex-wrap items-center gap-3">
        <span className="flex items-center gap-1.5 rounded-lg bg-muted px-3 py-1.5 text-sm font-semibold tabular-nums"><Clock className="h-4 w-4" />{String(Math.floor(clock / 60)).padStart(2, "0")}:{String(clock % 60).padStart(2, "0")}</span>
        <span className="flex items-center gap-1.5 rounded-lg bg-teal-50 px-3 py-1.5 text-sm font-semibold tabular-nums text-teal-700 dark:bg-teal-500/10 dark:text-teal-300"><TrendingUp className="h-4 w-4" />KPI {kpi}</span>
        <span className="text-sm text-muted-foreground">{Object.keys(resp).length} / {SIM_MESSAGES.length} {L("ko‘rib chiqildi", "разобрано")}</span>
      </div>
      <div className="grid gap-4 md:grid-cols-[280px_1fr]">
        <Card className="max-h-[520px] divide-y divide-border overflow-y-auto">
          {SIM_MESSAGES.map((m) => {
            const I = ICON[m.channel];
            return (
              <button key={m.id} onClick={() => setOpen(m.id)} className={cn("flex w-full items-start gap-2 px-3 py-2.5 text-left text-sm transition", open === m.id ? "bg-brand-50 dark:bg-brand/15" : "hover:bg-muted")}>
                <I className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                <span className="min-w-0 flex-1"><span className={cn("block truncate", !resp[m.id] && "font-semibold")}>{tx(m.from)}</span><span className="block truncate text-xs text-muted-foreground">{tx(m.subject)}</span></span>
                {resp[m.id] && <CheckCircle2 className="h-4 w-4 shrink-0 text-teal-600" />}
              </button>
            );
          })}
        </Card>
        <Card className="space-y-4 p-5">
          <div>
            <p className="text-xs text-muted-foreground">{tx(msg.from)}</p>
            <p className="text-lg font-semibold">{tx(msg.subject)}</p>
          </div>
          <p className="whitespace-pre-line rounded-xl bg-muted/50 p-4">{tx(msg.body)}</p>
          {done ? (
            <p className="flex items-center gap-2 text-sm text-teal-700 dark:text-teal-300"><CheckCircle2 className="h-4 w-4" />{L("Qaror qabul qilindi", "Решение принято")}: {done.a != null && tx(msg.actions[done.a].text)}{done.reported && ` · ${L("komplayensga xabar berildi", "сообщено в комплаенс")}`}</p>
          ) : (
            <>
              <div className="grid gap-2">
                {msg.actions.map((a, k) => (
                  <button key={k} onClick={() => decide(k)} className="flex items-center justify-between gap-3 rounded-xl border border-border px-4 py-3 text-left text-sm transition hover:border-brand hover:bg-brand-50 dark:hover:bg-brand/15">
                    <span>{tx(a.text)}</span>
                    <span className="shrink-0 text-xs tabular-nums text-muted-foreground">+{a.kpi} KPI · {a.minutes} {L("daq", "мин")}</span>
                  </button>
                ))}
              </div>
              <label className="flex cursor-pointer items-center gap-2 text-sm text-muted-foreground">
                <input type="checkbox" className="accent-brand" checked={flag} onChange={(e) => setFlag(e.target.checked)} />
                <Flag className="h-3.5 w-3.5" />{L("Bundan tashqari, komplayens xizmatiga xabar beraman (+10 daq)", "Дополнительно сообщить в службу комплаенса (+10 мин)")}
              </label>
            </>
          )}
        </Card>
      </div>
      <div className="flex justify-end">
        <Button size="lg" disabled={!allDone} onClick={() => onDone(resp)}>{L("Ish kunini yakunlash", "Завершить рабочий день")}<CheckCircle2 className="h-4 w-4" /></Button>
      </div>
    </div>
  );
}
