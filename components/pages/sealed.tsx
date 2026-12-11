"use client";
import { AlertTriangle, BadgeCheck, CalendarClock, Mail, MessageSquare, Video, CheckCircle2, ClipboardCheck, Copy, Dices, EyeOff, Fingerprint, Gavel, KeyRound, Lock, Megaphone, ReceiptText, RotateCcw, Send, Timer, ShieldAlert, Unlock, UserRound, Users } from "lucide-react";
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { useL, useTx } from "@/components/method-test";
import { Badge, Button, Card, Input, Label, Table, Tabs, Td, Textarea, Th, useToast } from "@/components/ui/primitives";
import { useNavigate, useQuery } from "@/lib/nav";
import { customQuestion, coiFlags, progress, evaluatorName, inviteText, currentSeals, drawCheck, favorFlags, fingerprint, hhGap, isRecused, maskCode, QUESTION_BANK, ranking, receipt, sealScore, verifyChain, type InterviewQ, type SealedCandidate, type SealedContest } from "@/lib/sealed";
import { Circle, ListChecks, MessageSquareText } from "lucide-react";
import { useSlogan } from "@/lib/i18n";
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
  // Live site: one account = one application; a code remembered by a shared computer must not show someone else's.
  const me = s.live ? byAccount : byBrowser ?? (stored === "" ? undefined : byAccount);
  const remember = (code: string | null) => { try { localStorage.setItem(appKey(c), code ?? ""); } catch {} setStored(code ?? ""); };
  return { me, remember };
}

/** Main flow: a competition whose scores cannot be quietly changed. */
export default function SealedPage() {
  const s = useStore();
  const slogan = useSlogan();
  const L = useL();
  const tx = useTx();
  const q = useQuery();
  const navigate = useNavigate();
  const step = (Math.min(5, Math.max(1, Number(q.get("s")) || 1)) as Step);
  const go = (n: Step) => navigate(`/tanlov?s=${n}`);
  const c = s.sealed;
  const chain = verifyChain(c.seals);
  if (s.live) return <LiveTanlov />;
  async function switchTo(username: string, n: Step) { await s.login(username, DEMO_PASSWORD); navigate(`/tanlov?s=${n}`); }
  const cur = STEPS[step - 1];
  const roleOk = !cur.login || (cur.login === "admin" && s.role === "admin") || (cur.login === "nomzod" && (s.role === "candidate" || !s.user)) || (cur.login === "komissiya" && !!s.myEvaluatorId) || (cur.login === "auditor" && (s.role === "auditor" || s.role === "admin"));

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-brand">{tx(c.title)} · {c.id}</p>
          <h1 className="text-2xl font-semibold tracking-tight md:text-[28px]">{slogan.title}</h1>
          <p className="text-base font-medium text-brand">{slogan.sub}</p>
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
  const [qs, setQs] = useState<string[]>(QUESTION_BANK.slice(0, 5).map((q) => q.id));
  const [custom, setCustom] = useState<InterviewQ[]>([]);
  const [newQ, setNewQ] = useState("");
  const [published, setPublished] = useState<string | null>(null);
  const navigate = useNavigate();
  const viewAsCandidate = async () => { await s.login("nomzod", DEMO_PASSWORD); navigate("/tanlov?s=2"); };
  const publish = () => {
    const r = s.createSealed({ titleRu: title, titleUz: title, questionIds: qs, custom });
    toast.show(r.ok ? L("Tanlov e'lon qilindi", "Конкурс объявлен") : r.error, r.ok ? "ok" : "err");
    if (r.ok) { setPublished(title.trim()); setTitle(""); setCustom([]); try { window.scrollTo({ top: 0, behavior: "smooth" }); } catch {} }
  };
  const addQ = () => { if (!newQ.trim()) return; setCustom([...custom, customQuestion(newQ, custom.length + 1)]); setNewQ(""); };
  const live = s.live;
  const pool = s.data.users.filter((u) => u.role === "committee" && u.active);
  const form = s.allows("settings:manage") && (
    <Card className="space-y-3 p-5">
      <p className="font-semibold">{L("Yangi tanlov e'lon qilish", "Объявить новый конкурс")}</p>
      {live && c.id && <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:bg-amber-500/10 dark:text-amber-100">{L("Yangi tanlov joriy tanlov o‘rnini egallaydi.", "Новый конкурс заменит текущий.")}</p>}
      <div><Label>{L("Lavozim", "Должность")}</Label><Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={L("Masalan: dispetcher", "Например: диспетчер")} /></div>
      {live && (
        <div className="rounded-lg bg-muted/50 p-3 text-xs">
          <p className="font-medium">{L(`Qur'a puli: ${pool.length} komissiya a'zosi`, `Пул для жребия: членов комиссии — ${pool.length}`)}</p>
          {pool.length ? <p className="mt-1 text-muted-foreground">{pool.map((u) => u.fullName).join(", ")}</p>
            : <p className="mt-1 text-red-600">{L("Avval Sozlamalar → Foydalanuvchilar bo‘limida komissiya a'zolari hisoblarini yarating.", "Сначала создайте аккаунты членов комиссии: Настройки системы → Пользователи.")} <a href="/sozlamalar" className="font-medium underline">{L("Sozlamalar", "Открыть")}</a></p>}
        </div>
      )}
      <p className="text-xs text-muted-foreground">{L("Qur'a kalitini tizim yaratadi: hozir faqat uning muhri e'lon qilinadi, qur'a keyinroq alohida tugma bilan o‘tkaziladi.", "Ключ жребия создаёт система: сейчас публикуется только его печать, жребий проводится позже отдельной кнопкой.")}</p>
      <div><Label>{L("Savollar banki", "Банк вопросов")}</Label>
        <div className="space-y-1">{QUESTION_BANK.map((qq) => <label key={qq.id} className="flex items-start gap-2 text-xs"><input type="checkbox" className="mt-0.5" checked={qs.includes(qq.id)} onChange={(e) => setQs(e.target.checked ? [...qs, qq.id] : qs.filter((x) => x !== qq.id))} />{tx(qq.text)}</label>)}</div>
        {custom.length > 0 && <ul className="mt-2 space-y-1">{custom.map((qq) => <li key={qq.id} className="flex items-start gap-2 rounded-lg bg-brand-50 px-2 py-1 text-xs dark:bg-brand/15"><span className="flex-1">{qq.text.uz}</span><button type="button" className="text-muted-foreground hover:text-red-600" aria-label={L("O‘chirish", "Удалить")} onClick={() => setCustom(custom.filter((x) => x.id !== qq.id))}>✕</button></li>)}</ul>}
        <div className="mt-2 flex gap-2"><Input value={newQ} onChange={(e) => setNewQ(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") addQ(); }} placeholder={L("O‘z savolingizni yozing", "Напишите свой вопрос")} /><Button type="button" variant="outline" disabled={!newQ.trim()} onClick={addQ}>{L("Savol qo‘shish", "Добавить вопрос")}</Button></div>
        <p className="mt-1 text-[11px] text-muted-foreground">{L("O‘z savolingiz ham 1–5 ballik shkala bilan baholanadi: 1 — umumiy gaplar, 3 — qisman, 5 — aniq misol va natija.", "Свой вопрос оценивается по той же шкале 1–5: 1 — общие слова, 3 — частично, 5 — конкретный пример и результат.")}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button disabled={!title.trim() || (live && !pool.length)} onClick={publish}><Megaphone className="h-4 w-4" />{L("E'lon qilish", "Объявить конкурс")}</Button>
        {!live && <Button variant="ghost" onClick={() => { s.resetSealed(); toast.show(L("Demo tanlov tiklandi", "Демо-конкурс восстановлен")); }}><RotateCcw className="h-4 w-4" />{L("Demo’ni tiklash", "Сбросить демо")}</Button>}
      </div>
    </Card>
  );
  if (live && !c.id) return (
    <div className="grid gap-5 lg:grid-cols-[1fr_1fr]">
      <Card className="space-y-2 p-5 text-sm">
        <p className="flex items-center gap-2 font-semibold"><Megaphone className="h-4 w-4 text-brand" />{L("Hozircha tanlov yo‘q", "Конкурсов пока нет")}</p>
        <p className="text-muted-foreground">{L("1) Sozlamalarda komissiya a'zolari hisoblarini yarating. 2) Shu yerda lavozim va savollarni tanlab, tanlovni e'lon qiling. 3) Qur'ani o‘tkazing. Nomzodlar ro‘yxatdan o‘tib, ariza beradi.", "1) Создайте аккаунты членов комиссии в Настройках системы. 2) Здесь выберите должность и вопросы и объявите конкурс. 3) Проведите жребий. Кандидаты сами регистрируются и подают заявку.")}</p>
      </Card>
      {form}
      {toast.node}
    </div>
  );
  return (
    <div className="grid gap-5 lg:grid-cols-[1.2fr_1fr]">
      {!live && <ApplicantsCard c={c} />}
      {published && (
        <Card className="flex flex-wrap items-center justify-between gap-3 border-teal-600/30 bg-teal-50 p-4 text-sm text-teal-900 dark:bg-teal-500/10 dark:text-teal-100 lg:col-span-2">
          <span>{live ? L(`«${published}» tanlovi e'lon qilindi. Nomzodlar uni o‘z kabinetida ko‘radi va ariza beradi. Endi qur'ani o‘tkazing.`, `Конкурс «${published}» объявлен. Кандидаты увидят его в своём кабинете и подадут заявку. Теперь проведите жребий.`) : L(`«${published}» tanlovi e'lon qilindi va endi joriy tanlov shu. Nomi sahifa tepasida (${c.id}), savollari pastda. Nomzodlar unga 2-qadamda (“Nomzod: kod va test”) ariza beradi.`, `Конкурс «${published}» объявлен и теперь он текущий. Его название вверху страницы (${c.id}), вопросы ниже. Кандидаты подают заявку на шаге 2 («Кандидат: код и тест»).`)}</span>
          {!live && <Button size="sm" onClick={viewAsCandidate}><UserRound className="h-4 w-4" />{L("Nomzod sifatida ko‘rish", "Посмотреть как кандидат")}</Button>}
        </Card>
      )}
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
          <p className="text-sm text-muted-foreground">{L("Kalitni tizim tasodifiy yaratadi. E'lon paytida faqat uning muhri chiqadi, kalitning o‘zi qur'a vaqtida ochiladi. Shuning uchun kalitni oldindan hech kim bilmaydi va “kerakli” komissiyani tanlab bo‘lmaydi.", "Ключ генерирует система случайно. При объявлении публикуется только его печать, сам ключ раскрывается в момент жребия. Поэтому заранее ключ не знает никто и подобрать «нужную» комиссию нельзя.")}</p>
          <ul className="grid gap-1.5 text-sm">{c.pool.map((id) => (
            <li key={id} className={cn("flex items-center justify-between rounded-lg px-3 py-2", c.committee.includes(id) ? "bg-brand-50 font-medium dark:bg-brand/15" : "bg-muted/50 text-muted-foreground")}>
              <span>{evaluatorName(c, id)}</span>{c.committee.includes(id) ? <Badge>{L(`a'zo №${memberNo(c, id)}`, `член №${memberNo(c, id)}`)}</Badge> : <span className="text-xs">{L("pulda", "в пуле")}</span>}
            </li>
          ))}</ul>
          <DrawProof c={c} />
        </Card>
        {!live && <HhCard c={c} />}
        {form}
      </div>
      {toast.node}
    </div>
  );
}

/** Commit–reveal proof: hash published at announcement, key revealed at the draw, anyone can recompute. */
function DrawProof({ c }: { c: SealedContest }) {
  const s = useStore();
  const L = useL();
  const toast = useToast();
  const d = drawCheck(c);
  return (
    <div className="space-y-1.5 rounded-lg bg-muted/50 p-3 text-xs">
      {c.drawCommit && <p><span className="text-muted-foreground">{L("1. Kalit muhri oldindan e'lon qilingan", "1. Печать ключа опубликована заранее")}{c.commitAt && ` · ${fmtDateTime(c.commitAt)}`}:</span><br /><span className="break-all font-mono">{c.drawCommit}</span></p>}
      {d.drawn ? (<>
        <p><span className="text-muted-foreground">{L("2. Kalit qur'a vaqtida ochildi", "2. Ключ раскрыт в момент жребия")}{c.drawAt && ` · ${fmtDateTime(c.drawAt)}`}:</span><br /><span className="break-all font-mono">{c.drawSeed}</span></p>
        <p className={cn("flex items-center gap-1.5 font-medium", d.ok ? "text-teal-700 dark:text-teal-300" : "text-red-600")}>{d.ok ? <BadgeCheck className="h-4 w-4" /> : <AlertTriangle className="h-4 w-4" />}{d.ok ? L("sha256(kalit) = e'lon qilingan muhr. Kalit almashtirilmagan.", "sha256(ключ) = опубликованная печать. Ключ не подменён.") : L("Kalit muhrga mos emas!", "Ключ не совпадает с печатью!")}</p>
      </>) : (
        <div className="space-y-2">
          <p className="text-muted-foreground">{L("2. Kalit hali sir. Qur'a o‘tkazilganda ochiladi.", "2. Ключ пока секретный. Он раскроется при жребии.")}</p>
          {s.allows("settings:manage") && <Button size="sm" onClick={() => { const r = s.drawSealed(); toast.show(r.ok ? L("Qur'a o‘tkazildi, kalit ochildi", "Жребий проведён, ключ раскрыт") : r.error, r.ok ? "ok" : "err"); }}><Dices className="h-4 w-4" />{L("Qur'ani o‘tkazish", "Провести жребий")}</Button>}
        </div>
      )}
      {toast.node}
    </div>
  );
}

/** hh.uz import: the system, not HR, sends every applicant the contest link, and logs it. */
function HhCard({ c }: { c: SealedContest }) {
  const s = useStore();
  const L = useL();
  const toast = useToast();
  const g = hhGap(c);
  const list = c.hh ?? [];
  return (
    <Card className="space-y-3 p-5">
      <p className="flex items-center gap-2 font-semibold"><Send className="h-4 w-4 text-brand" />{L("hh.uz arizalari: havolani tizim yuboradi", "Отклики с hh.uz: ссылку отправляет система")}</p>
      <p className="text-sm text-muted-foreground">{L("HR kimga havola yuborishni tanlay olmaydi. hh'dagi har bir arizachi havolani avtomatik oladi, har bir yuborish jurnalga yoziladi.", "HR не выбирает, кому отправить ссылку. Каждый откликнувшийся на hh получает её автоматически, каждая отправка пишется в журнал.")}</p>
      <div className="grid grid-cols-3 gap-2 text-center text-xs">
        <div className="rounded-lg bg-muted/50 p-2"><p className="text-lg font-bold tabular-nums">{g.imported}</p>{L("hh'da ariza", "откликов на hh")}</div>
        <div className="rounded-lg bg-muted/50 p-2"><p className="text-lg font-bold tabular-nums text-teal-700 dark:text-teal-300">{g.invited}</p>{L("havola yuborildi", "ссылок отправлено")}</div>
        <div className={cn("rounded-lg p-2", g.flag ? "bg-amber-50 dark:bg-amber-500/10" : "bg-muted/50")}><p className="text-lg font-bold tabular-nums">{g.participants}</p>{L("tanlovda", "в конкурсе")}</div>
      </div>
      {list.length > 0 && <ul className="max-h-40 space-y-1 overflow-y-auto text-xs">{[...list].reverse().map((x) => (
        <li key={x.id} className="flex flex-wrap justify-between gap-2 rounded-lg bg-muted/40 px-3 py-1.5"><span>{x.name} · {x.channel}</span><span className="text-muted-foreground">{L("tizim yubordi", "отправила система")} · {fmtDateTime(x.invitedAt)}</span></li>
      ))}</ul>}
      {s.role === "admin" && <Button size="sm" variant="outline" onClick={() => { const r = s.importHh(); toast.show(r.ok ? L(`${r.count} ta yangi ariza, havolalar yuborildi`, `${r.count} новых откликов, ссылки отправлены`) : r.error, r.ok ? "ok" : "err"); }}><Send className="h-4 w-4" />{L("hh'dan yangi arizalarni olish", "Подтянуть новые отклики с hh")}</Button>}
      {toast.node}
    </Card>
  );
}

/* ───────── 2. Candidate: code + automatic test ───────── */
function StepCandidate({ c }: { c: SealedContest }) {
  const s = useStore();
  const L = useL();
  const toast = useToast();
  const tx = useTx();
  const { me, remember } = useMyApplication(c);
  const [form, setForm] = useState({ fullName: s.live ? s.user?.fullName ?? "" : "", district: "", employer: "", contact: s.live ? s.user?.phone ?? s.user?.email ?? "" : "" });

  if (!me) return (
    <div className="grid gap-5 lg:grid-cols-2">
      <Card className="space-y-3 p-5">
        <p className="rounded-lg bg-brand-50 px-3 py-2 text-sm dark:bg-brand/15">{L("Tanlov", "Конкурс")}: <b>{tx(c.title)}</b></p>
        <p className="font-semibold">{L("Ro‘yxatdan o‘tish", "Регистрация кандидата")}</p>
        <div><Label>{L("Ism va familiya", "Имя и фамилия")}</Label><Input value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} placeholder="Ali Nazarov" /></div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div><Label>{L("Yashash tumani", "Район проживания")}</Label><Input value={form.district} onChange={(e) => setForm({ ...form, district: e.target.value })} placeholder="Chilonzor" /></div>
          <div><Label>{L("Oldingi ish joyi", "Прошлое место работы")}</Label><Input value={form.employer} onChange={(e) => setForm({ ...form, employer: e.target.value })} placeholder="TDTrU" /></div>
        </div>
        <div><Label>{L("Telefon yoki e-mail (suhbatga taklif uchun)", "Телефон или e-mail (для приглашения на собеседование)")}</Label><Input value={form.contact} onChange={(e) => setForm({ ...form, contact: e.target.value })} placeholder="+998 90 123 45 67" /></div>
        <Button onClick={() => { const r = s.registerSealed(form); if (!r.ok) return toast.show(r.error, "err"); remember(r.code!); }}><KeyRound className="h-4 w-4" />{L("Kod olish", "Получить код")}</Button>
      </Card>
      <Card className="space-y-2 p-5 text-sm text-muted-foreground">
        <p className="flex items-center gap-2 font-semibold text-foreground"><EyeOff className="h-4 w-4 text-brand" />{L("Komissiya ismingizni ko‘rmaydi", "Комиссия не увидит ваше имя")}</p>
        <p>{L("Har bir tanlov uchun yangi kod yaratiladi, hatto o‘sha akkaunt uchun ham. To‘liq kodni faqat komissiya ko‘radi; siz faqat oxirgi 2 belgini ko‘rasiz (HK-••••75). Shuning uchun kodni komissiya a'zosiga aytib, “o‘zimnikini” ko‘rsatib bo‘lmaydi.", "Для каждого конкурса создаётся новый код, даже для того же аккаунта. Полный код видит только комиссия, вы видите лишь 2 последних символа (HK-••••75). Поэтому назвать свой код члену комиссии и «показать, кто я» невозможно.")}</p>
        {s.live ? <p>{L("Tuman va oldingi ish joyi manfaatlar to‘qnashuvini avtomatik tekshirish uchun kerak: komissiya a'zosi bilan moslik bo‘lsa, u sizni baholamaydi.", "Район и прошлое место работы нужны для автоматической проверки конфликта интересов: если совпадёт с членом комиссии, он вас не оценивает.")}</p>
          : <p>{L("Demo uchun: oldingi ish joyiga “TDTrU” deb yozing — tizim shu yerda ishlaydigan komissiya a'zosini bu kodni baholashdan chetlatadi.", "Для демо: в «Прошлом месте работы» укажите «TDTrU» — система отстранит члена комиссии, который там работает, от оценки этого кода.")}</p>}
      </Card>
      {toast.node}
    </div>
  );

  return (
    <div className="grid gap-5 lg:grid-cols-[320px_1fr]">
      <Card className="space-y-3 p-5 text-center">
        <p className="text-xs uppercase tracking-wide text-muted-foreground">{L("Sizning kodingiz (shu tanlov uchun)", "Ваш код (только для этого конкурса)")}</p>
        <p className="font-mono text-4xl font-bold tracking-wider text-brand">{maskCode(me.code)}</p>
        {!s.live && <Button variant="ghost" size="sm" onClick={() => remember(null)}>{L("Boshqa nomzod", "Другой кандидат")}</Button>}
      </Card>
      {me.test ? (
        <Card className="space-y-2 p-5">
          <p className="flex items-center gap-2 font-semibold"><CheckCircle2 className="h-5 w-5 text-teal-600" />{L(`Test tugadi: ${me.test.score} ball (100 dan)`, `Тест завершён: ${me.test.score} баллов из 100`)}</p>
          <p className="text-sm text-muted-foreground">{L(`${me.test.total} savoldan ${me.test.correct} tasiga to‘g‘ri javob berdingiz · ${durUz(me.test.durationSec)}`, `Правильных ответов: ${me.test.correct} из ${me.test.total} · ${durRu(me.test.durationSec)}`)}</p>
          <p className="text-sm text-muted-foreground">{L("Bu ballni hech kim o‘zgartira olmaydi.", "Этот балл никто не может изменить.")}</p>
          <p className="text-sm">{c.stage === "revealed" ? L("Tanlov yakunlandi: natija pastda.", "Конкурс завершён: результат ниже.") : L("Keyingi bosqich: komissiya bilan suhbat.", "Следующий этап: собеседование с комиссией.")}</p>
        </Card>
      ) : (
        <TimedTest code={me.code} />
      )}
      {me.test && c.stage !== "revealed" && <MyInterview cand={me} />}
      {toast.node}
    </div>
  );
}

/* Test runner: one question at a time, a timer per question, no going back, leaving the page is logged. */
const PER_Q = 45;
const durUz = (sec: number) => (sec >= 60 ? `${Math.floor(sec / 60)} daqiqa ${sec % 60} soniya` : `${sec} soniya`);
const durRu = (sec: number) => (sec >= 60 ? `${Math.floor(sec / 60)} мин ${sec % 60} с` : `${sec} с`);
function TimedTest({ code }: { code: string }) {
  const s = useStore();
  const L = useL();
  const toast = useToast();
  const order = useMemo(() => [...TEST_QUESTIONS.keys()].sort(() => Math.random() - 0.5), []);
  const [pos, setPos] = useState(0);
  const [ans, setAns] = useState<Record<number, number>>({});
  const [left, setLeft] = useState(PER_Q);
  const [timeouts, setTimeouts] = useState(0);
  const [leaves, setLeaves] = useState(0);
  const [started] = useState(() => Date.now());
  const finished = useRef(false);
  const qi = order[pos];

  useEffect(() => {
    let away = false;
    const gone = () => { if (!away) { away = true; setLeaves((n) => n + 1); } };
    const back = () => { away = false; };
    const vis = () => (document.visibilityState === "hidden" ? gone() : back());
    document.addEventListener("visibilitychange", vis);
    window.addEventListener("blur", gone);
    window.addEventListener("focus", back);
    return () => { document.removeEventListener("visibilitychange", vis); window.removeEventListener("blur", gone); window.removeEventListener("focus", back); };
  }, []);
  useEffect(() => { const id = setInterval(() => setLeft((x) => x - 1), 1000); return () => clearInterval(id); }, []);

  function advance(timedOut: boolean) {
    if (finished.current) return;
    const t = timeouts + (timedOut ? 1 : 0);
    if (timedOut) setTimeouts(t);
    if (pos + 1 < order.length) { setPos(pos + 1); setLeft(PER_Q); return; }
    finished.current = true;
    const correct = TEST_QUESTIONS.filter((tq, i) => ans[i] === tq.answer).length;
    const r = s.submitSealedTest(code, correct, TEST_QUESTIONS.length, Math.round((Date.now() - started) / 1000), { tabLeaves: leaves, timeouts: t, perQuestionSec: PER_Q });
    if (!r.ok) toast.show(r.error, "err");
  }
  useEffect(() => { if (left <= 0) advance(true); }, [left]); // eslint-disable-line react-hooks/exhaustive-deps

  const q = TEST_QUESTIONS[qi];
  return (
    <Card className="space-y-4 p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-semibold">{L(`Savol ${pos + 1} / ${order.length}`, `Вопрос ${pos + 1} из ${order.length}`)}</p>
        <span className={cn("flex items-center gap-1 rounded-full px-2.5 py-1 font-mono text-sm tabular-nums", left <= 10 ? "bg-red-50 text-red-600 dark:bg-red-500/10" : "bg-muted")}><Timer className="h-4 w-4" />{Math.max(0, left)} s</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-muted"><div className={cn("h-full transition-all", left <= 10 ? "bg-red-500" : "bg-brand")} style={{ width: `${(Math.max(0, left) / PER_Q) * 100}%` }} /></div>
      <p className="text-sm font-medium">{q.q}</p>
      <div className="grid gap-1.5 sm:grid-cols-2">{q.options.map((o, j) => (
        <label key={j} className={cn("flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm", ans[qi] === j ? "border-brand bg-brand-50 dark:bg-brand/15" : "border-border")}><input type="radio" name={`q${qi}`} className="accent-brand" checked={ans[qi] === j} onChange={() => setAns({ ...ans, [qi]: j })} />{o}</label>
      ))}</div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">{L(`Har bir savolga ${PER_Q} soniya, orqaga qaytib bo‘lmaydi. Vaqt tugasa, savol javobsiz o‘tadi.`, `На каждый вопрос ${PER_Q} секунд, вернуться назад нельзя. Если время вышло, вопрос уходит без ответа.`)}</p>
        <Button disabled={ans[qi] === undefined} onClick={() => advance(false)}>{pos + 1 < order.length ? L("Keyingi", "Далее") : L("Topshirish", "Сдать тест")}</Button>
      </div>
      {leaves > 0 && <p className="flex items-center gap-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:bg-amber-500/10 dark:text-amber-100"><AlertTriangle className="h-4 w-4" />{L(`Test sahifasidan chiqish qayd etildi: ${leaves} marta. Bu komissiya va kuzatuvchiga ko‘rinadi.`, `Уход со страницы теста записан: ${leaves} раз(а). Это увидят комиссия и наблюдатель.`)}</p>}
      {toast.node}
    </Card>
  );
}

/* ───────── 3. Committee: code only, structured interview, seal ───────── */
function StepCommittee({ c, switchTo }: { c: SealedContest; switchTo?: (u: string, n: Step) => void }) {
  const s = useStore();
  const L = useL();
  const eid = s.myEvaluatorId;
  const [sel, setSel] = useState<string | null>(null);
  if (!eid) return null;
  const inCommittee = c.committee.includes(eid);
  const cur = currentSeals(c);
  const mineTodo = progress(c).byMember.find((m) => m.eid === eid);
  // open the first code this member still has to score
  const code = sel ?? mineTodo?.todo[0] ?? c.candidates[0]?.code;
  return (
    <div className="space-y-4">
      <Card className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
        <span><b>{s.user?.fullName}</b> · {inCommittee ? L(`komissiya a'zosi №${memberNo(c, eid)} (qur'a bilan)`, `член комиссии №${memberNo(c, eid)} (по жребию)`) : L("komissiyaga tushmagan", "не в комиссии")}</span>
        {inCommittee && mineTodo && (mineTodo.todo.length
          ? <Badge variant="neutral" className="text-amber-700">{L(`Baholash kerak: ${mineTodo.todo.length} / ${mineTodo.total}`, `Осталось оценить: ${mineTodo.todo.length} из ${mineTodo.total}`)}</Badge>
          : mineTodo.total > 0 && <Badge>{L("Hammasi baholandi ✓", "Все оценки запечатаны ✓")}</Badge>)}
        {switchTo && <span className="flex gap-1">{["komissiya", "komissiya2", "komissiya3"].map((u, i) => <Button key={u} size="sm" variant={s.user?.username === u ? "default" : "outline"} onClick={() => switchTo(u, 3)}>№{i + 1}</Button>)}</span>}
      </Card>
      {!inCommittee ? null : c.candidates.length === 0 && <Card className="p-5 text-sm text-muted-foreground">{L("Hali ariza yo‘q. Nomzodlar ariza berib, testni topshirgach, ularning kodlari shu yerda chiqadi.", "Заявок пока нет. Когда кандидаты подадут заявку и сдадут тест, их коды появятся здесь.")}</Card>}
      {inCommittee && c.candidates.length > 0 && (
      <div className="grid gap-4 lg:grid-cols-[260px_1fr]">
        <Card className="divide-y divide-border">
          {c.candidates.map((cand) => {
            const mine = cur.find((x) => x.code === cand.code && x.evaluatorId === eid);
            const rec = isRecused(c, cand.code, eid);
            return (
              <button key={cand.code} onClick={() => setSel(cand.code)} className={cn("flex w-full items-center justify-between px-4 py-3 text-left", code === cand.code ? "bg-brand-50 dark:bg-brand/15" : "hover:bg-muted")}>
                <span><span className="block font-mono font-semibold">{cand.code}</span><span className="text-xs text-muted-foreground">{rec ? L("baholamaysiz", "вы не оцениваете") : mine ? L("muhrlangan", "запечатано") : cand.test ? L("baholash kerak", "нужно оценить") : L("test hali topshirilmagan", "тест ещё не сдан")}</span></span>
                {rec ? <Badge variant="neutral">{L("chetlatildi", "отстранён")}</Badge> : mine ? <Lock className="h-4 w-4 text-teal-600" /> : <span className="h-2 w-2 rounded-full bg-amber-500" />}
              </button>
            );
          })}
        </Card>
        {code && <InterviewForm key={`${code}:${eid}`} c={c} code={code} eid={eid} />}
      </div>
      )}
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
  const [note, setNote] = useState("");
  const [coiOpen, setCoiOpen] = useState(false);
  const [coiWhy, setCoiWhy] = useState("");
  const flag = coiFlags(c).find((f) => f.code === code && f.evaluatorId === eid);
  const declared = c.recusals?.find((r) => r.code === code && r.evaluatorId === eid);
  if (isRecused(c, code, eid)) return (
    <Card className="flex gap-3 p-5 text-sm"><ShieldAlert className="h-5 w-5 shrink-0 text-amber-600" /><div>
      <p className="font-semibold">{declared ? L("Siz bu kod bo‘yicha manfaatlar to‘qnashuvini ma'lum qildingiz", "Вы заявили конфликт интересов по этому коду") : L("Tizim sizni bu kod bo‘yicha chetlatdi", "Система отстранила вас от оценки этого кода")}</p>
      <p className="text-muted-foreground">{declared ? L(`Sabab: «${declared.reason}». Bu kodni qolgan a'zolar baholaydi, kuzatuvchi xabardor.`, `Причина: «${declared.reason}». Этот код оценят остальные члены комиссии, наблюдатель уведомлён.`) : L("Siz nomzodning ish joyida ishlaysiz. Bu kodni qolgan a'zolar baholaydi; nomzod ismi sizga ochilmaydi.", "Вы работаете там же, где кандидат. Этот код оценят остальные члены комиссии; имя кандидата вам не раскрывается.")}</p>
      <p className="mt-1 text-muted-foreground">{L("Chapdagi ro‘yxatdan keyingi kodni tanlang.", "Выберите следующий код в списке слева.")}</p>
    </div></Card>
  );
  const locked = !!sealed && !editing;
  const cand = c.candidates.find((x) => x.code === code);
  return (
    <div className="space-y-4">
    {cand && <ScheduleInterview c={c} cand={cand} />}
    <Card className="space-y-4 p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-semibold">{L("Suhbat", "Интервью")}: <span className="font-mono">{code}</span></p>
        {sealed && <span className="flex items-center gap-1.5 rounded-lg bg-teal-50 px-2 py-1 font-mono text-xs text-teal-800 dark:bg-teal-500/10 dark:text-teal-200"><Lock className="h-3.5 w-3.5" />{L("muhr", "печать")} v{sealed.version} · {short(sealed.hash)}</span>}
      </div>
      {(() => { const tt = c.candidates.find((x) => x.code === code)?.test; return tt && ((tt.tabLeaves ?? 0) > 0 || (tt.timeouts ?? 0) > 0) ? <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:bg-amber-500/10 dark:text-amber-100">{L(`Test signali (verdikt emas): sahifadan ${tt.tabLeaves ?? 0} marta chiqqan, ${tt.timeouts ?? 0} savolda vaqt tugagan. Suhbatda bilimini aniqlashtiring.`, `Сигнал теста (не вердикт): уходил со страницы ${tt.tabLeaves ?? 0} раз, на ${tt.timeouts ?? 0} вопросах вышло время. Уточните знания на интервью.`)}</p> : null; })()}
      {flag && <p className="text-xs text-muted-foreground">{L("Eslatma: tizim kichik moslikni qayd etdi (kuzatuvchiga ko‘rinadi).", "Примечание: система отметила слабое совпадение (видно наблюдателю).")}</p>}
      {!cand?.test && !sealed && <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:bg-amber-500/10 dark:text-amber-100">{L("Nomzod testni hali topshirmagan. Odatda avval test, keyin suhbat bo‘ladi.", "Кандидат ещё не сдал тест. Обычно сначала тест, потом собеседование.")}</p>}
      <p className="rounded-lg bg-muted/50 px-3 py-2 text-xs text-muted-foreground">{L("Qanday baholanadi: suhbatda har bir savolni bering, javobga qarab 1 dan 5 gacha ball qo‘ying (1, 3, 5 uchun namunalar pastda). Keyin qisqa izoh yozib “Muhrlash”ni bosing. Muhrlangan ballni jimgina o‘zgartirib bo‘lmaydi.", "Как оценивать: на собеседовании задайте каждый вопрос и поставьте 1–5 по ответу (образцы для 1, 3 и 5 под вопросом). Затем напишите короткое пояснение и нажмите «Запечатать». Запечатанный балл нельзя тихо изменить.")}</p>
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
      {sealed?.note && <p className="flex gap-2 rounded-lg bg-muted/50 px-3 py-2 text-sm"><MessageSquareText className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" /><span><span className="text-muted-foreground">{L("Sizning izohingiz", "Ваше пояснение")}:</span> {sealed.note}</span></p>}
      {!sealed && (<>
        <div><Label>{L("Izoh: nima uchun shu ball (majburiy, nomzod va kuzatuvchi ko‘radi)", "Пояснение: почему такой балл (обязательно, увидят кандидат и наблюдатель)")}</Label>
          <Textarea value={note} maxLength={600} onChange={(e) => setNote(e.target.value)} placeholder={L("Masalan: aniq misollar keltirdi, lekin 5-savolda rasmiy tartibni bilmadi", "Например: привёл конкретные примеры, но в вопросе 5 не знал официального порядка")} /></div>
        <div className="flex flex-wrap items-center gap-2">
          <Button size="lg" disabled={ans.some((x) => !x) || note.trim().length < 10} onClick={() => { const r = s.sealInterview(code, ans, note); toast.show(r.ok ? L(`Muhrlandi: ${short(r.hash!)}`, `Запечатано: ${short(r.hash!)}`) : r.error, r.ok ? "ok" : "err"); }}><Lock className="h-4 w-4" />{L("Muhrlash", "Запечатать")}</Button>
          {(ans.some((x) => !x) || note.trim().length < 10) && <span className="text-xs text-muted-foreground">{ans.some((x) => !x) ? L(`Har bir savolga ball qo‘ying (${ans.filter((x) => !x).length} ta qoldi)`, `Поставьте балл каждому вопросу (осталось ${ans.filter((x) => !x).length})`) : L("Izoh yozing (kamida 10 belgi)", "Напишите пояснение (от 10 символов)")}</span>}
        </div>
        <div className="border-t border-border pt-3">
          {!coiOpen ? <button type="button" className="text-xs font-medium text-muted-foreground underline hover:text-foreground" onClick={() => setCoiOpen(true)}>{L("Nomzodni tanidim / manfaatlar to‘qnashuvi bor", "Я узнал кандидата / есть конфликт интересов")}</button> : (
            <div className="space-y-2 rounded-xl border border-amber-500/40 bg-amber-50 p-3 text-sm dark:bg-amber-500/10">
              <p>{L("Bu kodni baholamaysiz, uni qolgan a'zolar baholaydi. Kuzatuvchi sababini ko‘radi.", "Вы не будете оценивать этот код, его оценят остальные. Наблюдатель увидит причину.")}</p>
              <Input value={coiWhy} maxLength={300} onChange={(e) => setCoiWhy(e.target.value)} placeholder={L("Masalan: sobiq hamkasbim", "Например: бывший коллега")} />
              <div className="flex gap-2"><Button size="sm" variant="outline" disabled={coiWhy.trim().length < 5} onClick={() => { const r = s.declareConflict(code, coiWhy); toast.show(r.ok ? L("Qayd etildi: siz bu kodni baholamaysiz", "Записано: вы не оцениваете этот код") : r.error, r.ok ? "ok" : "err"); }}><ShieldAlert className="h-4 w-4" />{L("Ma'lum qilish", "Заявить")}</Button><Button size="sm" variant="ghost" onClick={() => setCoiOpen(false)}>{L("Bekor", "Отмена")}</Button></div>
            </div>
          )}
        </div>
      </>)}
      {sealed && !editing && c.stage !== "revealed" && <Button variant="outline" onClick={() => setEditing(true)}><Unlock className="h-4 w-4" />{L("Ballni o‘zgartirish…", "Изменить балл…")}</Button>}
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
    </div>
  );
}

/* ───────── Online interview: time + meeting link ───────── */
const toLocalInput = (iso?: string) => {
  if (!iso) return "";
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};
const whenText = (iso: string, ru: boolean) => new Date(iso).toLocaleString(ru ? "ru-RU" : "uz-UZ", { weekday: "short", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });

/** Committee member / admin picks the interview time; the system creates the meeting room. */
function ScheduleInterview({ c, cand }: { c: SealedContest; cand: SealedCandidate }) {
  const s = useStore();
  const L = useL();
  const toast = useToast();
  const ru = L("uz", "ru") === "ru";
  const [at, setAt] = useState(toLocalInput(cand.interview?.at));
  const [link, setLink] = useState("");
  useEffect(() => { setAt(toLocalInput(cand.interview?.at)); }, [cand.code, cand.interview?.at]);
  const iv = cand.interview;
  return (
    <Card className="space-y-3 p-5">
      <p className="flex items-center gap-2 font-semibold"><CalendarClock className="h-4 w-4 text-brand" />{L("Onlayn suhbat vaqti", "Время онлайн-собеседования")}: <span className="font-mono">{cand.code}</span></p>
      {iv ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-teal-50 px-3 py-2 text-sm text-teal-900 dark:bg-teal-500/10 dark:text-teal-100">
          <span><b>{whenText(iv.at, ru)}</b> · {L("nomzod havolani o‘z kabinetida ko‘radi", "кандидат видит ссылку в своём кабинете")}{iv.sentAt ? ` · ${L("taklif yuborildi", "приглашение отправлено")} (${iv.sentVia})` : ""}</span>
          <a href={iv.link} target="_blank" rel="noreferrer"><Button size="sm"><Video className="h-4 w-4" />{L("Uchrashuvga kirish", "Войти во встречу")}</Button></a>
        </div>
      ) : <p className="text-sm text-muted-foreground">{L("Vaqtni tanlang — tizim uchrashuv xonasini yaratadi va havola nomzod kabinetida chiqadi.", "Выберите время — система создаст комнату встречи, и ссылка появится в кабинете кандидата.")}</p>}
      <div className="grid gap-2 sm:grid-cols-[1fr_1.4fr_auto] sm:items-end">
        <div><Label>{L("Sana va vaqt", "Дата и время")}</Label><Input type="datetime-local" value={at} onChange={(e) => setAt(e.target.value)} /></div>
        <div><Label>{L("O‘z havolangiz (ixtiyoriy: Zoom, Google Meet)", "Своя ссылка (необязательно: Zoom, Google Meet)")}</Label><Input value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://…" /></div>
        <Button disabled={!at} onClick={() => { const r = s.scheduleInterview(cand.code, new Date(at).toISOString(), link); toast.show(r.ok ? L("Vaqt belgilandi", "Время назначено") : r.error, r.ok ? "ok" : "err"); if (r.ok) setLink(""); }}><CalendarClock className="h-4 w-4" />{iv ? L("O‘zgartirish", "Изменить") : L("Belgilash", "Назначить")}</Button>
      </div>
      {toast.node}
    </Card>
  );
}

/** Candidate's own invitation: time and the meeting button. */
function MyInterview({ cand }: { cand: SealedCandidate }) {
  const L = useL();
  const ru = L("uz", "ru") === "ru";
  const [nowMs, setNow] = useState(() => Date.now());
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), 30000); return () => clearInterval(id); }, []);
  const iv = cand.interview;
  if (!iv) return (
    <Card className="flex gap-3 p-5 text-sm lg:col-start-2"><CalendarClock className="h-5 w-5 shrink-0 text-muted-foreground" /><div><p className="font-semibold">{L("Suhbat vaqti hali belgilanmagan", "Время собеседования ещё не назначено")}</p><p className="text-muted-foreground">{L("Komissiya vaqtni tanlagach, uchrashuv havolasi shu yerda chiqadi" + (cand.contact ? " va sizga yuboriladi." : "."), "Когда комиссия выберет время, ссылка на встречу появится здесь" + (cand.contact ? " и придёт вам." : "."))}</p></div></Card>
  );
  const start = new Date(iv.at).getTime();
  const mins = Math.round((start - nowMs) / 60000);
  const open = mins <= 15;
  return (
    <Card className="space-y-3 border-brand/40 p-5 lg:col-start-2">
      <p className="flex items-center gap-2 font-semibold"><Video className="h-5 w-5 text-brand" />{L("Sizni suhbatga taklif qilishdi", "Вас пригласили на собеседование")}</p>
      <p className="text-2xl font-bold">{whenText(iv.at, ru)}</p>
      <p className="text-sm text-muted-foreground">{mins > 0 ? L(`Boshlanishiga ${mins >= 120 ? `${Math.round(mins / 60)} soat` : `${mins} daqiqa`} qoldi. Tugma 15 daqiqa oldin faollashadi.`, `До начала ${mins >= 120 ? `${Math.round(mins / 60)} ч` : `${mins} мин`}. Кнопка станет активной за 15 минут.`) : L("Suhbat vaqti keldi.", "Время собеседования наступило.")}</p>
      {open ? <a href={iv.link} target="_blank" rel="noreferrer"><Button size="lg"><Video className="h-4 w-4" />{L("Uchrashuvga kirish", "Войти во встречу")}</Button></a> : <Button size="lg" disabled><Video className="h-4 w-4" />{L("Uchrashuvga kirish", "Войти во встречу")}</Button>}
      <p className="text-xs text-muted-foreground">{L("Uchrashuv brauzerda ochiladi, dastur o‘rnatish shart emas. Kamera va mikrofonga ruxsat bering.", "Встреча откроется в браузере, ничего устанавливать не нужно. Разрешите доступ к камере и микрофону.")}</p>
    </Card>
  );
}

/** Admin (HR) view: every application in one list, by code only. Name and contact are never shown here. */
function ApplicantsCard({ c }: { c: SealedContest }) {
  const s = useStore();
  const L = useL();
  const toast = useToast();
  const ru = L("uz", "ru") === "ru";
  const [busy, setBusy] = useState<string | null>(null);
  if (!s.allows("settings:manage")) return null;
  // Live site: the browser has no phone or e-mail at all. The server returns the SMS / e-mail link
  // for this code and the page opens it at once, without showing the number.
  const send = async (x: SealedCandidate) => {
    const text = inviteText(c, x, ru ? "ru" : "uz");
    if (!s.live) {
      if (!x.contact) return;
      const isMail = x.contact.includes("@");
      s.markInviteSent(x.code, isMail ? "e-mail" : "SMS");
      window.location.href = isMail
        ? `mailto:${encodeURIComponent(x.contact)}?subject=${encodeURIComponent("HALOL KADRLAR")}&body=${encodeURIComponent(text)}`
        : `sms:${x.contact.replace(/[^0-9+]/g, "")}?body=${encodeURIComponent(text)}`;
      return;
    }
    setBusy(x.code);
    try {
      const res = await fetch("/api/contact", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code: x.code, text }) });
      const body = await res.json().catch(() => ({}));
      if (!res.ok || !body.href) { toast.show(body.error ?? L("Yuborib bo‘lmadi", "Не удалось отправить"), "err"); return; }
      s.markInviteSent(x.code, body.via === "e-mail" ? "e-mail" : "SMS");
      window.location.href = body.href;
    } catch { toast.show(L("Server bilan aloqa yo‘q", "Нет связи с сервером"), "err"); }
    finally { setBusy(null); }
  };
  // Interview time can be set from this list until the results are revealed.
  const open = c.stage === "revealed";
  const [planning, setPlanning] = useState<string | null>(null);
  return (
    <Card className="space-y-3 p-5 lg:col-span-2">
      <p className="flex items-center gap-2 font-semibold"><Users className="h-4 w-4 text-brand" />{L(`Arizalar (${c.candidates.length})`, `Заявки (${c.candidates.length})`)}</p>
      {c.candidates.length === 0 ? <p className="text-sm text-muted-foreground">{L("Hali ariza yo‘q.", "Заявок пока нет.")}</p> : (
        <div className="overflow-x-auto">
          <Table>
            <thead><tr><Th>{L("Kod", "Код")}</Th><Th>{L("Test", "Тест")}</Th><Th>{L("Suhbat", "Собеседование")}</Th><Th>{L("Taklif", "Приглашение")}</Th></tr></thead>
            <tbody>{c.candidates.map((x) => {
              const iv = x.interview;
              const via = x.contactVia ?? (x.contact ? (x.contact.includes("@") ? "e-mail" : "SMS") : undefined);
              return (
                <Fragment key={x.code}>
                <tr>
                  <Td className="font-mono text-xs">{x.code}</Td>
                  <Td>{x.test ? x.test.score : <span className="text-muted-foreground">—</span>}</Td>
                  <Td className="text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      {iv ? whenText(iv.at, ru) : <span className="text-muted-foreground">{L("belgilanmagan", "не назначено")}</span>}
                      {!open && <Button size="sm" variant="outline" onClick={() => setPlanning(planning === x.code ? null : x.code)}><CalendarClock className="h-4 w-4" />{planning === x.code ? L("Yopish", "Закрыть") : iv ? L("O‘zgartirish", "Изменить") : L("Vaqt belgilash", "Назначить время")}</Button>}
                    </div>
                  </Td>
                  <Td>{iv && via ? (
                    <Button size="sm" disabled={busy === x.code} variant={iv.sentAt ? "outline" : "default"} onClick={() => void send(x)}>{via === "e-mail" ? <Mail className="h-4 w-4" /> : <MessageSquare className="h-4 w-4" />}{iv.sentAt ? L("Qayta yuborish", "Отправить ещё раз") : via}</Button>
                  ) : <span className="text-xs text-muted-foreground">{iv ? L("aloqa yo‘q", "нет контакта") : "—"}</span>}</Td>
                </tr>
                {planning === x.code && !open && <tr><td colSpan={4} className="pb-3"><ScheduleInterview c={c} cand={x} /></td></tr>}
                </Fragment>
              );
            })}</tbody>
          </Table>
        </div>
      )}
      {open && c.candidates.some((x) => !x.interview) && <p className="text-xs text-muted-foreground">{L("Tanlov yakunlangan: suhbat vaqtini endi belgilab bo‘lmaydi. Vaqt natijalar ochilishidan oldin, «Suhbat» ustunidagi tugma orqali belgilanadi.", "Конкурс завершён: время собеседования уже нельзя назначить. Время назначается до раскрытия итогов, кнопкой в столбце «Собеседование».")}</p>}
      <p className="text-xs text-muted-foreground">{L("Arizalar faqat kod bilan ko‘rinadi: F.I.Sh. va telefon raqami serverda yopiq saqlanadi va brauzerga umuman yuborilmaydi. Shuning uchun kod ortida kim turganini administrator ham, komissiya ham bilmaydi. SMS / e-mail tugmasi taklifni nomzodning haqiqiy raqamiga tayyor matn bilan yuboradi, raqamni ko‘rsatmaydi. Ismlar faqat natijalar ochilgandan keyin “Natijalar”da chiqadi.", "Заявки видны только по коду: ФИО и телефон хранятся на сервере закрыто и в браузер вообще не передаются. Поэтому, кто стоит за кодом, не знает ни администратор, ни комиссия. Кнопка SMS / e-mail отправит приглашение на настоящий номер кандидата с готовым текстом, не показывая номер. Имена появятся только во вкладке «Итоги» после раскрытия.")}</p>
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
              <Td>{revealed && r.cand.fullName ? r.cand.fullName : <span className="flex items-center gap-1 text-muted-foreground"><EyeOff className="h-3.5 w-3.5" />{L("yashirin", "скрыто")}</span>}</Td>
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
  const toast = useToast();
  const [appeal, setAppeal] = useState("");
  const mine = (c.appeals ?? []).filter((x) => x.code === code);
  const pending = mine.some((x) => x.status === "new");
  // The owner can appeal once the committee has scored (any time after a change, or after the results).
  const canAppeal = masked && !pending && r.seals.length > 0 && (r.changes.length > 0 || c.stage === "revealed");
  return (
    <div className="space-y-3 rounded-xl border border-dashed border-border p-4 text-sm">
      <div className="flex flex-wrap justify-between gap-2"><span className="font-mono font-semibold">{masked ? maskCode(code) : code}{masked && <span className="ml-2 font-sans text-xs font-normal text-muted-foreground">{L("sizning arizangiz", "ваша заявка")}</span>}</span><span className="font-mono text-xs">{L("Kvitansiya", "Квитанция")} #{short(r.hash)}</span></div>
      <p className={cn("flex items-center gap-2 font-medium", r.chain.ok && !r.changes.length ? "text-teal-700 dark:text-teal-300" : "text-red-600")}>
        {r.chain.ok && !r.changes.length ? <><BadgeCheck className="h-4 w-4" />{L("Muhrdan keyin hech bir ball o‘zgartirilmagan, zanjir butun", "После запечатывания ни один балл не менялся, цепочка цела")}</> : <><AlertTriangle className="h-4 w-4" />{r.chain.ok ? L(`Muhrdan keyin ${r.changes.length} ta o‘zgarish — apellyatsiya qilishingiz mumkin`, `После запечатывания ${r.changes.length} изменение(я) — вы можете подать апелляцию`) : L("Zanjir buzilgan!", "Цепочка нарушена!")}</>}
      </p>
      <ul className="space-y-1.5">{r.seals.map((sl) => (
        <li key={sl.id} className={cn("flex flex-wrap items-center justify-between gap-2 rounded-lg px-3 py-2", sl.change ? "bg-red-50 dark:bg-red-500/10" : "bg-muted/50")}>
          <span>{L("A'zo", "Член")} №{memberNo(c, sl.evaluatorId)} · {fmtDateTime(sl.ts)} · <b>{sealScore(sl)}</b>{sl.change && <> · {L("o‘zgartirildi", "изменено")} {sl.change.from} → {sl.change.to}: «{sl.change.reason}»</>}{sl.note && <span className="block text-xs text-muted-foreground">{L("Izoh", "Пояснение")}: {sl.note}</span>}</span>
          <span className="font-mono text-xs text-muted-foreground">v{sl.version} {short(sl.hash)}</span>
        </li>
      ))}</ul>
      {!r.seals.length && <p className="text-muted-foreground">{L("Hali muhrlar yo‘q", "Печатей пока нет")}</p>}
      {mine.length > 0 && <ul className="space-y-1.5">{mine.map((ap) => (
        <li key={ap.id} className="rounded-lg border border-border p-3">
          <p className="flex flex-wrap items-center justify-between gap-2"><span className="font-medium">{L("Apellyatsiya", "Апелляция")} {ap.id} · {fmtDateTime(ap.ts)}</span>{ap.status === "new" ? <Badge variant="neutral" className="text-amber-700">{L("ko‘rib chiqilmoqda", "на рассмотрении")}</Badge> : <Badge>{L("javob berildi", "есть ответ")}</Badge>}</p>
          <p className="mt-1 text-muted-foreground">«{ap.text}»</p>
          {ap.answer && <p className="mt-1"><b>{L("Kuzatuvchi javobi", "Ответ наблюдателя")}:</b> {ap.answer} <span className="text-xs text-muted-foreground">· {ap.answeredAt && fmtDateTime(ap.answeredAt)}</span></p>}
        </li>))}</ul>}
      {canAppeal && <div className="space-y-2"><p className="text-xs text-muted-foreground">{L("Natijaga rozi bo‘lmasangiz, apellyatsiya yozing. Unga mustaqil kuzatuvchi javob beradi, javob shu yerda chiqadi.", "Если не согласны с результатом, напишите апелляцию. Ответит независимый наблюдатель, ответ появится здесь.")}</p>
        <div className="flex flex-col gap-2 sm:flex-row"><Input value={appeal} maxLength={1000} onChange={(e) => setAppeal(e.target.value)} placeholder={L("Apellyatsiya matni", "Текст апелляции")} /><Button variant="outline" disabled={appeal.trim().length < 10} onClick={() => { const res = s.appealSealed(code, appeal); toast.show(res.ok ? L("Apellyatsiya kuzatuvchiga yuborildi", "Апелляция отправлена наблюдателю") : res.error, res.ok ? "ok" : "err"); if (res.ok) setAppeal(""); }}>{L("Onlayn apellyatsiya", "Подать апелляцию онлайн")}</Button></div></div>}
      {toast.node}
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
  const g = hhGap(c);
  const tested = c.candidates.filter((x) => x.test && ((x.test.tabLeaves ?? 0) > 0 || (x.test.timeouts ?? 0) > 0));
  const appeals = [...(c.appeals ?? [])].reverse();
  const post = `HALOL KADRLAR · ${c.id} · ${new Date().toISOString().slice(0, 10)}\n${L("Kunlik zanjir izi", "Отпечаток журнала за день")}: ${fp}\n${L("Muhrlar", "Печатей")}: ${c.seals.length}`;
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      {!s.live && <Card className="space-y-3 p-5">
        <p className="flex items-center gap-2 font-semibold"><Send className={cn("h-4 w-4", g.flag ? "text-amber-600" : "text-brand")} />{L("hh.uz arizalari va tanlov ishtirokchilari", "Отклики на hh.uz и участники конкурса")}{g.flag && <Badge variant="neutral" className="text-amber-700">{L("signal", "сигнал")}</Badge>}</p>
        <p className="text-sm">{L(`hh'da ${g.imported} ta ariza, tizim ${g.invited} ta havola yubordi, tanlovda ${g.participants} kishi.`, `На hh ${g.imported} откликов, система отправила ${g.invited} ссылок, в конкурсе ${g.participants} человек.`)}</p>
        {g.flag ? <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-500/10 dark:text-amber-100">{L(`${g.missing} kishi tanlovga yetib kelmadi. Ularga havolani HR emas, tizim yuborgan — demak HR ularni “saralab” tashlay olmagan. Shunga qaramay ro‘yxatni tekshiring: kimdir bosim ostida voz kechgan bo‘lishi mumkin.`, `${g.missing} человек не дошли до конкурса. Ссылку им отправляла система, а не HR, значит, HR не мог их «отсеять». Всё равно проверьте список: кто-то мог отказаться под давлением.`)}</p>
          : <p className="text-sm text-muted-foreground">{L("Farq yo‘q.", "Расхождений нет.")}</p>}
      </Card>}
      <AppealsCard c={c} appeals={appeals} />
      <Card className="space-y-3 p-5">
        <p className="flex items-center gap-2 font-semibold"><Timer className="h-4 w-4 text-amber-600" />{L("Test: sahifadan chiqish va vaqt tugashi", "Тест: уходы со страницы и истёкшее время")} <Badge variant="neutral">{tested.length}</Badge></p>
        <p className="text-xs text-muted-foreground">{L("Bu verdikt emas, faqat suhbatchi uchun signal.", "Это не вердикт, а только сигнал для интервьюера.")}</p>
        {tested.length === 0 ? <p className="text-sm text-muted-foreground">{L("Topilmadi.", "Не найдено.")}</p> : (
          <ul className="space-y-1.5 text-sm">{tested.map((x) => (
            <li key={x.code} className="flex flex-wrap justify-between gap-2 rounded-lg bg-muted/50 px-3 py-2"><span className="font-mono">{x.code}</span><span>{L("chiqish", "уходов")}: <b>{x.test!.tabLeaves ?? 0}</b> · {L("vaqt tugagan", "время вышло")}: <b>{x.test!.timeouts ?? 0}</b></span></li>
          ))}</ul>
        )}
      </Card>
      <Card className="space-y-3 p-5">
        <p className="flex items-center gap-2 font-semibold"><AlertTriangle className="h-4 w-4 text-red-600" />{L("Muhrdan keyingi o‘zgarishlar", "Изменения после запечатывания")} <Badge variant="neutral">{changes.length}</Badge></p>
        {changes.length === 0 ? <p className="text-sm text-muted-foreground">{L("Hozircha yo‘q.", "Пока нет.")}</p> : (
          <ul className="space-y-2 text-sm">{changes.map((x) => (
            <li key={x.id} className="rounded-lg bg-red-50 p-3 dark:bg-red-500/10"><b>{evaluatorName(c, x.evaluatorId)}</b> → <span className="font-mono">{x.code}</span>: {x.change!.from} → <b>{x.change!.to}</b><br /><span className="text-muted-foreground">«{x.change!.reason}» · {fmtDateTime(x.ts)} · v{x.version} {short(x.hash)}</span></li>
          ))}</ul>
        )}
      </Card>
      <Card className="space-y-3 p-5">
        <p className="flex items-center gap-2 font-semibold"><Users className="h-4 w-4 text-red-600" />{L("“O‘zinikini tortish” bayrog‘i", "Флаг «тянет своего»")} <Badge variant="neutral">{favor.length}</Badge></p>
        <p className="text-xs text-muted-foreground">{L("Bir a'zo nomzodga boshqalardan 25+ ball yuqori qo‘ygan yoki muhrlangan ballni ko‘targan.", "Один член поставил кандидату на 25+ баллов выше остальных или поднял запечатанный балл.")}</p>
        {favor.length === 0 ? <p className="text-sm text-muted-foreground">{L("Topilmadi.", "Не найдено.")}</p> : (
          <ul className="space-y-2 text-sm">{favor.map((f) => (
            <li key={`${f.code}${f.evaluatorId}`} className="rounded-lg bg-red-50 p-3 dark:bg-red-500/10"><b>{evaluatorName(c, f.evaluatorId)}</b> → <span className="font-mono">{f.code}</span>: {f.own} {L("qarshi", "против")} {f.others} {L("boshqalarda", "у остальных")} (+{f.gap}){f.changedUp && <> · {L("muhrdan keyin ko‘targan", "поднял после печати")}</>}</li>
          ))}</ul>
        )}
      </Card>
      <Card className="space-y-3 p-5">
        <p className="flex items-center gap-2 font-semibold"><ShieldAlert className="h-4 w-4 text-amber-600" />{L("Manfaatlar to‘qnashuvi (avtomatik)", "Конфликт интересов (автоматически)")} <Badge variant="neutral">{coi.length}</Badge></p>
        <ul className="space-y-1.5 text-sm">{coi.map((f) => (
          <li key={`${f.code}${f.evaluatorId}`} className="flex flex-wrap justify-between gap-2 rounded-lg bg-muted/50 px-3 py-2"><span><b>{evaluatorName(c, f.evaluatorId)}</b> ↔ <span className="font-mono">{f.code}</span>: {L(f.field.uz, f.field.ru)} ({f.value})</span><span className="text-xs">{isRecused(c, f.code, f.evaluatorId) ? L("avtomatik chetlatildi", "отстранён автоматически") : L("kuzatuvda", "под наблюдением")}</span></li>
        ))}</ul>
        {coi.length === 0 && <p className="text-sm text-muted-foreground">{L("Topilmadi.", "Не найдено.")}</p>}
      </Card>
      <Card className="space-y-3 p-5">
        <p className="flex items-center gap-2 font-semibold"><Fingerprint className="h-4 w-4 text-brand" />{L("Kunlik izni e'lon qilish", "Публикация отпечатка дня")}</p>
        <p className="text-sm text-muted-foreground">{L("Har kuni oxirgi muhr universitet Telegram-kanalida e'lon qilinadi. Kimdir bazadan yozuvni o‘chirsa yoki o‘zgartirsa, iz mos kelmaydi — buni hamma ko‘radi. Bu blokcheyn emas, oddiy va bepul muhrlar zanjiri.", "Каждый день последняя печать публикуется в Telegram-канале вуза. Если кто-то удалит или изменит запись в базе, отпечаток не совпадёт — это увидят все. Это не блокчейн, а простая и бесплатная цепочка печатей.")}</p>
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

/** Candidates' appeals: the observer answers each one; the candidate sees the answer on the receipt. */
function AppealsCard({ c, appeals }: { c: SealedContest; appeals: NonNullable<SealedContest["appeals"]> }) {
  const s = useStore();
  const L = useL();
  const toast = useToast();
  const [draft, setDraft] = useState<Record<string, string>>({});
  const canAnswer = s.role === "auditor" || s.superadmin;
  return (
    <Card className="space-y-3 p-5 lg:col-span-2">
      <p className="flex items-center gap-2 font-semibold"><MessageSquareText className="h-4 w-4 text-brand" />{L("Nomzodlar apellyatsiyalari", "Апелляции кандидатов")} <Badge variant="neutral">{appeals.filter((x) => x.status === "new").length} {L("yangi", "новых")}</Badge></p>
      {appeals.length === 0 ? <p className="text-sm text-muted-foreground">{L("Hozircha yo‘q.", "Пока нет.")}</p> : (
        <ul className="space-y-2 text-sm">{appeals.map((ap) => (
          <li key={ap.id} className={cn("space-y-2 rounded-lg p-3", ap.status === "new" ? "bg-amber-50 dark:bg-amber-500/10" : "bg-muted/50")}>
            <p className="flex flex-wrap justify-between gap-2"><span><span className="font-mono">{ap.code}</span> · {ap.id} · {fmtDateTime(ap.ts)}</span>{ap.status === "new" ? <Badge variant="neutral" className="text-amber-700">{L("javob kutilmoqda", "ждёт ответа")}</Badge> : <Badge>{L("javob berildi", "отвечено")}</Badge>}</p>
            <p>«{ap.text}»</p>
            {ap.answer ? <p className="text-muted-foreground"><b className="text-foreground">{L("Javob", "Ответ")}:</b> {ap.answer} · {ap.answeredBy}</p>
              : canAnswer ? <div className="flex flex-col gap-2 sm:flex-row"><Input value={draft[ap.id] ?? ""} maxLength={1000} onChange={(e) => setDraft({ ...draft, [ap.id]: e.target.value })} placeholder={L("Javob: nima tekshirildi va qaror", "Ответ: что проверено и какое решение")} /><Button size="sm" disabled={(draft[ap.id] ?? "").trim().length < 10} onClick={() => { const r = s.answerSealedAppeal(ap.id, draft[ap.id] ?? ""); toast.show(r.ok ? L("Javob yuborildi", "Ответ отправлен") : r.error, r.ok ? "ok" : "err"); }}>{L("Javob berish", "Ответить")}</Button></div>
              : <p className="text-xs text-muted-foreground">{L("Javobni mustaqil kuzatuvchi beradi.", "Отвечает независимый наблюдатель.")}</p>}
          </li>))}</ul>
      )}
      {toast.node}
    </Card>
  );
}

/** "What's next" for staff: every step of the contest with its state and who has to act. */
function NextSteps({ c }: { c: SealedContest }) {
  const L = useL();
  const p = progress(c);
  const lagging = p.byMember.filter((m) => m.todo.length);
  const steps: { done: boolean; ru: string; uz: string; hint?: [string, string] }[] = [
    { done: p.announced, ru: "Конкурс объявлен", uz: "Tanlov e'lon qilindi", hint: ["Вкладка «Конкурс и жребий» → «Объявить конкурс».", "«Tanlov va qur'a» → «E'lon qilish»."] },
    { done: p.drawn, ru: "Жребий проведён: комиссия выбрана", uz: "Qur'a o‘tkazildi: komissiya tanlandi", hint: ["Вкладка «Конкурс и жребий» → кнопка «Провести жребий».", "«Tanlov va qur'a» → «Qur'ani o‘tkazish»."] },
    { done: p.applications > 0 && p.tested === p.applications, ru: `Заявки и тест: подали ${p.applications}, сдали тест ${p.tested}`, uz: `Arizalar va test: ${p.applications} ta ariza, ${p.tested} ta test`, hint: ["Кандидаты сами регистрируются на сайте, подают заявку на странице конкурса и сдают тест. Дайте им ссылку на сайт.", "Nomzodlar saytda ro‘yxatdan o‘tib, ariza beradi va test topshiradi."] },
    { done: p.applications > 0 && (p.scheduled === p.applications || p.sealsDone > 0), ru: `Собеседования назначены: ${p.scheduled} из ${p.applications} (необязательно)`, uz: `Suhbat vaqti: ${p.scheduled} / ${p.applications} (ixtiyoriy)`, hint: ["Вкладка «Заявки» → «Назначить время». Кандидат увидит ссылку на онлайн-встречу.", "«Arizalar» → «Vaqt belgilash»."] },
    { done: p.sealsNeeded > 0 && p.sealsDone === p.sealsNeeded, ru: `Оценки комиссии: запечатано ${p.sealsDone} из ${p.sealsNeeded}`, uz: `Komissiya baholari: ${p.sealsDone} / ${p.sealsNeeded} muhrlangan`, hint: [lagging.length ? `Ещё не оценили: ${lagging.map((m) => `${evaluatorName(c, m.eid)} (${m.todo.length})`).join(", ")}. Каждый член комиссии входит под своим логином → «Запечатанный конкурс».` : "Члены комиссии входят под своими логинами и оценивают коды.", lagging.length ? `Hali baholamagan: ${lagging.map((m) => `${evaluatorName(c, m.eid)} (${m.todo.length})`).join(", ")}.` : "Komissiya a'zolari o‘z loginlari bilan kirib baholaydi."] },
    { done: p.revealed, ru: "Итоги раскрыты: имена видны в рейтинге", uz: "Natijalar ochildi", hint: ["Вкладка «Итоги» → «Раскрыть имена» (станет доступно, когда все оценки запечатаны).", "«Natijalar» → «Ismlarni ochish»."] },
    { done: p.revealed && p.appealsOpen === 0, ru: p.appealsOpen ? `Апелляции: ${p.appealsOpen} ждут ответа наблюдателя` : "Апелляции: открытых нет", uz: p.appealsOpen ? `Apellyatsiyalar: ${p.appealsOpen} ta javob kutmoqda` : "Ochiq apellyatsiya yo‘q", hint: ["Отвечает аудитор (наблюдатель) на своей странице.", "Kuzatuvchi javob beradi."] },
  ];
  const next = steps.findIndex((x) => !x.done);
  return (
    <Card className="space-y-3 p-5">
      <p className="flex items-center gap-2 font-semibold"><ListChecks className="h-4 w-4 text-brand" />{L("Tanlov qayerda turibdi va keyingi qadam", "Где сейчас конкурс и что делать дальше")}</p>
      <ol className="space-y-1.5 text-sm">{steps.map((st, i) => (
        <li key={i} className={cn("flex gap-2 rounded-lg px-3 py-2", i === next ? "bg-brand-50 dark:bg-brand/15" : "")}>
          {st.done ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-teal-600" /> : <Circle className={cn("mt-0.5 h-4 w-4 shrink-0", i === next ? "text-brand" : "text-muted-foreground")} />}
          <span><span className={cn(i === next && "font-semibold")}>{L(st.uz, st.ru)}</span>{i === next && st.hint && <span className="block text-xs text-muted-foreground">{L("Keyingi qadam", "Следующий шаг")}: {L(st.hint[1], st.hint[0])}</span>}</span>
        </li>))}</ol>
    </Card>
  );
}

/* ───────── Live site: each role sees only its own part, no demo stepper ───────── */
function LiveTanlov() {
  const s = useStore();
  const L = useL();
  const tx = useTx();
  const slogan = useSlogan();
  const c = s.sealed;
  const chain = verifyChain(c.seals);
  const role = s.role;
  const has = !!c.id;
  const [tab, setTab] = useState<"contest" | "apps" | "results">("contest");
  const head = (
    <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
      <div>
        {has && <p className="text-xs font-semibold uppercase tracking-[0.14em] text-brand">{tx(c.title)}</p>}
        <h1 className="text-2xl font-semibold tracking-tight md:text-[28px]">{role === "candidate" ? (has ? tx(c.title) : L("Tanlovlar", "Конкурсы")) : slogan.title}</h1>
        {role !== "candidate" && <p className="text-base font-medium text-brand">{slogan.sub}</p>}
      </div>
      {has && role !== "candidate" && (
        <div className={cn("flex items-center gap-2 rounded-xl border px-3 py-2 text-xs", chain.ok ? "border-teal-600/30 bg-teal-50 text-teal-800 dark:bg-teal-500/10 dark:text-teal-200" : "border-red-500/40 bg-red-50 text-red-800")}>
          <Fingerprint className="h-4 w-4" /><span>{L("Zanjir izi", "Отпечаток журнала")}: <b className="font-mono">{short(fingerprint(c))}</b><br />{chain.ok ? L(`${c.seals.length} muhr, zanjir butun`, `${c.seals.length} печатей, цепочка цела`) : L("Zanjir buzilgan!", "Цепочка нарушена!")}</span>
        </div>
      )}
    </div>
  );
  const empty = (text: string) => <Card className="flex gap-3 p-6 text-sm"><Megaphone className="h-5 w-5 shrink-0 text-muted-foreground" /><p className="text-muted-foreground">{text}</p></Card>;

  let body: React.ReactNode = null;
  if (role === "candidate") {
    body = !has ? empty(L("Hozircha ochiq tanlov yo‘q. Administrator tanlov e'lon qilganda, u shu yerda chiqadi.", "Открытых конкурсов пока нет. Когда администратор объявит конкурс, он появится здесь."))
      : <CandidateLive c={c} />;
  } else if (role === "committee") {
    const eid = s.myEvaluatorId;
    body = s.superadmin && !eid ? empty(L("Siz superadministrator sifatida “Komissiya” ko‘rinishidasiz. Baholash faqat qur'a bilan tanlangan komissiya a'zosining o‘z hisobidan qilinadi (boshqa birov nomidan baholab bo‘lmaydi). Sinab ko‘rish uchun: Sozlamalar → Foydalanuvchilar bo‘limida komissiya a'zosi hisobini yarating va boshqa brauzerda (yoki inkognito oynada) shu login bilan kiring.", "Вы смотрите как «Комиссия» из аккаунта суперадминистратора. Оценивать может только член комиссии, выбранный жребием, и только из своего аккаунта (за другого оценить нельзя). Чтобы проверить: создайте аккаунт члена комиссии в Настройки → Пользователи и войдите под ним в другом браузере или в окне инкогнито."))
      : !has ? empty(L("Hozircha tanlov yo‘q.", "Конкурса пока нет."))
      : !c.committee.length ? empty(L("Qur'a hali o‘tkazilmagan. Administrator qur'ani o‘tkazgach, komissiyaga tushsangiz, nomzodlar kodlari shu yerda chiqadi.", "Жребий ещё не проведён. Когда администратор проведёт жребий и вы попадёте в комиссию, здесь появятся коды кандидатов."))
      : !eid || !c.committee.includes(eid) ? empty(L("Bu tanlovda qur'a sizni komissiyaga tanlamadi. Sizda baholanadigan nomzod yo‘q.", "В этом конкурсе жребий не выбрал вас в комиссию. Оценивать вам некого."))
      : <StepCommittee c={c} />;
  } else if (role === "admin") {
    body = !has ? <StepAnnounce c={c} /> : (
      <div className="space-y-5">
        <NextSteps c={c} />
        <Tabs value={tab} onChange={setTab} tabs={[{ id: "contest", label: L("Tanlov va qur'a", "Конкурс и жребий") }, { id: "apps", label: L(`Arizalar (${c.candidates.length})`, `Заявки (${c.candidates.length})`) }, { id: "results", label: L("Natijalar", "Итоги") }]} />
        {tab === "contest" && <StepAnnounce c={c} />}
        {tab === "apps" && <div className="grid gap-5 lg:grid-cols-2"><ApplicantsCard c={c} /></div>}
        {tab === "results" && <StepResult c={c} />}
      </div>
    );
  } else if (role === "auditor") {
    body = !has ? empty(L("Hozircha tanlov yo‘q.", "Конкурса пока нет.")) : (
      <div className="space-y-5"><NextSteps c={c} /><ObserverPanel c={c} /><StepResult c={c} /></div>
    );
  }
  return <div className="space-y-5">{head}{body}</div>;
}

/** Candidate on the live site: apply → test → interview invitation → own receipt. Nothing about other people. */
function CandidateLive({ c }: { c: SealedContest }) {
  const L = useL();
  const { me } = useMyApplication(c);
  const r = me ? ranking(c).find((x) => x.cand.code === me.code) : undefined;
  return (
    <div className="space-y-5">
      <StepCandidate c={c} />
      {me?.test && (
        <Card className="space-y-3 p-5">
          <p className="flex items-center gap-2 font-semibold"><ReceiptText className="h-4 w-4 text-brand" />{L("Mening natijam va kvitansiya", "Мой результат и квитанция")}</p>
          {c.stage === "revealed" && r?.total != null
            ? <div className="space-y-1 text-sm"><p>{L("Yakuniy ball", "Итоговый балл")}: <b className="text-lg">{r.total}</b> ({L("test", "тест")} {r.test} · {L("suhbat", "интервью")} {r.interview ?? "—"})</p>
                <p className="text-xs text-muted-foreground">{L(`Qanday hisoblandi: test ${r.test} × ${c.weights.test}% + suhbat ${r.interview ?? 0} × ${c.weights.interview}% = ${r.total}. Suhbat bali — komissiya a'zolari ballarining o‘rtachasi (har bir a'zo 1–5 ball qo‘yadi, 100 ballik shkalaga o‘tkaziladi).`, `Как посчитано: тест ${r.test} × ${c.weights.test}% + интервью ${r.interview ?? 0} × ${c.weights.interview}% = ${r.total}. Балл интервью — среднее оценок членов комиссии (каждый ставит 1–5 за вопрос, переводится в шкалу 100).`)}</p></div>
            : <p className="text-sm text-muted-foreground">{L("Yakuniy natija barcha komissiya a'zolari ballni muhrlagach e'lon qilinadi.", "Итог объявят, когда все члены комиссии запечатают баллы.")}</p>}
          <Receipt c={c} code={me.code} masked />
        </Card>
      )}
    </div>
  );
}
