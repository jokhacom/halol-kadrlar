"use client";
import { ArrowLeft, ArrowRight, CheckCircle2, ClipboardList, FileText, Mic, MicOff, MinusCircle, PenLine, ShieldCheck, Users } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { LangSwitcher, Logo, ThemeToggle } from "@/components/app-shell";
import { LEVEL_COLOR } from "@/components/risk";
import { Button, Card, Input, Label, Textarea, useToast } from "@/components/ui/primitives";
import { useI18n } from "@/lib/i18n";
import { analyzeAssessment, ESSAY_PROMPT, INTERVIEW_QUESTIONS, SJT, type AssessmentResult, type Txt } from "@/lib/integrity";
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
  const [answers, setAnswers] = useState<(number | null)[]>(() => SJT.map(() => null));
  const [essay, setEssay] = useState("");
  const [interview, setInterview] = useState<string[]>(() => INTERVIEW_QUESTIONS.map(() => ""));
  const [q, setQ] = useState(0);
  useEffect(() => { window.scrollTo({ top: 0 }); }, [step]);

  function finish() {
    const r = s.saveAssessment(name, { answers, essay, interview });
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
            "3 qadam, taxminan 10 daqiqa: vaziyatli test (8 savol), qisqa esse va suhbat savollari. Oxirida tizim bitta xavf foizini va uning sabablarini — sizning javoblaringizdan iqtiboslar bilan — ko‘rsatadi.",
            "3 шага, около 10 минут: тест из жизненных ситуаций (8 вопросов), короткое эссе и вопросы собеседования. В конце система покажет один процент риска и его причины — с цитатами из ваших же ответов.",
          )}</p>
          <ul className="grid gap-2 text-sm sm:grid-cols-3">
            {[[ClipboardList, L("Test: 8 vaziyat", "Тест: 8 ситуаций")], [PenLine, L("Esse: 5–10 gap", "Эссе: 5–10 предложений")], [Mic, L("Suhbat: 3 savol, matn yoki ovoz", "Собеседование: 3 вопроса, текстом или голосом")]].map(([I, t], k) => {
              const Icon = I as typeof Mic;
              return <li key={k} className="flex items-center gap-2 rounded-xl border border-border p-3"><Icon className="h-4 w-4 text-brand" />{t as string}</li>;
            })}
          </ul>
          <div className="max-w-sm"><Label>{L("Ismingiz (demo uchun istalgan)", "Ваше имя (для демо — любое)")}</Label><Input value={name} maxLength={80} onChange={(e) => setName(e.target.value)} placeholder={L("Masalan: Ali", "Например: Али")} /></div>
          <p className="text-xs text-muted-foreground">{L("Baholashda ism, familiya, millat, jins, yosh yoki hudud ishlatilmaydi — faqat javoblaringiz.", "Имя, фамилия, национальность, пол, возраст и регион в оценке не используются — только ваши ответы.")}</p>
          <Button size="lg" disabled={name.trim().length < 2} onClick={() => setStep(1)}>{L("Boshlash", "Начать")}<ArrowRight className="h-4 w-4" /></Button>
        </Card>
      )}

      {step === 1 && (
        <div className="space-y-4">
          <Card className="space-y-4 p-6">
            <div className="flex items-center justify-between text-sm text-muted-foreground"><span>{L("Savol", "Вопрос")} {q + 1} / {SJT.length}</span><span>{tx(SJT[q].topic)}</span></div>
            <p className="text-lg font-medium">{tx(SJT[q].q)}</p>
            <div className="grid gap-2">
              {SJT[q].options.map((opt, j) => (
                <label key={j} className={cn("flex cursor-pointer items-start gap-3 rounded-xl border px-4 py-3 transition", answers[q] === j ? "border-brand bg-brand-50 dark:bg-brand/15" : "border-border hover:bg-muted")}>
                  <input type="radio" name={`sjt${q}`} className="mt-1 accent-brand" checked={answers[q] === j} onChange={() => setAnswers(answers.map((a, k) => (k === q ? j : a)))} />
                  <span>{tx(opt)}</span>
                </label>
              ))}
            </div>
          </Card>
          <div className="flex justify-between">
            <Button variant="outline" onClick={() => (q === 0 ? setStep(0) : setQ(q - 1))}><ArrowLeft className="h-4 w-4" />{L("Orqaga", "Назад")}</Button>
            {q < SJT.length - 1
              ? <Button disabled={answers[q] == null} onClick={() => setQ(q + 1)}>{L("Keyingi", "Далее")}<ArrowRight className="h-4 w-4" /></Button>
              : <Button disabled={answers.some((a) => a == null)} onClick={() => setStep(2)}>{L("Essega o‘tish", "К эссе")}<ArrowRight className="h-4 w-4" /></Button>}
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-4">
          <Card className="space-y-3 p-6">
            <p className="flex items-center gap-2 text-sm font-semibold text-brand"><FileText className="h-4 w-4" />{L("Esse", "Эссе")}</p>
            <p className="text-lg font-medium">{tx(ESSAY_PROMPT)}</p>
            <Textarea className="min-h-[200px]" value={essay} maxLength={5000} onChange={(e) => setEssay(e.target.value)} placeholder={L("Javobingizni yozing…", "Напишите ваш ответ…")} />
            <div className="flex items-center justify-between text-xs text-muted-foreground"><span>{essay.trim().split(/\s+/).filter(Boolean).length} {L("so‘z", "слов")}</span><MicButton onText={(t) => setEssay((e) => (e ? e + " " : "") + t)} /></div>
          </Card>
          <div className="flex justify-between">
            <Button variant="outline" onClick={() => { setStep(1); setQ(SJT.length - 1); }}><ArrowLeft className="h-4 w-4" />{L("Orqaga", "Назад")}</Button>
            <Button disabled={essay.trim().length < 20} onClick={() => setStep(3)}>{L("Suhbatga o‘tish", "К собеседованию")}<ArrowRight className="h-4 w-4" /></Button>
          </div>
        </div>
      )}

      {step === 3 && (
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
            <Button variant="outline" onClick={() => setStep(2)}><ArrowLeft className="h-4 w-4" />{L("Orqaga", "Назад")}</Button>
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
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <span className="text-muted-foreground">{a.name} · {fmtDateTime(a.createdAt)}</span>
        <div className="flex gap-3">
          {s.user && s.user.role !== "candidate" && <Link href="/baholar" className="text-brand hover:underline">{L("Barcha nomzodlar", "Все кандидаты")}</Link>}
          <Link href="/baho" className="text-brand hover:underline">{L("Yangi baholash", "Пройти заново")}</Link>
        </div>
      </div>
      <ResultCard result={r} />
    </div>
  );
}

export function ResultCard({ result: r }: { result: AssessmentResult }) {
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
