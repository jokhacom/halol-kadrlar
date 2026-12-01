"use client";
import { AlertTriangle, BadgeCheck, CheckCircle2, ClipboardCheck, Copy, Dices, EyeOff, Fingerprint, Gavel, KeyRound, Lock, Megaphone, ReceiptText, RotateCcw, ShieldAlert, Unlock, UserRound, Users } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useL, useTx } from "@/components/method-test";
import { Badge, Button, Card, Input, Label, Table, Td, Textarea, Th, useToast } from "@/components/ui/primitives";
import { useNavigate, useQuery } from "@/lib/nav";
import { coiFlags, currentSeals, favorFlags, fingerprint, isRecused, maskCode, POOL, QUESTION_BANK, ranking, receipt, sealScore, verifyChain, type SealedContest } from "@/lib/sealed";
import { DEMO_PASSWORD, useStore } from "@/lib/store";
import { TEST_QUESTIONS } from "@/lib/test-bank";
import { cn, fmtDateTime } from "@/lib/utils";

type Step = 1 | 2 | 3 | 4 | 5;
const STEPS: { n: Step; icon: typeof Megaphone; ru: string; uz: string; who: { ru: string; uz: string }; login?: string }[] = [
  { n: 1, icon: Megaphone, ru: "Объявление и жребий", uz: "E'lon va qur'a", who: { ru: "Администратор", uz: "Administrator" }, login: "admin" },
  { n: 2, icon: UserRound, ru: "Кандидат: код и тест", uz: "Nomzod: kod va test", who: { ru: "Кандидат", uz: "Nomzod" }, login: "nomzod" },
  { n: 3, icon: Gavel, ru: "Комиссия: интервью и печать", uz: "Komissiya: suhbat va muhr", who: { ru: "Член комиссии", uz: "Komissiya a'zosi" }, login: "komissiya" },
  { n: 4, icon: ReceiptText, ru: "Итог и квитанция", uz: "Natija va kvitansiya", who: { ru: "Все", uz: "Hamma" } },
  { n: 5, icon: ShieldAlert, ru: "Попытка подкрутить", uz: "Ballni “to‘g‘rilash” urinishi", who: { ru: "Наблюдатель", uz: "Kuzatuvchi" }, login: "auditor" },
];
const evName = (id: string) => POOL.find((e) => e.id === id)?.name ?? id;
const memberNo = (c: SealedContest, id: string) => c.committee.indexOf(id) + 1;
const short = (h: string) => `${h.slice(0, 8)}…${h.slice(-4)}`;
const appKey = (c: SealedContest) => `hk-app-${c.id}`;

/**
 * The candidate's own application in this contest. The full code is kept internally (never shown);
 * the candidate is recognised by this browser's application or by their logged-in account.
 */
function useMyApplication(c: SealedContest) {
  const s = useStore();
  const [stored, setStored] = useState<string | null>(null);
  useEffect(() => { try { setStored(localStorage.getItem(appKey(c))); } catch {} }, [c.id]);
  const byBrowser = c.candidates.find((x) => x.code === stored);
  const byAccount = s.user ? [...c.candidates].reverse().find((x) => x.userId === s.user!.id) : undefined;
  const me = byBrowser ?? (stored === "" ? undefined : byAccount);
  const remember = (code: string | null) => { try { localStorage.setItem(appKey(c), code ?? ""); } catch {} setStored(code ?? ""); };
  return { me, remember };
}

/** Main flow: a competition whose scores cannot be quietly changed. */
export default function SealedPage() {
  const s = useStore();
  const L = useL();
  const tx = useTx();
  const q = useQuery();
  const navigate = useNavigate();
  const step = (Math.min(5, Math.max(1, Number(q.get("s")) || 1)) as Step);
  const go = (n: Step) => navigate(`/tanlov?s=${n}`);
  const c = s.sealed;
  const chain = verifyChain(c.seals);
  async function switchTo(username: string, n: Step) { await s.login(username, DEMO_PASSWORD); navigate(`/tanlov?s=${n}`); }
  const cur = STEPS[step - 1];
  const roleOk = !cur.login || (cur.login === "admin" && s.role === "admin") || (cur.login === "nomzod" && (s.role === "candidate" || !s.user)) || (cur.login === "komissiya" && !!s.myEvaluatorId) || (cur.login === "auditor" && (s.role === "auditor" || s.role === "admin"));

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-brand">{tx(c.title)} · {c.id}</p>
          <h1 className="text-2xl font-semibold tracking-tight md:text-[28px]">{L("Jimgina o‘zgartirib bo‘lmaydigan ball", "Балл, который нельзя тихо поменять")}</h1>
          <p className="mt-1 max-w-3xl text-sm text-muted-foreground">{L("Komissiya ism emas, kodni ko‘radi. Har bir ball qo‘yilgan zahoti muhrlanadi. Har qanday o‘zgarishni nomzod ham, mustaqil kuzatuvchi ham darhol ko‘radi.", "Комиссия видит код, а не имя. Каждый балл запечатывается в момент выставления. Любое изменение сразу видят кандидат и независимый наблюдатель.")}</p>
        </div>
        <div className={cn("flex items-center gap-2 rounded-xl border px-3 py-2 text-xs", chain.ok ? "border-teal-600/30 bg-teal-50 text-teal-800 dark:bg-teal-500/10 dark:text-teal-200" : "border-red-500/40 bg-red-50 text-red-800")}>
          <Fingerprint className="h-4 w-4" /><span>{L("Zanjir izi", "Отпечаток журнала")}: <b className="font-mono">{short(fingerprint(c))}</b><br />{chain.ok ? L(`${c.seals.length} muhr, zanjir butun`, `${c.seals.length} печатей, цепочка цела`) : L("Zanjir buzilgan!", "Цепочка нарушена!")}</span>
        </div>
      </div>

      <ol className="grid gap-2 sm:grid-cols-5">
        {STEPS.map((st) => (
          <li key={st.n}>
            <button onClick={() => go(st.n)} className={cn("flex h-full w-full items-start gap-2 rounded-xl border p-3 text-left text-sm transition", st.n === step ? "border-brand bg-brand-50 dark:bg-brand/15" : "border-border bg-card hover:bg-muted")}>
              <span className={cn("grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-bold", st.n === step ? "bg-brand text-white" : st.n === 5 ? "bg-red-600 text-white" : "bg-muted text-muted-foreground")}>{st.n}</span>
              <span><span className="block font-medium leading-tight">{L(st.uz, st.ru)}</span><span className="text-xs text-muted-foreground">{tx(st.who)}</span></span>
            </button>
          </li>
        ))}
      </ol>

      {!roleOk && cur.login && (
        <Card className="flex flex-wrap items-center justify-between gap-3 border-amber-500/30 bg-amber-50 p-4 text-sm dark:bg-amber-500/10">
          <span>{L(`Bu ekran “${cur.who.uz}” roli uchun. Demo uchun bir bosishda kiring:`, `Этот экран для роли «${cur.who.ru}». Для демо войдите одним нажатием:`)}</span>
          <Button size="sm" onClick={() => switchTo(cur.login!, step)}><KeyRound className="h-4 w-4" />{L("Kirish", "Войти как")} {cur.login}</Button>
        </Card>
      )}

      {step === 1 && <StepAnnounce c={c} />}
      {step === 2 && <StepCandidate c={c} />}
      {step === 3 && <StepCommittee c={c} switchTo={switchTo} />}
      {step === 4 && <StepResult c={c} />}
      {step === 5 && <StepTamper c={c} switchTo={switchTo} />}

      <div className="flex justify-between">
        <Button variant="outline" disabled={step === 1} onClick={() => go((step - 1) as Step)}>← {L("Oldingi", "Назад")}</Button>
        <Button variant="outline" disabled={step === 5} onClick={() => go((step + 1) as Step)}>{L("Keyingi", "Далее")} →</Button>
      </div>
    </div>
  );
}

/* ───────── 1. Announce + random committee ───────── */
function StepAnnounce({ c }: { c: SealedContest }) {
  const s = useStore();
  const L = useL();
  const tx = useTx();
  const toast = useToast();
  const [title, setTitle] = useState("");
  const [seed, setSeed] = useState(`TDTrU-${new Date().toISOString().slice(0, 10)}`);
  const [qs, setQs] = useState<string[]>(QUESTION_BANK.slice(0, 5).map((q) => q.id));
  return (
    <div className="grid gap-5 lg:grid-cols-[1.2fr_1fr]">
      <Card className="space-y-4 p-5">
        <p className="flex items-center gap-2 font-semibold"><ClipboardCheck className="h-4 w-4 text-brand" />{L("Tuzilgan suhbat: hamma uchun bir xil savollar", "Структурированное интервью: одинаковые вопросы для всех")}</p>
        <ol className="space-y-3">{c.questions.map((qq, i) => (
          <li key={qq.id} className="rounded-xl border border-border p-3 text-sm">
            <p className="font-medium">{i + 1}. {tx(qq.text)}</p>
            <div className="mt-2 grid gap-1 text-xs text-muted-foreground sm:grid-cols-3">
              {qq.anchors.map((a, k) => <span key={k}><b className="text-foreground">{[1, 3, 5][k]}</b> — {tx(a)}</span>)}
            </div>
          </li>
        ))}</ol>
        <p className="text-xs text-muted-foreground">{L("Har bir ball uchun javob namunasi bor — komissiya “ko‘ngliga qarab” baholay olmaydi. Tuzilgan suhbatning prognoz kuchi 0,42 (Sackett va boshq., 2022) — bu eng yaxshi natija.", "У каждого балла есть пример ответа — оценивать «на глаз» нельзя. Валидность структурированного интервью 0,42 (Sackett и др., 2022) — лучший результат среди методов отбора.")}</p>
      </Card>
      <div className="space-y-5">
        <Card className="space-y-3 p-5">
          <p className="flex items-center gap-2 font-semibold"><Dices className="h-4 w-4 text-brand" />{L("Komissiya qur'a bilan", "Комиссия по жребию")}</p>
          <p className="text-sm text-muted-foreground">{L("Tizim pul ichidan 3 kishini tanlaydi. Qur'a kaliti e'lon qilinadi — istalgan kishi natijani qayta hisoblab tekshira oladi.", "Система выбирает 3 человек из пула. Ключ жребия публикуется — любой может пересчитать и проверить результат.")}</p>
          <ul className="grid gap-1.5 text-sm">{c.pool.map((id) => (
            <li key={id} className={cn("flex items-center justify-between rounded-lg px-3 py-2", c.committee.includes(id) ? "bg-brand-50 font-medium dark:bg-brand/15" : "bg-muted/50 text-muted-foreground")}>
              <span>{evName(id)}</span>{c.committee.includes(id) ? <Badge>{L(`a'zo №${memberNo(c, id)}`, `член №${memberNo(c, id)}`)}</Badge> : <span className="text-xs">{L("pulda", "в пуле")}</span>}
            </li>
          ))}</ul>
          <p className="font-mono text-xs text-muted-foreground">{L("Kalit", "Ключ")}: {c.drawSeed}</p>
        </Card>
        {s.role === "admin" && (
          <Card className="space-y-3 p-5">
            <p className="font-semibold">{L("Yangi tanlov e'lon qilish", "Объявить новый конкурс")}</p>
            <div><Label>{L("Lavozim", "Должность")}</Label><Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={L("Masalan: dispetcher", "Например: диспетчер")} /></div>
            <div><Label>{L("Qur'a kaliti (ochiq e'lon qilinadi)", "Ключ жребия (публикуется открыто)")}</Label><Input value={seed} onChange={(e) => setSeed(e.target.value)} /></div>
            <div><Label>{L("Savollar banki", "Банк вопросов")}</Label>
              <div className="space-y-1">{QUESTION_BANK.map((qq) => <label key={qq.id} className="flex items-start gap-2 text-xs"><input type="checkbox" className="mt-0.5" checked={qs.includes(qq.id)} onChange={(e) => setQs(e.target.checked ? [...qs, qq.id] : qs.filter((x) => x !== qq.id))} />{tx(qq.text)}</label>)}</div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button disabled={!title.trim()} onClick={() => { const r = s.createSealed({ titleRu: title, titleUz: title, questionIds: qs, seed }); toast.show(r.ok ? L("Tanlov e'lon qilindi", "Конкурс объявлен") : r.error, r.ok ? "ok" : "err"); }}><Megaphone className="h-4 w-4" />{L("E'lon qilish va qur'a", "Объявить и провести жребий")}</Button>
              <Button variant="ghost" onClick={() => { s.resetSealed(); toast.show(L("Demo tanlov tiklandi", "Демо-конкурс восстановлен")); }}><RotateCcw className="h-4 w-4" />{L("Demo’ni tiklash", "Сбросить демо")}</Button>
            </div>
          </Card>
        )}
      </div>
      {toast.node}
    </div>
  );
}

/* ───────── 2. Candidate: code + automatic test ───────── */
function StepCandidate({ c }: { c: SealedContest }) {
  const s = useStore();
  const L = useL();
  const toast = useToast();
  const { me, remember } = useMyApplication(c);
  const [form, setForm] = useState({ fullName: "", district: "", employer: "" });
  const order = useMemo(() => [...TEST_QUESTIONS.keys()].sort(() => Math.random() - 0.5), []);
  const [ans, setAns] = useState<Record<number, number>>({});
  const [started] = useState(() => Date.now());

  if (!me) return (
    <div className="grid gap-5 lg:grid-cols-2">
      <Card className="space-y-3 p-5">
        <p className="font-semibold">{L("Ro‘yxatdan o‘tish", "Регистрация кандидата")}</p>
        <div><Label>{L("Ism va familiya", "Имя и фамилия")}</Label><Input value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} placeholder="Ali Nazarov" /></div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div><Label>{L("Yashash tumani", "Район проживания")}</Label><Input value={form.district} onChange={(e) => setForm({ ...form, district: e.target.value })} placeholder="Chilonzor" /></div>
          <div><Label>{L("Oldingi ish joyi", "Прошлое место работы")}</Label><Input value={form.employer} onChange={(e) => setForm({ ...form, employer: e.target.value })} placeholder="TDTrU" /></div>
        </div>
        <Button onClick={() => { const r = s.registerSealed(form); if (!r.ok) return toast.show(r.error, "err"); remember(r.code!); }}><KeyRound className="h-4 w-4" />{L("Kod olish", "Получить код")}</Button>
        <p className="text-xs text-muted-foreground">{L("Tuman va ish joyi faqat manfaatlar to‘qnashuvini avtomatik tekshirish uchun kerak. Komissiya ularni ko‘rmaydi.", "Район и место работы нужны только для автоматической проверки конфликта интересов. Комиссия их не видит.")}</p>
      </Card>
      <Card className="space-y-2 p-5 text-sm text-muted-foreground">
        <p className="flex items-center gap-2 font-semibold text-foreground"><EyeOff className="h-4 w-4 text-brand" />{L("Komissiya ismingizni ko‘rmaydi", "Комиссия не увидит ваше имя")}</p>
        <p>{L("Har bir tanlov uchun yangi kod yaratiladi, hatto o‘sha akkaunt uchun ham. To‘liq kodni faqat komissiya ko‘radi; siz faqat oxirgi 2 belgini ko‘rasiz (HK-••••75). Shuning uchun kodni komissiya a'zosiga aytib, “o‘zimnikini” ko‘rsatib bo‘lmaydi.", "Для каждого конкурса создаётся новый код, даже для того же аккаунта. Полный код видит только комиссия, вы видите лишь 2 последних символа (HK-••••75). Поэтому назвать свой код члену комиссии и «показать, кто я» невозможно.")}</p>
        <p>{L("Demo uchun: familiyani “Karimov” deb yozib ko‘ring — tizim komissiya a'zosi Karimova bilan to‘qnashuvni o‘zi topadi.", "Для демо: укажите фамилию «Karimov» — система сама найдёт конфликт с членом комиссии Karimova.")}</p>
      </Card>
      {toast.node}
    </div>
  );

  return (
    <div className="grid gap-5 lg:grid-cols-[320px_1fr]">
      <Card className="space-y-3 p-5 text-center">
        <p className="text-xs uppercase tracking-wide text-muted-foreground">{L("Sizning kodingiz (shu tanlov uchun)", "Ваш код (только для этого конкурса)")}</p>
        <p className="font-mono text-4xl font-bold tracking-wider text-brand">{maskCode(me.code)}</p>
        <p className="text-sm text-muted-foreground">{L("To‘liq kodni faqat komissiya ko‘radi, siz emas. Natijada o‘zingizni shu oxirgi belgilar va akkauntingiz orqali topasiz.", "Полный код видит только комиссия, даже вы его не видите. В итогах вы узнаете себя по этим последним символам и по своему аккаунту.")}</p>
        <Button variant="ghost" size="sm" onClick={() => remember(null)}>{L("Boshqa nomzod", "Другой кандидат")}</Button>
      </Card>
      {me.test ? (
        <Card className="space-y-2 p-5">
          <p className="flex items-center gap-2 font-semibold"><CheckCircle2 className="h-5 w-5 text-teal-600" />{L("Test avtomatik baholandi", "Тест оценён автоматически")}: {me.test.score} / 100</p>
          <p className="text-sm text-muted-foreground">{me.test.correct}/{me.test.total} · {me.test.durationSec} s · {L("ballni hech kim qo‘lda o‘zgartira olmaydi", "балл никто не может изменить вручную")}</p>
          <p className="text-sm">{L("Keyingi bosqich — tuzilgan suhbat. Natijadan keyin “Natija” ekranida kvitansiyangiz o‘zi ochiladi.", "Следующий этап — структурированное интервью. После итогов ваша квитанция сама откроется на экране «Итог».")}</p>
        </Card>
      ) : (
        <Card className="space-y-4 p-5">
          <p className="font-semibold">{L("Test: savollar tasodifiy tartibda, ball avtomatik", "Тест: вопросы в случайном порядке, балл ставит автомат")}</p>
          {order.map((qi, k) => (
            <div key={qi} className="space-y-1.5">
              <p className="text-sm font-medium">{k + 1}. {TEST_QUESTIONS[qi].q}</p>
              <div className="grid gap-1 sm:grid-cols-2">{TEST_QUESTIONS[qi].options.map((o, j) => (
                <label key={j} className={cn("flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-1.5 text-sm", ans[qi] === j ? "border-brand bg-brand-50 dark:bg-brand/15" : "border-border")}><input type="radio" name={`q${qi}`} className="accent-brand" checked={ans[qi] === j} onChange={() => setAns({ ...ans, [qi]: j })} />{o}</label>
              ))}</div>
            </div>
          ))}
          <Button disabled={Object.keys(ans).length < TEST_QUESTIONS.length} onClick={() => {
            const correct = TEST_QUESTIONS.filter((tq, i) => ans[i] === tq.answer).length;
            const r = s.submitSealedTest(me.code, correct, TEST_QUESTIONS.length, Math.round((Date.now() - started) / 1000));
            if (!r.ok) toast.show(r.error, "err");
          }}><CheckCircle2 className="h-4 w-4" />{L("Topshirish", "Сдать тест")}</Button>
        </Card>
      )}
      {toast.node}
    </div>
  );
}

/* ───────── 3. Committee: code only, structured interview, seal ───────── */
function StepCommittee({ c, switchTo }: { c: SealedContest; switchTo: (u: string, n: Step) => void }) {
  const s = useStore();
  const L = useL();
  const eid = s.myEvaluatorId;
  const [sel, setSel] = useState<string | null>(null);
  if (!eid) return null;
  const inCommittee = c.committee.includes(eid);
  const cur = currentSeals(c);
  const code = sel ?? c.candidates[0]?.code;
  return (
    <div className="space-y-4">
      <Card className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
        <span><b>{s.user?.fullName}</b> · {inCommittee ? L(`komissiya a'zosi №${memberNo(c, eid)} (qur'a bilan)`, `член комиссии №${memberNo(c, eid)} (по жребию)`) : L("komissiyaga tushmagan", "не в комиссии")}</span>
        <span className="flex gap-1">{["komissiya", "komissiya2", "komissiya3"].map((u, i) => <Button key={u} size="sm" variant={s.user?.username === u ? "default" : "outline"} onClick={() => switchTo(u, 3)}>№{i + 1}</Button>)}</span>
      </Card>
      <div className="grid gap-4 lg:grid-cols-[260px_1fr]">
        <Card className="divide-y divide-border">
          {c.candidates.map((cand) => {
            const mine = cur.find((x) => x.code === cand.code && x.evaluatorId === eid);
            const rec = isRecused(c, cand.code, eid);
            return (
              <button key={cand.code} onClick={() => setSel(cand.code)} className={cn("flex w-full items-center justify-between px-4 py-3 text-left", code === cand.code ? "bg-brand-50 dark:bg-brand/15" : "hover:bg-muted")}>
                <span><span className="block font-mono font-semibold">{cand.code}</span><span className="text-xs text-muted-foreground">{L("ism yashirin", "имя скрыто")}</span></span>
                {rec ? <Badge variant="neutral">{L("chetlatildi", "отстранён")}</Badge> : mine ? <Lock className="h-4 w-4 text-teal-600" /> : <span className="h-2 w-2 rounded-full bg-amber-500" />}
              </button>
            );
          })}
        </Card>
        {code && <InterviewForm key={`${code}:${eid}`} c={c} code={code} eid={eid} />}
      </div>
    </div>
  );
}

function InterviewForm({ c, code, eid }: { c: SealedContest; code: string; eid: string }) {
  const s = useStore();
  const L = useL();
  const tx = useTx();
  const toast = useToast();
  const sealed = currentSeals(c).find((x) => x.code === code && x.evaluatorId === eid);
  const [ans, setAns] = useState<number[]>(sealed?.answers ?? c.questions.map(() => 0));
  const [editing, setEditing] = useState(false);
  const [reason, setReason] = useState("");
  const flag = coiFlags(c).find((f) => f.code === code && f.evaluatorId === eid);
  if (isRecused(c, code, eid)) return (
    <Card className="flex gap-3 p-5 text-sm"><ShieldAlert className="h-5 w-5 shrink-0 text-amber-600" /><div><p className="font-semibold">{L("Tizim sizni bu kod bo‘yicha chetlatdi", "Система отстранила вас от оценки этого кода")}</p><p className="text-muted-foreground">{L("Avtomatik tekshiruv manfaatlar to‘qnashuvini topdi. Sababini kuzatuvchi ko‘radi; nomzod ismi sizga ochilmaydi.", "Автоматическая проверка нашла конфликт интересов. Причину видит наблюдатель; имя кандидата вам не раскрывается.")}</p></div></Card>
  );
  const locked = !!sealed && !editing;
  return (
    <Card className="space-y-4 p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-semibold">{L("Suhbat", "Интервью")}: <span className="font-mono">{code}</span></p>
        {sealed && <span className="flex items-center gap-1.5 rounded-lg bg-teal-50 px-2 py-1 font-mono text-xs text-teal-800 dark:bg-teal-500/10 dark:text-teal-200"><Lock className="h-3.5 w-3.5" />{L("muhr", "печать")} v{sealed.version} · {short(sealed.hash)}</span>}
      </div>
      {flag && <p className="text-xs text-muted-foreground">{L("Eslatma: tizim kichik moslikni qayd etdi (kuzatuvchiga ko‘rinadi).", "Примечание: система отметила слабое совпадение (видно наблюдателю).")}</p>}
      {c.questions.map((qq, i) => (
        <div key={qq.id} className="space-y-1.5">
          <p className="text-sm font-medium">{i + 1}. {tx(qq.text)}</p>
          <div className="grid grid-cols-5 gap-1">
            {[1, 2, 3, 4, 5].map((v) => (
              <button key={v} disabled={locked} onClick={() => setAns(ans.map((x, k) => (k === i ? v : x)))} title={v % 2 ? tx(qq.anchors[(v - 1) / 2]) : ""}
                className={cn("rounded-lg border py-2 text-sm font-semibold transition disabled:cursor-not-allowed", ans[i] === v ? "border-brand bg-brand text-white" : "border-border hover:bg-muted", locked && ans[i] !== v && "opacity-40")}>{v}</button>
            ))}
          </div>
          <div className="grid grid-cols-3 gap-1 text-[11px] text-muted-foreground">{qq.anchors.map((a, k) => <span key={k} className={k === 1 ? "text-center" : k === 2 ? "text-right" : ""}>{[1, 3, 5][k]}: {tx(a)}</span>)}</div>
        </div>
      ))}
      {!sealed && <Button size="lg" disabled={ans.some((x) => !x)} onClick={() => { const r = s.sealInterview(code, ans); toast.show(r.ok ? L(`Muhrlandi: ${short(r.hash!)}`, `Запечатано: ${short(r.hash!)}`) : r.error, r.ok ? "ok" : "err"); }}><Lock className="h-4 w-4" />{L("Muhrlash", "Запечатать")}</Button>}
      {sealed && !editing && <Button variant="outline" onClick={() => setEditing(true)}><Unlock className="h-4 w-4" />{L("Ballni o‘zgartirish…", "Изменить балл…")}</Button>}
      {editing && (
        <div className="space-y-2 rounded-xl border border-red-500/40 bg-red-50 p-4 dark:bg-red-500/10">
          <p className="flex items-center gap-2 text-sm font-semibold text-red-800 dark:text-red-200"><AlertTriangle className="h-4 w-4" />{L("Ball muhrlangan. O‘zgarish yangi versiya sifatida yoziladi, nomzod kvitansiyasida ko‘rinadi va mustaqil kuzatuvchiga darhol yuboriladi.", "Балл запечатан. Изменение запишется новой версией, появится в квитанции кандидата и сразу уйдёт независимому наблюдателю.")}</p>
          <Label>{L("Sabab (majburiy)", "Причина (обязательно)")}</Label>
          <Textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder={L("Masalan: qayta ko‘rib chiqib, tajribani yuqoriroq baholadim", "Например: пересмотрел ответ про опыт")} />
          <div className="flex gap-2">
            <Button variant="danger" onClick={() => { const r = s.changeSeal(code, ans, reason); if (!r.ok) return toast.show(r.error, "err"); setEditing(false); setReason(""); toast.show(L("O‘zgarish yozildi. Kuzatuvchi xabardor qilindi.", "Изменение записано. Наблюдатель уведомлён.")); }}>{L("O‘zgarishni yozish", "Записать изменение")}</Button>
            <Button variant="ghost" onClick={() => { setEditing(false); if (sealed) setAns(sealed.answers); }}>{L("Bekor", "Отмена")}</Button>
          </div>
        </div>
      )}
      {toast.node}
    </Card>
  );
}

/* ───────── 4. Result, reveal, receipt ───────── */
function StepResult({ c }: { c: SealedContest }) {
  const s = useStore();
  const L = useL();
  const toast = useToast();
  const rows = ranking(c);
  const { me } = useMyApplication(c);
  const isCandidate = s.role === "candidate" || !s.role;
  const [code, setCode] = useState("");
  const revealed = c.stage === "revealed";
  const shown = (x: string) => (isCandidate ? maskCode(x) : x);
  return (
    <div className="space-y-5">
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-5 py-3">
          <p className="font-semibold">{L("Reyting avtomatik hisoblanadi", "Рейтинг считается автоматически")} <span className="text-xs font-normal text-muted-foreground">({L("test", "тест")} {c.weights.test}% + {L("suhbat", "интервью")} {c.weights.interview}%)</span></p>
          {revealed ? <Badge>{L("Ismlar ochildi", "Имена раскрыты")} · {c.revealedAt && fmtDateTime(c.revealedAt)}</Badge>
            : s.role === "admin" ? <Button size="sm" onClick={() => { const r = s.revealSealed(); toast.show(r.ok ? L("Ismlar ochildi", "Имена раскрыты") : r.error, r.ok ? "ok" : "err"); }}><Unlock className="h-4 w-4" />{L("Ismlarni ochish", "Раскрыть имена")}</Button>
            : <span className="text-xs text-muted-foreground">{L("Ismlarni administrator barcha muhrlardan keyin ochadi", "Имена раскрывает администратор после всех печатей")}</span>}
        </div>
        <Table>
          <thead><tr><Th>#</Th><Th>{L("Kod", "Код")}</Th><Th>{L("Nomzod", "Кандидат")}</Th><Th className="text-right">{L("Test", "Тест")}</Th><Th className="text-right">{L("Suhbat", "Интервью")}</Th><Th className="text-right">{L("Jami", "Итог")}</Th><Th>{L("Muhrlar", "Печати")}</Th></tr></thead>
          <tbody>{rows.map((r, i) => (
            <tr key={r.cand.code} className={isCandidate && me?.code === r.cand.code ? "bg-brand-50 dark:bg-brand/15" : ""}>
              <Td className="font-semibold">{r.total != null ? i + 1 : "—"}</Td>
              <Td className="whitespace-nowrap font-mono">{shown(r.cand.code)}{isCandidate && me?.code === r.cand.code && <Badge className="ml-2">{L("siz", "вы")}</Badge>}</Td>
              <Td>{revealed ? r.cand.fullName : <span className="flex items-center gap-1 text-muted-foreground"><EyeOff className="h-3.5 w-3.5" />{L("yashirin", "скрыто")}</span>}</Td>
              <Td className="text-right tabular-nums">{r.cand.test ? r.test : "—"}</Td>
              <Td className="text-right tabular-nums">{r.interview ?? "—"}</Td>
              <Td className="text-right text-lg font-bold tabular-nums">{r.total ?? "—"}</Td>
              <Td className="text-sm">{r.sealsDone}/{r.sealsNeeded}{r.changed > 0 && <Badge variant="neutral" className="ml-2 text-red-600">{L(`${r.changed} o‘zgarish`, `${r.changed} изм.`)}</Badge>}</Td>
            </tr>
          ))}</tbody>
        </Table>
      </Card>
      <Card className="space-y-3 p-5">
        <p className="flex items-center gap-2 font-semibold"><ReceiptText className="h-4 w-4 text-brand" />{L("Nomzod kvitansiyasi", "Квитанция кандидата")}</p>
        {isCandidate ? (me ? <Receipt c={c} code={me.code} masked /> : (
          <p className="text-sm text-muted-foreground">{L("Kvitansiya nomzodga o‘z akkaunti orqali ko‘rinadi. Kodni yozish shart emas — to‘liq kodni nomzod bilmaydi. Avval 2-ekranda ro‘yxatdan o‘ting yoki nomzod sifatida kiring.", "Квитанция открывается кандидату через его аккаунт. Вводить код не нужно — полного кода кандидат не знает. Сначала зарегистрируйтесь на экране 2 или войдите как кандидат.")}</p>
        )) : (<>
          <p className="text-xs text-muted-foreground">{L("Xodim ko‘rinishi: to‘liq kodlar. Nomzod o‘z kvitansiyasini faqat niqoblangan kod bilan ko‘radi.", "Вид сотрудника: полные коды. Кандидат видит свою квитанцию только с замаскированным кодом.")}</p>
          <div className="flex flex-wrap gap-2">{c.candidates.map((x) => <Button key={x.code} size="sm" variant={code === x.code ? "default" : "outline"} className="font-mono" onClick={() => setCode(x.code)}>{x.code}</Button>)}</div>
          {c.candidates.some((x) => x.code === code) && <Receipt c={c} code={code} />}
        </>)}
      </Card>
      {toast.node}
    </div>
  );
}

function Receipt({ c, code, masked }: { c: SealedContest; code: string; masked?: boolean }) {
  const L = useL();
  const s = useStore();
  const r = receipt(c, code);
  const [appeal, setAppeal] = useState("");
  const [sent, setSent] = useState(false);
  return (
    <div className="space-y-3 rounded-xl border border-dashed border-border p-4 text-sm">
      <div className="flex flex-wrap justify-between gap-2"><span className="font-mono font-semibold">{masked ? maskCode(code) : code}{masked && <span className="ml-2 font-sans text-xs font-normal text-muted-foreground">{L("sizning arizangiz", "ваша заявка")}</span>}</span><span className="font-mono text-xs">{L("Kvitansiya", "Квитанция")} #{short(r.hash)}</span></div>
      <p className={cn("flex items-center gap-2 font-medium", r.chain.ok && !r.changes.length ? "text-teal-700 dark:text-teal-300" : "text-red-600")}>
        {r.chain.ok && !r.changes.length ? <><BadgeCheck className="h-4 w-4" />{L("Muhrdan keyin hech bir ball o‘zgartirilmagan, zanjir butun", "После запечатывания ни один балл не менялся, цепочка цела")}</> : <><AlertTriangle className="h-4 w-4" />{r.chain.ok ? L(`Muhrdan keyin ${r.changes.length} ta o‘zgarish — apellyatsiya qilishingiz mumkin`, `После запечатывания ${r.changes.length} изменение(я) — вы можете подать апелляцию`) : L("Zanjir buzilgan!", "Цепочка нарушена!")}</>}
      </p>
      <ul className="space-y-1.5">{r.seals.map((sl) => (
        <li key={sl.id} className={cn("flex flex-wrap items-center justify-between gap-2 rounded-lg px-3 py-2", sl.change ? "bg-red-50 dark:bg-red-500/10" : "bg-muted/50")}>
          <span>{L("A'zo", "Член")} №{memberNo(c, sl.evaluatorId)} · {fmtDateTime(sl.ts)} · <b>{sealScore(sl)}</b>{sl.change && <> · {L("o‘zgartirildi", "изменено")} {sl.change.from} → {sl.change.to}: «{sl.change.reason}»</>}</span>
          <span className="font-mono text-xs text-muted-foreground">v{sl.version} {short(sl.hash)}</span>
        </li>
      ))}</ul>
      {!r.seals.length && <p className="text-muted-foreground">{L("Hali muhrlar yo‘q", "Печатей пока нет")}</p>}
      {r.changes.length > 0 && (sent
        ? <p className="flex items-center gap-2 text-teal-700 dark:text-teal-300"><CheckCircle2 className="h-4 w-4" />{L("Apellyatsiya qabul qilindi va kuzatuvchiga yuborildi.", "Апелляция принята и передана наблюдателю.")}</p>
        : <div className="flex flex-col gap-2 sm:flex-row"><Input value={appeal} onChange={(e) => setAppeal(e.target.value)} placeholder={L("Apellyatsiya matni", "Текст апелляции")} /><Button variant="outline" disabled={appeal.trim().length < 5} onClick={() => { s.audit({ action: "APPEAL_SUBMITTED", field: code, newValue: appeal.trim().slice(0, 300), reason: `Kvitansiya ${r.hash.slice(0, 12)}` }); setSent(true); }}>{L("Onlayn apellyatsiya", "Подать апелляцию онлайн")}</Button></div>)}
    </div>
  );
}

/* ───────── 5. The tamper attempt and what the observer sees ───────── */
function StepTamper({ c, switchTo }: { c: SealedContest; switchTo: (u: string, n: Step) => void }) {
  const L = useL();
  return (
    <div className="space-y-5">
      <Card className="space-y-2 border-red-500/30 p-5">
        <p className="flex items-center gap-2 font-semibold"><Gavel className="h-4 w-4 text-red-600" />{L("Ssenariy: komissiya a'zosi “o‘zinikini” ko‘tarmoqchi", "Сценарий: член комиссии хочет поднять балл «своему»")}</p>
        <ol className="list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
          <li>{L("Komissiya a'zosi bo‘lib kiring va istalgan kodni baholab muhrlang.", "Войдите членом комиссии и запечатайте балл любому коду.")} <Button size="sm" variant="outline" className="ml-1" onClick={() => switchTo("komissiya", 3)}>{L("Komissiya №1", "Член №1")}</Button></li>
          <li>{L("“Ballni o‘zgartirish” ni bosib, ballni ko‘taring — tizim sabab talab qiladi.", "Нажмите «Изменить балл» и поднимите его — система требует причину.")}</li>
          <li>{L("Shu yerga qayting: kuzatuvchi signalni, “o‘zinikini tortish” bayrog‘ini va nomzod kvitansiyasidagi o‘zgarishni ko‘radi.", "Вернитесь сюда: наблюдатель видит сигнал, флаг «тянет своего» и изменение в квитанции кандидата.")} <Button size="sm" variant="outline" className="ml-1" onClick={() => switchTo("auditor", 5)}>{L("Kuzatuvchi", "Наблюдатель")}</Button></li>
        </ol>
      </Card>
      <ObserverPanel c={c} />
    </div>
  );
}

/** What the independent observer (anti-corruption deputy / compliance) sees for this competition. */
export function ObserverPanel({ c }: { c: SealedContest }) {
  const s = useStore();
  const L = useL();
  const toast = useToast();
  const favor = favorFlags(c);
  const coi = coiFlags(c);
  const changes = c.seals.filter((x) => x.change);
  const fp = fingerprint(c);
  const chain = verifyChain(c.seals);
  const post = `HALOL KADRLAR · ${c.id} · ${new Date().toISOString().slice(0, 10)}\n${L("Kunlik zanjir izi", "Отпечаток журнала за день")}: ${fp}\n${L("Muhrlar", "Печатей")}: ${c.seals.length}`;
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <Card className="space-y-3 p-5">
        <p className="flex items-center gap-2 font-semibold"><AlertTriangle className="h-4 w-4 text-red-600" />{L("Muhrdan keyingi o‘zgarishlar", "Изменения после запечатывания")} <Badge variant="neutral">{changes.length}</Badge></p>
        {changes.length === 0 ? <p className="text-sm text-muted-foreground">{L("Hozircha yo‘q.", "Пока нет.")}</p> : (
          <ul className="space-y-2 text-sm">{changes.map((x) => (
            <li key={x.id} className="rounded-lg bg-red-50 p-3 dark:bg-red-500/10"><b>{evName(x.evaluatorId)}</b> → <span className="font-mono">{x.code}</span>: {x.change!.from} → <b>{x.change!.to}</b><br /><span className="text-muted-foreground">«{x.change!.reason}» · {fmtDateTime(x.ts)} · v{x.version} {short(x.hash)}</span></li>
          ))}</ul>
        )}
      </Card>
      <Card className="space-y-3 p-5">
        <p className="flex items-center gap-2 font-semibold"><Users className="h-4 w-4 text-red-600" />{L("“O‘zinikini tortish” bayrog‘i", "Флаг «тянет своего»")} <Badge variant="neutral">{favor.length}</Badge></p>
        <p className="text-xs text-muted-foreground">{L("Bir a'zo nomzodga boshqalardan 25+ ball yuqori qo‘ygan yoki muhrlangan ballni ko‘targan.", "Один член поставил кандидату на 25+ баллов выше остальных или поднял запечатанный балл.")}</p>
        {favor.length === 0 ? <p className="text-sm text-muted-foreground">{L("Topilmadi.", "Не найдено.")}</p> : (
          <ul className="space-y-2 text-sm">{favor.map((f) => (
            <li key={`${f.code}${f.evaluatorId}`} className="rounded-lg bg-red-50 p-3 dark:bg-red-500/10"><b>{evName(f.evaluatorId)}</b> → <span className="font-mono">{f.code}</span>: {f.own} {L("qarshi", "против")} {f.others} {L("boshqalarda", "у остальных")} (+{f.gap}){f.changedUp && <> · {L("muhrdan keyin ko‘targan", "поднял после печати")}</>}</li>
          ))}</ul>
        )}
      </Card>
      <Card className="space-y-3 p-5">
        <p className="flex items-center gap-2 font-semibold"><ShieldAlert className="h-4 w-4 text-amber-600" />{L("Manfaatlar to‘qnashuvi (avtomatik)", "Конфликт интересов (автоматически)")} <Badge variant="neutral">{coi.length}</Badge></p>
        <ul className="space-y-1.5 text-sm">{coi.map((f) => (
          <li key={`${f.code}${f.evaluatorId}`} className="flex flex-wrap justify-between gap-2 rounded-lg bg-muted/50 px-3 py-2"><span><b>{evName(f.evaluatorId)}</b> ↔ <span className="font-mono">{f.code}</span>: {L(f.field.uz, f.field.ru)} ({f.value})</span><span className="text-xs">{isRecused(c, f.code, f.evaluatorId) ? L("avtomatik chetlatildi", "отстранён автоматически") : L("kuzatuvda", "под наблюдением")}</span></li>
        ))}</ul>
        {coi.length === 0 && <p className="text-sm text-muted-foreground">{L("Topilmadi.", "Не найдено.")}</p>}
      </Card>
      <Card className="space-y-3 p-5">
        <p className="flex items-center gap-2 font-semibold"><Fingerprint className="h-4 w-4 text-brand" />{L("Kunlik izni e'lon qilish", "Публикация отпечатка дня")}</p>
        <p className="text-sm text-muted-foreground">{L("Har kuni oxirgi muhr xeshi universitet Telegram-kanalida e'lon qilinadi. Kimdir bazadan yozuvni o‘chirsa yoki o‘zgartirsa, iz mos kelmaydi — buni hamma ko‘radi. Bu blokcheyn emas, oddiy va bepul xesh-zanjir.", "Каждый день хэш последней печати публикуется в Telegram-канале вуза. Если кто-то удалит или изменит запись в базе, отпечаток не совпадёт — это увидят все. Это не блокчейн, а простая и бесплатная цепочка хэшей.")}</p>
        <pre className="whitespace-pre-wrap break-all rounded-lg bg-muted p-3 font-mono text-xs">{post}</pre>
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant="outline" onClick={() => { try { navigator.clipboard.writeText(post); toast.show(L("Nusxalandi", "Скопировано")); } catch {} }}><Copy className="h-3.5 w-3.5" />{L("Telegram uchun nusxalash", "Скопировать для Telegram")}</Button>
          <span className={cn("text-xs font-medium", chain.ok ? "text-teal-700 dark:text-teal-300" : "text-red-600")}>{chain.ok ? L("✓ zanjir qayta hisoblandi va mos keldi", "✓ цепочка пересчитана и совпала") : L("✗ zanjir buzilgan", "✗ цепочка нарушена")}</span>
        </div>
        {s.role === "admin" && <p className="text-xs text-muted-foreground">{L("Administrator signalni ko‘radi, lekin tasdiqlay olmaydi — buni faqat kuzatuvchi qiladi.", "Администратор видит сигналы, но подтвердить их не может — это делает только наблюдатель.")}</p>}
      </Card>
      {toast.node}
    </div>
  );
}
