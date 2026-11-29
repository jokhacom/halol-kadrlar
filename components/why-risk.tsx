"use client";
import { ChevronDown, Database, HelpCircle, ListChecks, UserRound } from "lucide-react";
import { useState } from "react";
import { LEVEL_COLOR } from "@/components/risk";
import { useI18n, type Lang } from "@/lib/i18n";
import { levelLabel, levelOf, RULE_META, type Indicator, type RiskResult, type RuleId } from "@/lib/risk";
import { interviewMean, round1 } from "@/lib/scoring";
import { useStore } from "@/lib/store";
import type { AuditEntry, Candidate, Competition, Evaluator } from "@/lib/types";
import { cn, fmtDateTime } from "@/lib/utils";

/** Pick the Uzbek (Latin) or Russian wording; Uzbek Cyrillic is transliterated from Latin by t(). */
export function useL() {
  const { lang, t } = useI18n();
  return (uz: string, ru: string) => (lang === "ru" ? ru : t(uz));
}

const RULE_RU: Record<RuleId, string> = {
  R1: "Необычный разрыв между баллами",
  R2: "Аномалия в оценках комиссии",
  R3: "Подозрительное изменение баллов",
  R4: "Возможный конфликт интересов",
  R5: "Необычные закономерности конкурса",
  R6: "Честность онлайн-теста",
};
const LEVEL_RU: Record<string, string> = { past: "Низкий риск", orta: "Средний риск", yuqori: "Высокий риск", kritik: "Критический риск" };

export function ruleName(lang: Lang, r: RuleId, t: (s: string) => string) {
  return lang === "ru" ? RULE_RU[r] : t(RULE_META[r].title);
}

interface Ctx {
  comp: Competition;
  candidates: Candidate[];
  audit: AuditEntry[];
  evaluators: Evaluator[];
}

const evName = (ctx: Ctx, id?: string) => ctx.evaluators.find((e) => e.id === id)?.fullName ?? id ?? "—";

/** One plain-language sentence explaining why an indicator fired, built from the underlying numbers. */
export function plainReason(ind: Indicator, ctx: Ctx, lang: Lang): string {
  const ru = lang === "ru";
  const c = ctx.candidates.find((x) => x.id === ind.candidateId);
  const who = c ? `${c.id}` : "";
  switch (ind.code) {
    case "R1.1":
    case "R1.2": {
      if (!c) break;
      const iv = round1(interviewMean(c) ?? 0);
      const usePr = ctx.comp.weights.practical > 0 && c.practical != null;
      const written = usePr ? round1(((c.test ?? 0) + (c.practical ?? 0)) / 2) : c.test ?? 0;
      const gap = round1(Math.abs(written - iv));
      const indep = ru ? (usePr ? `тест и практика в среднем ${written}/100` : `тест ${written}/100`) : usePr ? `test va amaliy topshiriq o‘rtachasi ${written}/100` : `test ${written}/100`;
      return ru
        ? `Кандидат ${who}: ${indep}, а комиссия на собеседовании поставила ${iv}/100 — разрыв ${gap} баллов (порог 40). Объективные результаты и субъективная оценка комиссии сильно расходятся.`
        : `Nomzod ${who}: ${indep}, komissiya esa suhbatda ${iv}/100 qo‘ydi — farq ${gap} ball (chegara 40). Obyektiv natija va komissiyaning subyektiv bahosi keskin farq qiladi.`;
    }
    case "R2.1": {
      if (!c) break;
      const mine = c.interviews.find((i) => i.evaluatorId === ind.evaluatorId)?.score;
      const others = c.interviews.filter((i) => i.evaluatorId !== ind.evaluatorId).map((i) => i.score);
      const avg = others.length ? round1(others.reduce((a, b) => a + b, 0) / others.length) : 0;
      return ru
        ? `Член комиссии ${evName(ctx, ind.evaluatorId)} поставил кандидату ${who} ${mine}, а остальные члены в среднем ${avg} — отклонение ${round1(Math.abs((mine ?? 0) - avg))} баллов.`
        : `Komissiya a'zosi ${evName(ctx, ind.evaluatorId)} nomzod ${who} ga ${mine} qo‘ydi, qolgan a'zolar o‘rtacha ${avg} — farq ${round1(Math.abs((mine ?? 0) - avg))} ball.`;
    }
    case "R4.1":
    case "R4.2":
      return ru
        ? `${evName(ctx, ind.evaluatorId)} заявил о связи с кандидатом ${who}, но не взял самоотвод и сам его оценил.`
        : `${evName(ctx, ind.evaluatorId)} nomzod ${who} bilan munosabatini e'lon qilgan, lekin chetlashmasdan uni o‘zi baholagan.`;
    case "R5.1":
      return ru
        ? `${evName(ctx, ind.evaluatorId)} систематически ставил нескольким кандидатам баллы на 20+ выше, чем остальные члены комиссии.`
        : `${evName(ctx, ind.evaluatorId)} bir nechta nomzodga muntazam ravishda boshqa a'zolardan 20+ ball yuqori baho qo‘ygan.`;
    case "R5.2":
      return ru ? "Автоматически рассчитанный рейтинг изменили вручную без объяснения причины." : "Avtomatik hisoblangan reyting izohsiz qo‘lda o‘zgartirilgan.";
    case "R5.3":
      return ru ? "Баллы собеседования несколько раз корректировали на 20 и более баллов." : "Suhbat ballari bir necha marta 20+ ballga tuzatilgan.";
    case "R3.1":
      return ru ? "Результат изменили уже после того, как оценивание было официально завершено." : "Natija baholash rasman yakunlangandan keyin o‘zgartirilgan.";
    case "R3.2":
      return ru ? "Один и тот же балл меняли несколько раз." : "Bitta baho bir necha marta o‘zgartirilgan.";
    case "R3.3":
      return ru ? "Балл изменили, но причину не указали." : "Ball o‘zgartirilgan, ammo sababi ko‘rsatilmagan.";
    case "R3.4":
      return ru ? "Критерии оценки поменяли уже после начала приёма заявок." : "Baholash mezonlari arizalar qabuli boshlangandan keyin o‘zgartirilgan.";
    case "R6.1": {
      const m = c?.testMeta;
      return ru
        ? `Кандидат ${who} решил тест за ${m?.durationSec} сек. из ${m?.timeLimitSec} и набрал ${c?.test}/100 — подозрительно быстро для такого результата.`
        : `Nomzod ${who} testni ${m?.timeLimitSec} soniyadan ${m?.durationSec} soniyada yechib, ${c?.test}/100 oldi — bunday natija uchun shubhali tez.`;
    }
    case "R6.2":
      return ru
        ? `Во время теста кандидат ${who} ${c?.testMeta?.tabSwitches} раз(а) уходил из окна теста (другая вкладка или приложение).`
        : `Test davomida nomzod ${who} ${c?.testMeta?.tabSwitches} marta test oynasidan chiqqan (boshqa oyna yoki ilova).`;
  }
  return ind.message;
}

interface SourceRow { what: string; value: string; source: string; author: string; when?: string; flag?: string }

/** Where each number for a candidate came from and who entered it, reconstructed from the audit log. */
export function sourcesFor(c: Candidate, ctx: Ctx, lang: Lang): SourceRow[] {
  const ru = lang === "ru";
  const rows: SourceRow[] = [];
  const log = ctx.audit.filter((a) => a.candidateId === c.id);
  if (c.test != null) {
    const sub = log.find((a) => a.action === "TEST_SUBMITTED");
    const imp = log.find((a) => a.action === "DATA_IMPORTED");
    rows.push({
      what: ru ? "Тест" : "Test",
      value: `${c.test}/100`,
      source: sub ? (ru ? "Онлайн-тест, проверен автоматически" : "Onlayn test, avtomatik tekshirilgan") : imp ? (ru ? "Импорт из ARGOS (демо)" : "ARGOS importi (demo)") : ru ? "Центр тестирования (демо-данные)" : "Test markazi (demo ma'lumot)",
      author: sub ? (ru ? "кандидат сам сдал тест" : "nomzod o‘zi topshirgan") : imp ? (ru ? `система тестирования ARGOS; импортировал ${imp.actorName}` : `ARGOS test tizimi; import qilgan: ${imp.actorName}`) : ru ? "автоматически" : "avtomatik",
      when: sub?.ts ?? imp?.ts,
    });
  }
  if (ctx.comp.weights.practical > 0 && c.practical != null) {
    rows.push({ what: ru ? "Практическое задание" : "Amaliy topshiriq", value: `${c.practical}/100`, source: ru ? "Экспертная проверка (демо-данные)" : "Ekspert tekshiruvi (demo ma'lumot)", author: "—" });
  }
  c.interviews.forEach((iv) => {
    const letter = String.fromCharCode(65 + Math.max(0, ctx.comp.committee.indexOf(iv.evaluatorId)));
    const imp = log.find((a) => a.action === "DATA_IMPORTED");
    rows.push({
      what: ru ? `Собеседование, член ${letter}` : `Suhbat, a'zo ${letter}`,
      value: `${iv.score}/100`,
      source: imp ? (ru ? "Импорт из ARGOS (демо)" : "ARGOS importi (demo)") : ru ? "Электронная оценка члена комиссии" : "Komissiya a'zosining elektron bahosi",
      author: evName(ctx, iv.evaluatorId),
      when: iv.submittedAt,
    });
  });
  log.filter((a) => a.action === "SCORE_MODIFIED").forEach((a) => {
    rows.push({
      what: ru ? `Изменение: ${a.field}` : `O‘zgartirish: ${a.field}`,
      value: `${a.oldValue} → ${a.newValue}`,
      source: a.reason ? (ru ? `причина: ${a.reason}` : `sabab: ${a.reason}`) : ru ? "причина не указана" : "sabab ko‘rsatilmagan",
      author: a.actorName,
      when: a.ts,
      flag: a.afterFinalization ? (ru ? "после завершения" : "yakunlangandan keyin") : undefined,
    });
  });
  return rows;
}

/** The centrepiece: "Risk 75% because: …" with points, plain reasons, sources and the recommendation. */
export function WhyRisk({ result, ctx, compact = false }: { result: RiskResult; ctx: Ctx; compact?: boolean }) {
  const { lang, t } = useI18n();
  const L = useL();
  const fired = result.indicators.filter((i) => !i.informational && i.points > 0);
  const level = levelOf(result.score);
  const color = LEVEL_COLOR[level];
  const total = fired.reduce((a, i) => a + i.points, 0) || 1;
  const flaggedCands = [...new Set(fired.map((i) => i.candidateId).filter(Boolean))] as string[];
  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-4 rounded-2xl border-2 p-4 sm:flex-row sm:items-center" style={{ borderColor: color }}>
        <div className="shrink-0 text-center sm:w-36">
          <div className="text-5xl font-bold tabular-nums" style={{ color }}>{result.score}%</div>
          <div className="text-sm font-medium" style={{ color }}>{lang === "ru" ? LEVEL_RU[level] : t(levelLabel(level))}</div>
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-base font-semibold">
            {fired.length
              ? L(`Korrupsiya xavfi ${result.score}% — chunki ${fired.length} ta qoida ishga tushdi:`, `Коррупционный риск ${result.score}% — потому что сработали ${fired.length} правил(а):`)
              : L("Xavf belgilari topilmadi: barcha qoidalar normal.", "Признаков риска не найдено: все правила в норме.")}
          </p>
          {fired.length > 0 && (
            <div className="mt-2 flex h-3 overflow-hidden rounded-full bg-muted" aria-hidden>
              {fired.map((i, k) => <div key={k} style={{ width: `${(i.points / total) * 100}%`, background: LEVEL_COLOR[levelOf(i.points)] }} className="border-r border-background last:border-0" />)}
            </div>
          )}
          <p className="mt-2 text-sm text-muted-foreground">{L("Tavsiya", "Рекомендация")}: {t(result.recommendation)}</p>
        </div>
      </div>

      {fired.length > 0 && (
        <ol className="space-y-2">
          {fired.map((i, k) => (
            <li key={`${i.code}-${i.candidateId}-${k}`} className="flex gap-3 rounded-xl border border-border p-3">
              <span className="grid h-12 w-14 shrink-0 place-items-center rounded-lg text-lg font-bold tabular-nums text-white" style={{ background: LEVEL_COLOR[levelOf(i.points)] }}>+{Math.round(i.points)}</span>
              <div className="min-w-0">
                <p className="text-sm font-semibold"><span className="mr-1 font-mono text-xs text-muted-foreground">{i.code}</span>{ruleName(lang, i.rule, t)}</p>
                <p className="mt-0.5 text-sm">{plainReason(i, ctx, lang)}</p>
              </div>
            </li>
          ))}
        </ol>
      )}

      {fired.length > 1 && (
        <p className="text-xs text-muted-foreground">
          {L(
            `Ballar oddiy qo‘shilmaydi: ${fired.map((i) => Math.round(i.points)).join(" + ")} o‘rniga ehtimollik usulida birlashtiriladi, natija hech qachon 100% dan oshmaydi. Formula: ${result.formula}`,
            `Баллы не складываются напрямую: вместо ${fired.map((i) => Math.round(i.points)).join(" + ")} они объединяются вероятностно, итог никогда не превышает 100%. Формула: ${result.formula}`,
          )}
        </p>
      )}

      {!compact && flaggedCands.length > 0 && (
        <div className="rounded-xl border border-border">
          <p className="flex items-center gap-2 border-b border-border px-3 py-2 text-sm font-semibold"><Database className="h-4 w-4" />{L("Bu raqamlar qayerdan olingan va ularni kim qo‘ygan", "Откуда эти цифры и кто их поставил")}</p>
          <div className="divide-y divide-border">
            {flaggedCands.map((id) => {
              const c = ctx.candidates.find((x) => x.id === id);
              if (!c) return null;
              return (
                <div key={id} className="p-3">
                  <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground"><UserRound className="h-3.5 w-3.5" />{L("Nomzod", "Кандидат")} {c.id}</p>
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[520px] text-sm">
                      <thead><tr className="text-left text-xs text-muted-foreground"><th className="py-1 pr-3 font-medium">{L("Ko‘rsatkich", "Показатель")}</th><th className="py-1 pr-3 font-medium">{L("Qiymat", "Значение")}</th><th className="py-1 pr-3 font-medium">{L("Manba", "Источник")}</th><th className="py-1 pr-3 font-medium">{L("Kim kiritgan", "Кто внёс")}</th><th className="py-1 font-medium">{L("Vaqt", "Время")}</th></tr></thead>
                      <tbody>
                        {sourcesFor(c, ctx, lang).map((r, k) => (
                          <tr key={k} className={cn("border-t border-border/60", r.flag && "bg-red-50/60 dark:bg-red-500/10")}>
                            <td className="py-1.5 pr-3">{r.what}</td>
                            <td className="py-1.5 pr-3 font-semibold tabular-nums">{r.value}{r.flag && <span className="ml-1 text-xs font-normal text-red-600">({r.flag})</span>}</td>
                            <td className="py-1.5 pr-3 text-muted-foreground">{r.source}</td>
                            <td className="py-1.5 pr-3">{r.author}</td>
                            <td className="py-1.5 font-mono text-xs text-muted-foreground">{r.when ? fmtDateTime(r.when) : "—"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export function WhyRiskFor({ compId, compact }: { compId: string; compact?: boolean }) {
  const s = useStore();
  const comp = s.data.competitions.find((c) => c.id === compId);
  if (!comp) return null;
  const ctx = { comp, candidates: s.data.candidates.filter((c) => c.competitionId === compId), audit: s.data.audit, evaluators: s.data.evaluators };
  return <WhyRisk result={s.results[compId]} ctx={ctx} compact={compact} />;
}

/** "How is the risk calculated?" — short, plain explainer of the whole method. */
export function HowRiskWorks({ defaultOpen = false }: { defaultOpen?: boolean }) {
  const L = useL();
  const [open, setOpen] = useState(defaultOpen);
  const rules: [string, string, string][] = [
    ["R1", "Test (obyektiv) va komissiya suhbati (subyektiv) o‘rtasidagi farq 40 balldan ortiq", "Разрыв между тестом (объективно) и собеседованием (субъективно) больше 40 баллов"],
    ["R2", "Bir a'zoning bahosi qolganlardan 35+ ball farq qiladi", "Оценка одного члена комиссии отличается от остальных на 35+ баллов"],
    ["R3", "Ball yakunlangandan keyin, takroran yoki sababsiz o‘zgartirilgan; mezonlar arizalardan keyin o‘zgargan", "Балл изменён после завершения, повторно или без причины; критерии изменены после начала приёма"],
    ["R4", "A'zo nomzod bilan munosabatini e'lon qilgan, lekin uni baholagan", "Член комиссии заявил о связи с кандидатом, но всё равно его оценил"],
    ["R5", "Bitta a'zo muntazam yuqori ball qo‘yadi, reyting izohsiz o‘zgartirilgan", "Один член систематически завышает баллы, рейтинг изменён без объяснения"],
    ["R6", "Onlayn test shubhali tez yechilgan yoki nomzod test oynasidan chiqqan", "Онлайн-тест решён подозрительно быстро или кандидат уходил из окна теста"],
  ];
  return (
    <div className="rounded-2xl border border-brand/30 bg-brand-50/50 dark:bg-brand/5">
      <button onClick={() => setOpen(!open)} className="flex w-full items-center gap-2 p-4 text-left">
        <HelpCircle className="h-5 w-5 shrink-0 text-brand" />
        <span className="flex-1 font-semibold">{L("Xavf foizi qanday hisoblanadi?", "Как считается процент риска?")}</span>
        <ChevronDown className={cn("h-4 w-4 transition", open && "rotate-180")} />
      </button>
      {open && (
        <div className="space-y-4 px-4 pb-4 text-sm">
          <div>
            <p className="font-semibold">1. {L("Ma'lumotlar qayerdan keladi", "Откуда берутся данные")}</p>
            <p className="text-muted-foreground">{L(
              "Tizim o‘zi baho qo‘ymaydi. U mavjud tanlov tizimidan (masalan, ARGOS vakansiyalar portali) tayyor natijalarni oladi: avtomatik test balli, har bir komissiya a'zosining suhbat bahosi, ballarni o‘zgartirish tarixi va manfaatlar to‘qnashuvi deklaratsiyalari.",
              "Система сама баллы не ставит. Она берёт готовые результаты из существующей конкурсной системы (например, портала вакансий ARGOS): балл автоматического теста, оценку каждого члена комиссии на собеседовании, историю изменений баллов и декларации о конфликте интересов.",
            )}</p>
          </div>
          <div>
            <p className="font-semibold">2. {L("6 ta qoida tekshiriladi", "Проверяются 6 правил")}</p>
            <ul className="mt-1 space-y-1">
              {rules.map(([id, uz, ru]) => <li key={id} className="flex gap-2"><span className="font-mono text-xs font-semibold text-brand">{id}</span><span className="text-muted-foreground">{L(uz, ru)}</span></li>)}
            </ul>
            <p className="mt-1 text-muted-foreground">{L("Har bir ishga tushgan qoida chegaradan qanchalik oshganiga qarab 25–75 ball beradi.", "Каждое сработавшее правило даёт 25–75 баллов в зависимости от того, насколько превышен порог.")}</p>
          </div>
          <div>
            <p className="font-semibold">3. {L("Ballar birlashtiriladi", "Баллы объединяются")}</p>
            <p className="text-muted-foreground">{L(
              "Xavf = 100 × (1 − (1 − b₁/100) × (1 − b₂/100) × …). Mustaqil signallar qancha ko‘p bo‘lsa, xavf shuncha yuqori, lekin 100% dan oshmaydi. Masalan, +63 va +38 → 77%.",
              "Риск = 100 × (1 − (1 − b₁/100) × (1 − b₂/100) × …). Чем больше независимых сигналов, тем выше риск, но не больше 100%. Например, +63 и +38 → 77%.",
            )}</p>
          </div>
          <div>
            <p className="font-semibold">4. {L("Daraja", "Уровень")}</p>
            <div className="mt-1 flex flex-wrap gap-2 text-xs">
              {([["past", "0–29"], ["orta", "30–59"], ["yuqori", "60–79"], ["kritik", "80–100"]] as const).map(([l, r]) => (
                <span key={l} className="rounded-md px-2 py-1 font-medium text-white" style={{ background: LEVEL_COLOR[l] }}>{r}% · {L(levelLabel(l), LEVEL_RU[l])}</span>
              ))}
            </div>
          </div>
          <p className="flex items-start gap-2 rounded-lg bg-amber-50 p-2 text-xs text-amber-900 dark:bg-amber-500/10 dark:text-amber-200"><ListChecks className="mt-0.5 h-3.5 w-3.5 shrink-0" />{L(
            "Xavf foizi korrupsiya isboti emas — bu auditor qayerga birinchi qarashi kerakligini ko‘rsatadi. Qarorni faqat inson qabul qiladi. Chegaralar prototip qiymatlari.",
            "Процент риска — не доказательство коррупции, а подсказка аудитору, куда смотреть в первую очередь. Решение принимает только человек. Пороги — значения прототипа.",
          )}</p>
        </div>
      )}
    </div>
  );
}
