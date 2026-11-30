"use client";
import { AlertTriangle, ArrowLeft, ArrowRight, Briefcase, CheckCircle2, ClipboardList, FileText, GitCompare, Lock, Mic, MicOff, MinusCircle, PenLine, ShieldCheck, Users } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { MethodTest } from "@/components/method-test";
import { SimDay } from "@/components/sim-day";
import { LangSwitcher, Logo, ThemeToggle } from "@/components/app-shell";
import { LEVEL_COLOR } from "@/components/risk";
import { Button, Card, Input, Label, Textarea, useToast } from "@/components/ui/primitives";
import { useI18n } from "@/lib/i18n";
import { analyzeAssessment, answerOverlap, ESSAY_PROMPT, INTERVIEW_QUESTIONS, type AssessmentResult, type Txt } from "@/lib/integrity";
import { drawSequence, type MethodResponses } from "@/lib/methodology";
import type { SimResponses } from "@/lib/simulation";
import { Link, useNavigate, useQuery } from "@/lib/nav";
import { useStore } from "@/lib/store";
import { cn, fmtDateTime } from "@/lib/utils";

export function useTx() {
  const { lang } = useI18n();
  return (x: Txt) => (lang === "ru" ? x.ru : x.uz);
}
function useL() {
  const { lang } = useI18n();
  return (uz: string, ru: string) => (lang === "ru" ? ru : uz);
}

const LEVEL_TXT: Record<AssessmentResult["level"], Txt> = {
  past: { ru: "Низкий риск", uz: "Past xavf" },
  orta: { ru: "Средний риск", uz: "O‘rta xavf" },
  yuqori: { ru: "Высокий риск", uz: "Yuqori xavf" },
  kritik: { ru: "Очень высокий риск", uz: "Juda yuqori xavf" },
};

export function SimpleHeader() {
  return (
    <header className="border-b border-border bg-card">
      <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3">
        <Link href="/"><Logo /></Link>
        <div className="flex items-center"><LangSwitcher /><ThemeToggle /></div>
      </div>
    </header>
  );
}

export default function AssessmentPage() {
  const id = useQuery().get("id");
  return (
    <div className="min-h-screen bg-background">
      <SimpleHeader />
      <main className="mx-auto max-w-4xl px-4 py-6 md:py-10">{id ? <ResultView id={id} /> : <Flow />}</main>
    </div>
  );
}

const STEPS: Txt[] = [
  { ru: "Начало", uz: "Boshlash" },
  { ru: "Тест", uz: "Test" },
  { ru: "Рабочий день", uz: "Ish kuni" },
  { ru: "Эссе", uz: "Esse" },
  { ru: "Собеседование", uz: "Suhbat" },
];

function Stepper({ step }: { step: number }) {
  const tx = useTx();
  return (
    <ol className="mb-6 flex items-center gap-2">
      {STEPS.map((s, i) => (
        <li key={i} className="flex flex-1 items-center gap-2">
          <span className={cn("grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-semibold", i < step ? "bg-teal-600 text-white" : i === step ? "bg-brand text-white" : "bg-muted text-muted-foreground")}>{i < step ? <CheckCircle2 className="h-4 w-4" /> : i + 1}</span>
          <span className={cn("hidden text-sm sm:inline", i === step ? "font-semibold" : "text-muted-foreground")}>{tx(s)}</span>
          {i < STEPS.length - 1 && <span className="h-px flex-1 bg-border" />}
        </li>
      ))}
    </ol>
  );
}

function Flow() {
  const s = useStore();
  const L = useL();
  const tx = useTx();
  const navigate = useNavigate();
  const toast = useToast();
  const [step, setStep] = useState(0);
  const [name, setName] = useState(s.user?.fullName ?? "");
  const [methodResp, setMethodResp] = useState<MethodResponses | null>(null);
  const [simResp, setSimResp] = useState<SimResponses | null>(null);
  const [essay, setEssay] = useState("");
  const [interview, setInterview] = useState<string[]>(() => INTERVIEW_QUESTIONS.map(() => ""));
  const methodology = s.activeMethodology;
  const seed = useMemo(() => Math.floor(Math.random() * 2 ** 31), []);
  useEffect(() => { window.scrollTo({ top: 0 }); }, [step]);

  function finish() {
    if (!methodResp) return;
    const r = s.saveAssessment(name, { answers: [], essay, interview, method: { snapshot: methodology, resp: methodResp }, sim: simResp ?? undefined });
    if (!r.ok) return toast.show(r.error, "err");
    navigate(`/baho?id=${r.id}`);
  }

  return (
    <div>
      <Stepper step={step} />
      {step === 0 && (
        <Card className="space-y-4 p-6">
          <h1 className="text-2xl font-semibold tracking-tight">{L("Halollik bahosi", "Оценка добросовестности кандидата")}</h1>
          <p className="text-muted-foreground">{L(
            "4 qadam, taxminan 20 daqiqa: test, “Ish kuni” simulyatsiyasi, qisqa esse va suhbat savollari. Natija avtomatik hisoblanadi — uni hech kim qo‘lda o‘zgartira olmaydi.",
            "4 шага, около 20 минут: тест, симуляция «Рабочий день», короткое эссе и вопросы собеседования. Результат считается автоматически — изменить его вручную не может никто.",
          )}</p>
          <ul className="grid gap-2 text-sm sm:grid-cols-2">
            {[[ClipboardList, L(`Test: ~${drawSequence(methodology, 1).length} savol, har kimga o‘z tartibi`, `Тест: ~${drawSequence(methodology, 1).length} вопросов, у каждого свой порядок`)], [Briefcase, L("Ish kuni: 10 ta xabar, KPI va soat", "Рабочий день: 10 писем, KPI и часы")], [PenLine, L("Esse: 5–10 gap", "Эссе: 5–10 предложений")], [Mic, L("Suhbat: 3 savol, matn yoki ovoz", "Собеседование: 3 вопроса, текстом или голосом")]].map(([I, t], k) => {
              const Icon = I as typeof Mic;
              return <li key={k} className="flex items-center gap-2 rounded-xl border border-border p-3"><Icon className="h-4 w-4 text-brand" />{t as string}</li>;
            })}
          </ul>
          <div className="max-w-sm"><Label>{L("Ismingiz (demo uchun istalgan)", "Ваше имя (для демо — любое)")}</Label><Input value={name} maxLength={80} onChange={(e) => setName(e.target.value)} placeholder={L("Masalan: Ali", "Например: Али")} /></div>
          <p className="text-xs text-muted-foreground">{L("Baholashda ism, familiya, millat, jins, yosh yoki hudud ishlatilmaydi — faqat javoblaringiz.", "Имя, фамилия, национальность, пол, возраст и регион в оценке не используются — только ваши ответы.")}</p>
          <Button size="lg" disabled={name.trim().length < 2} onClick={() => setStep(1)}>{L("Boshlash", "Начать")}<ArrowRight className="h-4 w-4" /></Button>
        </Card>
      )}

      {step === 1 && <MethodTest methodology={methodology} seed={seed} onDone={(r) => { setMethodResp(r); setStep(2); }} />}

      {step === 2 && <SimDay onDone={(r) => { setSimResp(r); setStep(3); }} />}

      {step === 3 && (
        <div className="space-y-4">
          <Card className="space-y-3 p-6">
            <p className="flex items-center gap-2 text-sm font-semibold text-brand"><FileText className="h-4 w-4" />{L("Esse", "Эссе")}</p>
            <p className="text-lg font-medium">{tx(ESSAY_PROMPT)}</p>
            <Textarea className="min-h-[200px]" value={essay} maxLength={5000} onChange={(e) => setEssay(e.target.value)} placeholder={L("Javobingizni yozing…", "Напишите ваш ответ…")} />
            <div className="flex items-center justify-between text-xs text-muted-foreground"><span>{essay.trim().split(/\s+/).filter(Boolean).length} {L("so‘z", "слов")}</span><MicButton onText={(t) => setEssay((e) => (e ? e + " " : "") + t)} /></div>
          </Card>
          <div className="flex justify-between">
            <span />
            <Button disabled={essay.trim().length < 20} onClick={() => setStep(4)}>{L("Suhbatga o‘tish", "К собеседованию")}<ArrowRight className="h-4 w-4" /></Button>
          </div>
        </div>
      )}

      {step === 4 && (
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">{L("Javobni yozing yoki mikrofon tugmasini bosib gapiring (Chrome brauzerida ishlaydi).", "Напишите ответ или нажмите на микрофон и говорите (работает в браузере Chrome).")}</p>
          {INTERVIEW_QUESTIONS.map((iq, i) => (
            <Card key={i} className="space-y-3 p-6">
              <p className="flex items-center gap-2 text-sm font-semibold text-brand"><Users className="h-4 w-4" />{L("Suhbat", "Собеседование")} · {L("savol", "вопрос")} {i + 1}</p>
              <p className="font-medium">{tx(iq)}</p>
              <Textarea value={interview[i]} maxLength={3000} onChange={(e) => setInterview(interview.map((x, k) => (k === i ? e.target.value : x)))} />
              <div className="flex justify-end"><MicButton onText={(t) => setInterview((arr) => arr.map((x, k) => (k === i ? (x ? x + " " : "") + t : x)))} /></div>
            </Card>
          ))}
          <div className="flex justify-between">
            <Button variant="outline" onClick={() => setStep(3)}><ArrowLeft className="h-4 w-4" />{L("Orqaga", "Назад")}</Button>
            <Button size="lg" disabled={interview.some((x) => x.trim().length < 5)} onClick={finish}><CheckCircle2 className="h-4 w-4" />{L("Natijani ko‘rish", "Показать результат")}</Button>
          </div>
        </div>
      )}
      {toast.node}
    </div>
  );
}

/** Speech-to-text via the browser's Web Speech API (Chrome/Edge). Hidden where unsupported. */
function MicButton({ onText }: { onText: (t: string) => void }) {
  const { lang } = useI18n();
  const L = useL();
  const [on, setOn] = useState(false);
  const [supported, setSupported] = useState(false);
  const rec = useRef<{ stop: () => void } | null>(null);
  useEffect(() => { setSupported(typeof window !== "undefined" && ("webkitSpeechRecognition" in window || "SpeechRecognition" in window)); }, []);
  if (!supported) return null;
  function toggle() {
    if (on) { rec.current?.stop(); setOn(false); return; }
    const W = window as unknown as Record<string, new () => { lang: string; continuous: boolean; interimResults: boolean; onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }>; resultIndex: number }) => void; onend: () => void; start: () => void; stop: () => void }>;
    const R = W.SpeechRecognition ?? W.webkitSpeechRecognition;
    const r = new R();
    r.lang = lang === "ru" ? "ru-RU" : "uz-UZ";
    r.continuous = true;
    r.interimResults = false;
    r.onresult = (e) => {
      for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) onText(e.results[i][0].transcript.trim());
    };
    r.onend = () => setOn(false);
    r.start();
    rec.current = r;
    setOn(true);
  }
  return (
    <Button type="button" size="sm" variant={on ? "teal" : "outline"} onClick={toggle}>
      {on ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}{on ? L("To‘xtatish", "Остановить") : L("Ovoz bilan", "Голосом")}
    </Button>
  );
}

function ResultView({ id }: { id: string }) {
  const s = useStore();
  const L = useL();
  const a = s.assessments.find((x) => x.id === id);
  if (!s.ready) return null;
  if (!a) return <Card className="p-8 text-center">{L("Natija topilmadi", "Результат не найден")} · <Link href="/baho" className="text-brand">{L("Baholashdan o‘tish", "Пройти оценку")}</Link></Card>;
  const r = analyzeAssessment(a.input);
  const similar = s.assessments.filter((x) => x.id !== a.id).map((x) => ({ x, o: answerOverlap(a.input, x.input) })).filter(({ o }) => o.common >= 10 && o.share >= 0.9);
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <span className="text-muted-foreground">{a.name} · {fmtDateTime(a.createdAt)}</span>
        <div className="flex gap-3">
          {s.user && s.user.role !== "candidate" && <Link href="/baholar" className="text-brand hover:underline">{L("Barcha nomzodlar", "Все кандидаты")}</Link>}
          <Link href="/baho" className="text-brand hover:underline">{L("Yangi baholash", "Пройти заново")}</Link>
        </div>
      </div>
      {similar.length > 0 && (
        <Card className="flex gap-3 border-red-300 bg-red-50 p-4 text-sm dark:border-red-500/40 dark:bg-red-500/10">
          <AlertTriangle className="h-5 w-5 shrink-0 text-red-600" />
          <div><p className="font-semibold">{L("Javoblar boshqa nomzod bilan deyarli bir xil", "Ответы почти совпадают с другим кандидатом")}</p>
            <p>{similar.map(({ x, o }) => `${x.name} — ${Math.round(o.share * 100)}%`).join("; ")}. {L("Savollar va variantlar har kimga boshqacha tartibda beriladi, shuning uchun bunday moslik javoblar oshkor bo‘lganini ko‘rsatishi mumkin.", "Вопросы и варианты у каждого идут в своём порядке, поэтому такое совпадение может говорить об утечке ответов или сговоре.")}</p></div>
        </Card>
      )}
      <ResultCard result={r} />
    </div>
  );
}

export function ResultCard({ result: r }: { result: AssessmentResult }) {
  if (r.channels) return <FullResult r={r} />;
  return <LegacyResult r={r} />;
}

function LegacyResult({ r }: { r: AssessmentResult }) {
  const L = useL();
  const tx = useTx();
  const color = LEVEL_COLOR[r.level];
  const risks = r.findings.filter((f) => f.points > 0);
  const prot = r.findings.filter((f) => f.points < 0);
  return (
    <div className="space-y-5">
      <Card className="overflow-hidden">
        <div className="flex flex-col items-center gap-5 p-6 sm:flex-row" style={{ borderTop: `6px solid ${color}` }}>
          <div className="text-center sm:w-48">
            <div className="text-6xl font-bold tabular-nums" style={{ color }}>{r.score}%</div>
            <div className="mt-1 font-semibold" style={{ color }}>{tx(LEVEL_TXT[r.level])}</div>
          </div>
          <div className="flex-1 space-y-3">
            <p className="text-lg font-semibold">{risks.length
              ? L(`Korrupsion xulq-atvor xavfi ${r.score}% — quyidagi ${risks.length} ta sabab tufayli:`, `Риск коррупционного поведения ${r.score}% — из-за ${risks.length} причин(ы) ниже:`)
              : L("Javoblarda xavf belgilari topilmadi.", "В ответах признаков риска не найдено.")}</p>
            <div className="grid grid-cols-3 gap-2 text-center text-sm">
              {([["Test", "Тест", r.parts.test, 40], ["Esse", "Эссе", r.parts.essay, 30], ["Suhbat", "Собеседование", r.parts.interview, 30]] as const).map(([uz, ru, v, max]) => (
                <div key={ru} className="rounded-xl bg-muted/60 p-2"><div className="text-xs text-muted-foreground">{L(uz, ru)}</div><div className="text-xl font-semibold tabular-nums">{v}<span className="text-xs font-normal text-muted-foreground"> / {max}</span></div></div>
              ))}
            </div>
          </div>
        </div>
      </Card>

      {risks.length > 0 && (
        <Card className="p-5">
          <p className="mb-3 font-semibold">{L("Nima uchun — javoblaringizdan iqtiboslar", "Почему — цитаты из ваших ответов")}</p>
          <ol className="space-y-3">
            {risks.map((f, k) => (
              <li key={k} className="flex gap-3">
                <span className="grid h-11 w-12 shrink-0 place-items-center rounded-lg text-base font-bold text-white" style={{ background: f.points >= 10 ? LEVEL_COLOR.kritik : f.points >= 5 ? LEVEL_COLOR.yuqori : LEVEL_COLOR.orta }}>+{f.points}</span>
                <div className="min-w-0">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{tx(f.source)}</p>
                  <p className="font-medium">{tx(f.label)}</p>
                  {f.quote && <blockquote className="mt-1 border-l-2 border-red-400 pl-3 text-sm italic">«{f.quote}»</blockquote>}
                  {f.why && tx(f.why) && <p className="mt-1 text-xs text-muted-foreground">{L("Sabab", "Почему это риск")}: {tx(f.why)}</p>}
                </div>
              </li>
            ))}
          </ol>
        </Card>
      )}

      {prot.length > 0 && (
        <Card className="p-5">
          <p className="mb-3 flex items-center gap-2 font-semibold"><ShieldCheck className="h-4 w-4 text-teal-600" />{L("Xavfni kamaytirgan javoblar", "Ответы, которые снизили риск")}</p>
          <ul className="space-y-2">
            {prot.map((f, k) => (
              <li key={k} className="flex gap-3 text-sm">
                <span className="flex w-12 shrink-0 items-center gap-1 font-semibold tabular-nums text-teal-700 dark:text-teal-300"><MinusCircle className="h-3.5 w-3.5" />{Math.abs(f.points)}</span>
                <div><span className="text-xs text-muted-foreground">{tx(f.source)} · {tx(f.label)}</span>{f.quote && <p className="italic">«{f.quote}»</p>}</div>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Card className="space-y-2 p-5 text-sm">
        <p className="font-semibold">{L("Qanday hisoblandi", "Как посчитано")}</p>
        <p className="text-muted-foreground">{L(
          "Test — 40 ballgacha (har bir xavfli variant 2–5 ball). Esse va suhbat — har biri 30 ballgacha: tizim xavfli iboralarni qidiradi (yashirish, “hamma shunday qiladi”, sovg‘a, tanish-bilish, norasmiy kelishuv) va ularni iqtibos qiladi; rad etish, xabar berish, qonunga tayanish ballni kamaytiradi. “Sovg‘a olmayman” kabi inkor gaplar xavf hisoblanmaydi. Jami 0–100%.",
          "Тест — до 40 баллов (каждый рискованный вариант 2–5 баллов). Эссе и собеседование — до 30 баллов каждое: система ищет рискованные фразы (сокрытие, «все так делают», подарки, связи, неформальные договорённости) и цитирует их; отказ, готовность сообщить и опора на закон снижают баллы. Отрицания вроде «подарок не возьму» риском не считаются. Итог 0–100%.",
        )}</p>
        <ul className="list-disc space-y-0.5 pl-5 text-xs text-muted-foreground">{r.notes.map((n, k) => <li key={k}>{tx(n)}</li>)}</ul>
      </Card>
    </div>
  );
}

const VALIDITY_TXT = {
  ok: { ru: "Ответам можно доверять", uz: "Javoblarga ishonish mumkin", color: "#0d9488" },
  doubt: { ru: "Сомнительно", uz: "Shubhali", color: "#ec835a" },
  invalid: { ru: "Недостоверно", uz: "Ishonchsiz", color: "#d03b3b" },
} as const;

function Bar({ value, color }: { value: number; color: string }) {
  return <div className="h-2 w-full overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full" style={{ width: `${Math.max(2, value)}%`, background: color }} /></div>;
}
const riskColor = (v: number) => (v >= 80 ? LEVEL_COLOR.kritik : v >= 60 ? LEVEL_COLOR.yuqori : v >= 30 ? LEVEL_COLOR.orta : LEVEL_COLOR.past);

function FullResult({ r }: { r: AssessmentResult }) {
  const L = useL();
  const tx = useTx();
  const mr = r.method!;
  const v = VALIDITY_TXT[mr.validityLevel];
  const color = LEVEL_COLOR[r.level];
  const base = r.score - (r.penalties?.fake ?? 0) - (r.penalties?.cross ?? 0);
  const risks = r.findings.filter((f) => f.points > 0 && !f.source.ru.startsWith("Сверка"));
  const prot = r.findings.filter((f) => f.points < 0);
  return (
    <div className="space-y-5">
      <Card className="overflow-hidden">
        <div className="grid gap-5 p-6 md:grid-cols-[auto_auto_1fr]" style={{ borderTop: `6px solid ${color}` }}>
          <div className="text-center md:w-44">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{L("Korrupsion xavf", "Коррупционный риск")}</p>
            <div className="text-6xl font-bold tabular-nums" style={{ color }}>{r.score}%</div>
            <div className="mt-1 font-semibold" style={{ color }}>{tx(LEVEL_TXT[r.level])}</div>
          </div>
          <div className="text-center md:w-44 md:border-l md:border-border md:pl-5">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{L("Ishonchlilik", "Достоверность")}</p>
            <div className="text-6xl font-bold tabular-nums" style={{ color: v.color }}>{mr.validity}%</div>
            <div className="mt-1 font-semibold" style={{ color: v.color }}>{tx(v)}</div>
          </div>
          <div className="space-y-3 md:border-l md:border-border md:pl-5">
            <p className="text-sm">{L("Hisob", "Расчёт")}: <b className="tabular-nums">{base}%</b> {L("kanallar bo‘yicha", "по каналам")}
              {(r.penalties?.fake ?? 0) > 0 && <> + <b className="tabular-nums text-red-600">{r.penalties!.fake}</b> {L("o‘zini bezash uchun", "за приукрашивание")}</>}
              {(r.penalties?.cross ?? 0) > 0 && <> + <b className="tabular-nums text-red-600">{r.penalties!.cross}</b> {L("qarama-qarshiliklar uchun", "за противоречия")}</>}
              {" "}= <b className="tabular-nums">{r.score}%</b></p>
            <div className="grid grid-cols-2 gap-2 xl:grid-cols-4">
              {r.channels!.map((c) => (
                <div key={c.id} className="rounded-xl bg-muted/60 p-2">
                  <div className="truncate text-xs text-muted-foreground">{tx(c.label)} · {L("vazn", "вес")} {c.weight}%</div>
                  <div className="text-xl font-semibold tabular-nums" style={{ color: riskColor(c.risk) }}>{c.risk}%</div>
                  <Bar value={c.risk} color={riskColor(c.risk)} />
                </div>
              ))}
            </div>
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground"><Lock className="h-3.5 w-3.5" />{L("Avtomatik hisoblangan. Komissiya ham, administrator ham o‘zgartira olmaydi.", "Рассчитано автоматически. Ни комиссия, ни администратор изменить не могут.")}</p>
          </div>
        </div>
        {mr.validityLevel !== "ok" && (
          <div className="flex gap-3 border-t border-border bg-red-50 px-6 py-3 text-sm dark:bg-red-500/10">
            <AlertTriangle className="h-5 w-5 shrink-0 text-red-600" />
            <p>{mr.fakeIndex >= mr.carelessIndex
              ? L("Nomzod o‘zini muntazam ravishda “ideal” qilib ko‘rsatmoqda. Past ball yolg‘on xavfsizlik taassurotini beradi — shuning uchun xavfga qo‘shimcha ball qo‘shildi va chuqur suhbat tavsiya etiladi.", "Кандидат систематически рисует себя «идеальным». Низкий балл по анкете создаёт ложное впечатление безопасности — поэтому к риску добавлены баллы и рекомендована углублённая беседа.")
              : L("Nomzod savollarni o‘qimasdan yoki tasodifiy javob bergan. Natijaga ishonib bo‘lmaydi — testni nazorat ostida qayta topshirish kerak.", "Кандидат отвечал не читая или наугад. Результату доверять нельзя — нужно пересдать тест под наблюдением.")}</p>
          </div>
        )}
      </Card>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="p-5">
          <p className="mb-3 flex items-center gap-2 font-semibold"><ShieldCheck className="h-4 w-4 text-brand" />{L("Ishonchlilik tekshiruvi", "Проверка достоверности")}</p>
          {mr.signals.length === 0 ? <p className="text-sm text-muted-foreground">{L("Soxtalashtirish yoki e'tiborsizlik belgilari topilmadi.", "Признаков приукрашивания или невнимательности не найдено.")}</p> : (
            <ul className="space-y-3">
              {mr.signals.map((sg) => (
                <li key={sg.id} className="flex gap-3">
                  <span className="grid h-9 w-11 shrink-0 place-items-center rounded-lg text-sm font-bold text-white" style={{ background: sg.kind === "fake" ? LEVEL_COLOR.kritik : LEVEL_COLOR.yuqori }}>−{sg.points}</span>
                  <div className="min-w-0 text-sm"><p className="font-medium">{tx(sg.title)} <span className="text-xs font-normal text-muted-foreground">· {sg.kind === "fake" ? L("o‘zini bezash", "приукрашивание") : L("e'tiborsizlik", "невнимательность")}</span></p><p className="text-muted-foreground">{tx(sg.detail)}</p></div>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card className="p-5">
          <p className="mb-3 font-semibold">{L("Shkalalar bo‘yicha xavf profili", "Профиль риска по шкалам")}</p>
          <ul className="space-y-2.5">
            {mr.traits.map(({ trait, score, items }) => {
              const simV = r.sim?.traits[trait.id];
              return (
                <li key={trait.id} className="text-sm">
                  <div className="flex justify-between gap-2"><span>{tx(trait.name)}</span><span className="tabular-nums">{L("test", "тест")} <b style={{ color: riskColor(score) }}>{items ? `${score}%` : "—"}</b>{simV != null && <> · {L("ish", "дело")} <b style={{ color: riskColor(simV) }}>{simV}%</b></>}</span></div>
                  <Bar value={score} color={riskColor(score)} />
                  <p className="mt-0.5 text-[11px] text-muted-foreground">{trait.standard}</p>
                </li>
              );
            })}
          </ul>
        </Card>
      </div>

      {r.cross && r.cross.length > 0 && (
        <Card className="p-5">
          <p className="mb-3 flex items-center gap-2 font-semibold"><GitCompare className="h-4 w-4 text-red-600" />{L("Kanallarni solishtirish: so‘z va ish", "Сверка каналов: слова и поступки")}</p>
          <ul className="space-y-3">
            {r.cross.map((f, k) => (
              <li key={k} className="flex gap-3">
                <span className="grid h-9 w-11 shrink-0 place-items-center rounded-lg text-sm font-bold text-white" style={{ background: LEVEL_COLOR.kritik }}>+{f.points}</span>
                <div className="min-w-0 text-sm"><p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{tx(f.source)}</p><p className="font-medium">{tx(f.label)}</p>{f.quote && <p className="italic">«{f.quote}»</p>}{f.why && <p className="text-xs text-muted-foreground">{tx(f.why)}</p>}</div>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {r.sim && (
        <Card className="p-5">
          <p className="mb-1 flex items-center gap-2 font-semibold"><Briefcase className="h-4 w-4 text-brand" />{L("“Ish kuni” simulyatsiyasi", "Симуляция «Рабочий день»")}</p>
          <p className="mb-3 text-sm text-muted-foreground">{L(`Yashirin vasvasalar: ${r.sim.temptations}. Komplayensga xabar berilgan: ${r.sim.reportedTemptations}. Nomzod ko‘rgan KPI: ${r.sim.kpi}.`, `Скрытых соблазнов: ${r.sim.temptations}. Сообщено в комплаенс: ${r.sim.reportedTemptations}. KPI, который видел кандидат: ${r.sim.kpi}.`)}</p>
          {r.sim.findings.length === 0 ? <p className="text-sm text-teal-700 dark:text-teal-300">{L("Barcha vasvasalarda nomzod to‘g‘ri yo‘l tutdi.", "Во всех соблазнах кандидат поступил правильно.")}</p> : (
            <ul className="space-y-2">{r.sim.findings.map((f) => (
              <li key={f.msgId} className="text-sm"><span className="font-medium">{tx(f.name)}</span> — <span className="italic">«{tx(f.action)}»</span>{f.reported && <span className="text-teal-700 dark:text-teal-300"> · {L("komplayensga xabar berdi", "сообщил в комплаенс")}</span>}</li>
            ))}</ul>
          )}
        </Card>
      )}

      {risks.length > 0 && (
        <Card className="p-5">
          <p className="mb-3 font-semibold">{L("Asosiy sabablar — javoblardan iqtiboslar", "Главные причины — цитаты из ответов")}</p>
          <ol className="space-y-3">
            {risks.slice(0, 10).map((f, k) => (
              <li key={k} className="flex gap-3">
                <span className="grid h-9 w-11 shrink-0 place-items-center rounded-lg text-sm font-bold text-white" style={{ background: f.points >= 10 ? LEVEL_COLOR.kritik : f.points >= 5 ? LEVEL_COLOR.yuqori : LEVEL_COLOR.orta }}>+{f.points}</span>
                <div className="min-w-0 text-sm">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{tx(f.source)}</p>
                  <p className="font-medium">{tx(f.label)}</p>
                  {f.quote && <blockquote className="mt-1 border-l-2 border-red-400 pl-3 italic">«{f.quote}»</blockquote>}
                  {f.why && tx(f.why) && <p className="mt-1 text-xs text-muted-foreground">{tx(f.why)}</p>}
                </div>
              </li>
            ))}
          </ol>
        </Card>
      )}

      {prot.length > 0 && (
        <Card className="p-5">
          <p className="mb-3 flex items-center gap-2 font-semibold"><ShieldCheck className="h-4 w-4 text-teal-600" />{L("Xavfni kamaytirgan javoblar", "Ответы, которые снизили риск")}</p>
          <ul className="space-y-2">{prot.map((f, k) => <li key={k} className="flex gap-3 text-sm"><span className="flex w-12 shrink-0 items-center gap-1 font-semibold tabular-nums text-teal-700 dark:text-teal-300"><MinusCircle className="h-3.5 w-3.5" />{Math.abs(f.points)}</span><div><span className="text-xs text-muted-foreground">{tx(f.source)} · {tx(f.label)}</span>{f.quote && <p className="italic">«{f.quote}»</p>}</div></li>)}</ul>
        </Card>
      )}

      <Card className="space-y-2 p-5 text-sm">
        <p className="font-semibold">{L("Qanday hisoblandi", "Как посчитано")}</p>
        <p className="text-muted-foreground">{L(
          "Kanallar vazni: test 35%, “Ish kuni” simulyatsiyasi 30%, esse 15%, suhbat 20%. Testda aniq “to‘g‘ri” javob yo‘q: majburiy tanlov, kulrang vaziyatlar, ko‘zgu juftliklar. Yolg‘on shkalasi va soxta qonunlar o‘zini bezashni o‘lchaydi — bu indeks yuqori bo‘lsa, xavfga qo‘shiladi. So‘z va ish orasidagi qarama-qarshilik (masalan, testda “sovg‘a olmayman”, simulyatsiyada esa olgan) ham qo‘shiladi.",
          "Веса каналов: тест 35%, симуляция «Рабочий день» 30%, эссе 15%, собеседование 20%. В тесте нет очевидно «правильных» ответов: вынужденный выбор, серые ситуации, зеркальные пары. Шкала лжи и фиктивные законы измеряют приукрашивание — если оно высокое, оно добавляется к риску. Противоречия между словами и поступками (например, в тесте «подарков не беру», а в симуляции взял) тоже добавляются.",
        )}</p>
        <p className="text-xs text-muted-foreground">{L("Metodika", "Методика")}: {r.methodology && tx(r.methodology.title)} · {L("ko‘rsatilgan savollar", "показано вопросов")}: {mr.shown}</p>
        <ul className="list-disc space-y-0.5 pl-5 text-xs text-muted-foreground">{r.notes.map((n, k) => <li key={k}>{tx(n)}</li>)}</ul>
      </Card>
    </div>
  );
}
