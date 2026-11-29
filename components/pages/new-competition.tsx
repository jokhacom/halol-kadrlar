"use client";
import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Button, Dialog, Input, Label, Select } from "@/components/ui/primitives";
import { useI18n } from "@/lib/i18n";
import { useStore } from "@/lib/store";
import { DEFAULT_TEST_TIME_LIMIT_SEC, TEST_QUESTIONS } from "@/lib/test-bank";
import type { InterviewCriterion } from "@/lib/types";

/** Admin: announce a new (live) competition that candidates can apply to and take the built-in test. */
export function NewCompetitionDialog({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: (id: string) => void }) {
  const s = useStore();
  const { t } = useI18n();
  const [title, setTitle] = useState("Axborot texnologiyalari bo‘limi bosh mutaxassisi lavozimiga tanlov");
  const [position, setPosition] = useState("Bosh mutaxassis (IT)");
  const [orgId, setOrgId] = useState(s.data.organizations[0]?.id ?? "");
  const [vacancies, setVacancies] = useState(1);
  const [testWeight, setTestWeight] = useState(50);
  const [minutes, setMinutes] = useState(Math.round(DEFAULT_TEST_TIME_LIMIT_SEC / 60));
  const [criteria, setCriteria] = useState<InterviewCriterion[]>([
    { name: "Kasbiy bilim", weight: 40 },
    { name: "Vaziyatli masalani yechish", weight: 30 },
    { name: "Muloqot va kasbiy etika", weight: 30 },
  ]);
  const [committee, setCommittee] = useState<string[]>(["E01", "E02", "E03"]);
  const [error, setError] = useState("");
  const critSum = criteria.reduce((a, c) => a + (Number(c.weight) || 0), 0);
  const loginOf = (evId: string) => s.data.users.find((u) => u.evaluatorId === evId)?.username;

  function toggle(id: string) {
    setCommittee((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]));
  }
  function submit() {
    const r = s.createCompetition({ title, position, orgId, vacancies, testWeight, interviewCriteria: criteria, committee, testTimeLimitSec: minutes * 60 });
    if (!r.ok) return setError(t(r.error));
    setError("");
    onCreated(r.id!);
  }

  return (
    <Dialog open={open} onClose={onClose} title={t("Yangi tanlov e'lon qilish")} wide>
      <div className="space-y-4 text-sm">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2"><Label>{t("Tanlov nomi")}</Label><Input value={title} maxLength={160} onChange={(e) => setTitle(e.target.value)} /></div>
          <div><Label>{t("Lavozim")}</Label><Input value={position} maxLength={80} onChange={(e) => setPosition(e.target.value)} /></div>
          <div><Label>{t("Tashkilot")}</Label><Select className="w-full" value={orgId} onChange={(e) => setOrgId(e.target.value)}>{s.data.organizations.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</Select></div>
          <div><Label>{t("Bo‘sh o‘rinlar")}</Label><Input type="number" min={1} max={50} value={vacancies} onChange={(e) => setVacancies(Math.round(Number(e.target.value)))} /></div>
          <div><Label>{t("Test vaqti (daqiqa)")}</Label><Input type="number" min={1} max={60} value={minutes} onChange={(e) => setMinutes(Math.max(1, Math.min(60, Math.round(Number(e.target.value)))))} /></div>
        </div>

        <div className="rounded-xl border border-border p-3">
          <div className="mb-2 flex items-center justify-between"><span className="font-medium">{t("Yakuniy ball vaznlari")}</span><span className="font-mono text-xs">Test {testWeight}% · {t("Suhbat")} {100 - testWeight}%</span></div>
          <input type="range" min={10} max={90} step={5} value={testWeight} onChange={(e) => setTestWeight(Number(e.target.value))} className="w-full accent-brand" aria-label={t("Test vazni")} />
          <p className="mt-1 text-xs text-muted-foreground">{t("Onlayn test")}: {TEST_QUESTIONS.length} {t("savol, avtomatik tekshiriladi")}. {t("Mezonlar e'lon qilingach arizalar qabuli boshlanadi; keyingi o‘zgarishlar xavf tahliliga tushadi.")}</p>
        </div>

        <div className="rounded-xl border border-border p-3">
          <div className="mb-2 flex items-center justify-between"><span className="font-medium">{t("Suhbat mezonlari")}</span><span className={critSum === 100 ? "text-xs text-teal-700 dark:text-teal-300" : "text-xs text-red-600"}>{t("Jami")}: {critSum}%</span></div>
          <div className="space-y-2">
            {criteria.map((c, i) => (
              <div key={i} className="flex gap-2">
                <Input value={c.name} maxLength={60} onChange={(e) => setCriteria(criteria.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} />
                <Input className="w-24" type="number" min={0} max={100} value={c.weight} onChange={(e) => setCriteria(criteria.map((x, j) => (j === i ? { ...x, weight: Math.round(Number(e.target.value)) } : x)))} />
                <Button variant="ghost" size="icon" aria-label={t("O‘chirish")} disabled={criteria.length <= 1} onClick={() => setCriteria(criteria.filter((_, j) => j !== i))}><Trash2 className="h-4 w-4" /></Button>
              </div>
            ))}
          </div>
          {criteria.length < 5 && <Button variant="outline" size="sm" className="mt-2" onClick={() => setCriteria([...criteria, { name: "", weight: 0 }])}><Plus className="h-3.5 w-3.5" />{t("Mezon qo‘shish")}</Button>}
        </div>

        <div className="rounded-xl border border-border p-3">
          <div className="mb-2 font-medium">{t("Komissiya")} <span className="text-xs font-normal text-muted-foreground">({t("birinchi tanlangan — rais")})</span></div>
          <div className="grid max-h-52 gap-1 overflow-y-auto sm:grid-cols-2">
            {s.data.evaluators.map((e) => (
              <label key={e.id} className="flex items-center gap-2 rounded-lg px-2 py-1 hover:bg-muted">
                <input type="checkbox" checked={committee.includes(e.id)} onChange={() => toggle(e.id)} />
                <span className="min-w-0 truncate">{e.fullName}{committee[0] === e.id && <b className="ml-1 text-brand">· {t("Rais")}</b>}{loginOf(e.id) && <span className="ml-1 font-mono text-[11px] text-muted-foreground">({loginOf(e.id)})</span>}</span>
              </label>
            ))}
          </div>
        </div>

        {error && <p className="rounded-lg bg-red-50 p-2 text-red-700 dark:bg-red-500/10 dark:text-red-300" role="alert">{error}</p>}
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>{t("Bekor qilish")}</Button>
          <Button onClick={submit}>{t("E'lon qilish")}</Button>
        </div>
      </div>
    </Dialog>
  );
}
