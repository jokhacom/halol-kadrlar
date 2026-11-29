"use client";
import { useMemo, useState } from "react";
import { Button, Dialog, Input, Label, Select, Textarea } from "@/components/ui/primitives";
import { useL, WhyRisk } from "@/components/why-risk";
import { analyzeCompetition } from "@/lib/risk";
import { buildImported, useStore, type ImportDraft } from "@/lib/store";

const SAMPLE = `nomzod;test;A;B;C;munosabat
Ali Valiyev;42;94;92;90;
Dilnoza Karimova;88;85;80;82;
Sardor Rahimov;76;95;55;52;
Malika Yusupova;81;78;75;80;
Jasur Tursunov;35;40;38;42;`;

type Parsed = { draft: ImportDraft | null; errors: string[] };

function parse(text: string, title: string, orgId: string, committee: string[]): Parsed {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const errors: string[] = [];
  if (lines.length < 2) return { draft: null, errors: ["Sarlavha va kamida bitta qator kerak / Нужна строка заголовка и хотя бы одна строка"] };
  const sep = lines[0].includes(";") ? ";" : lines[0].includes("\t") ? "\t" : ",";
  const head = lines[0].split(sep).map((h) => h.trim().toLowerCase());
  const testIdx = head.findIndex((h) => h === "test" || h === "тест");
  const relIdx = head.findIndex((h) => h.startsWith("munosabat") || h.startsWith("связь") || h.startsWith("relation"));
  const evCols = head.map((h, i) => ({ h, i })).filter(({ h }) => /^[a-e]$/.test(h));
  if (testIdx < 0) errors.push("“test” ustuni topilmadi / нет столбца “test”");
  if (!evCols.length) errors.push("Komissiya ustunlari (A, B, C) topilmadi / нет столбцов комиссии (A, B, C)");
  const num = (v: string | undefined) => {
    if (v == null || v.trim() === "") return null;
    const n = Number(v.replace(",", "."));
    return Number.isFinite(n) && n >= 0 && n <= 100 ? Math.round(n) : NaN;
  };
  const rows: ImportDraft["rows"] = [];
  lines.slice(1).forEach((line, k) => {
    const cells = line.split(sep);
    const test = num(cells[testIdx]);
    const interviews = evCols.map(({ i }) => num(cells[i]));
    if (test == null || Number.isNaN(test) || interviews.some((x) => Number.isNaN(x))) { errors.push(`${k + 2}-qator: ballar 0–100 bo‘lishi kerak / строка ${k + 2}: баллы 0–100`); return; }
    const rel = relIdx >= 0 ? cells[relIdx]?.trim().toLowerCase() : "";
    const relationWith = rel ? evCols.findIndex(({ h }) => h === rel) : -1;
    rows.push({ fullName: (cells[0] ?? "").trim() || `Nomzod ${k + 1}`, test, interviews: interviews as (number | null)[], relationWith: relationWith >= 0 ? relationWith : undefined });
  });
  return { draft: errors.length ? null : { title, orgId, committee: committee.slice(0, evCols.length), rows }, errors };
}

/** Enter / paste a competition's results (demo ARGOS export format) and watch the risk % update live. */
export function ImportDialog({ open, onClose, onSaved }: { open: boolean; onClose: () => void; onSaved: (id: string) => void }) {
  const s = useStore();
  const L = useL();
  const [title, setTitle] = useState("Moliya bo‘limi bosh mutaxassisi lavozimiga tanlov");
  const [orgId, setOrgId] = useState(s.data.organizations[3]?.id ?? s.data.organizations[0].id);
  const [committee, setCommittee] = useState(["E01", "E02", "E03", "E04", "E05"]);
  const [text, setText] = useState(SAMPLE);
  const [error, setError] = useState("");
  const parsed = useMemo(() => parse(text, title, orgId, committee), [text, title, orgId, committee]);
  const preview = useMemo(() => {
    if (!parsed.draft) return null;
    const { comp, candidates, declarations } = buildImported(parsed.draft, "PREVIEW", 0, new Date().toISOString(), "");
    const result = analyzeCompetition({ competition: comp, candidates, audit: [], declarations, evaluators: s.data.evaluators }, s.riskConfig);
    return { result, ctx: { comp, candidates, audit: [], evaluators: s.data.evaluators } };
  }, [parsed.draft, s.data.evaluators, s.riskConfig]);
  const evCount = parsed.draft?.committee.length ?? 3;

  function save() {
    if (!parsed.draft) return;
    const r = s.importCompetition(parsed.draft);
    if (!r.ok) return setError(r.error);
    onSaved(r.id!);
  }

  return (
    <Dialog open={open} onClose={onClose} title={L("Tanlov natijalarini kiritish (ARGOS eksporti, demo)", "Ввод результатов конкурса (экспорт ARGOS, демо)")} xl>
      <div className="grid gap-5 text-sm lg:grid-cols-2">
        <div className="space-y-3">
          <p className="rounded-lg bg-muted/60 p-3 text-xs text-muted-foreground">{L(
            "Haqiqiy tizimda bu ma'lumotlar ARGOS portalidan avtomatik olinadi. Bu yerda ularni qo‘lda o‘zgartirib ko‘ring: o‘ng tomonda xavf foizi darhol qayta hisoblanadi. Ustunlar: nomzod; test; A, B, C — komissiya a'zolarining suhbat baholari; munosabat — nomzod bilan qarindoshligini e'lon qilgan a'zo harfi (ixtiyoriy).",
            "В реальной системе эти данные приходят из портала ARGOS автоматически. Здесь их можно менять вручную: справа процент риска пересчитывается сразу. Столбцы: кандидат; test — балл теста; A, B, C — оценки членов комиссии на собеседовании; munosabat — буква члена комиссии, заявившего о родстве с кандидатом (необязательно).",
          )}</p>
          <div><Label>{L("Tanlov nomi", "Название конкурса")}</Label><Input value={title} maxLength={160} onChange={(e) => setTitle(e.target.value)} /></div>
          <div><Label>{L("Tashkilot", "Организация")}</Label><Select className="w-full" value={orgId} onChange={(e) => setOrgId(e.target.value)}>{s.data.organizations.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</Select></div>
          <div className="grid gap-2 sm:grid-cols-3">
            {Array.from({ length: evCount }, (_, k) => (
              <div key={k}><Label>{L("A'zo", "Член")} {String.fromCharCode(65 + k)}</Label>
                <Select className="w-full" value={committee[k]} onChange={(e) => setCommittee(committee.map((c, j) => (j === k ? e.target.value : c)))}>{s.data.evaluators.map((ev) => <option key={ev.id} value={ev.id}>{ev.fullName}</option>)}</Select>
              </div>
            ))}
          </div>
          <div><Label>{L("Natijalar (CSV, “;” bilan)", "Результаты (CSV через “;”)")}</Label><Textarea className="min-h-[180px] font-mono text-xs" value={text} onChange={(e) => setText(e.target.value)} /></div>
          {parsed.errors.length > 0 && <ul className="list-disc rounded-lg bg-red-50 p-2 pl-6 text-xs text-red-700 dark:bg-red-500/10 dark:text-red-300">{parsed.errors.slice(0, 5).map((e) => <li key={e}>{e}</li>)}</ul>}
          {error && <p className="rounded-lg bg-red-50 p-2 text-red-700" role="alert">{error}</p>}
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setText(SAMPLE)}>{L("Namunani tiklash", "Вернуть пример")}</Button>
            <Button onClick={save} disabled={!parsed.draft}>{L("Saqlash va tahlilni ochish", "Сохранить и открыть анализ")}</Button>
          </div>
        </div>
        <div className="min-w-0">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{L("Jonli natija", "Результат в реальном времени")}</p>
          {preview ? <WhyRisk result={preview.result} ctx={preview.ctx} compact /> : <p className="text-muted-foreground">{L("Ma'lumotlarni to‘g‘rilang", "Исправьте данные")}</p>}
        </div>
      </div>
    </Dialog>
  );
}
