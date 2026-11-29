"use client";
import { Ban, BookOpen, FilePlus2, Info, Scale, Search, Settings2, ShieldAlert, ShieldCheck } from "lucide-react";
import { useMemo, useState } from "react";
import { PageHeader } from "@/components/app-shell";
import { RiskBadge, RiskExplanation, StatusBadge } from "@/components/risk";
import { HowRiskWorks, useL, WhyRiskFor } from "@/components/why-risk";
import { ImportDialog } from "./import-competition";
import { Badge, Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Input, Label, Select, Table, Tabs, Td, Th, useToast } from "@/components/ui/primitives";
import { useI18n } from "@/lib/i18n";
import { Link, useNavigate, useQuery } from "@/lib/nav";
import { DEFAULT_RISK_CONFIG, RULE_META, type RiskConfig, type RiskLevel, type RuleId } from "@/lib/risk";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";

export default function RiskAnalysisPage() {
  const { t } = useI18n();
  const [tab, setTab] = useState<"analysis" | "rules" | "ethics">("analysis");
  return (
    <div>
      <PageHeader title="AI Xavf tahlili" subtitle="Tushuntiriladigan, sozlanadigan qoidalarga asoslangan deterministik xavf mexanizmi. Mashinaviy o‘qitish modeli ishlatilmaydi — har bir ball manbasi ko‘rsatiladi." icon={ShieldAlert}
        actions={<Tabs value={tab} onChange={setTab} tabs={[{ id: "analysis", label: t("Tahlil") }, { id: "rules", label: t("Qoidalar") }, { id: "ethics", label: t("Etik tamoyillar") }]} />} />
      {tab === "analysis" && <Analysis />}
      {tab === "rules" && <Rules />}
      {tab === "ethics" && <Ethics />}
    </div>
  );
}

function Analysis() {
  const s = useStore();
  const { t } = useI18n();
  const q = useQuery();
  const navigate = useNavigate();
  const toast = useToast();
  const [search, setSearch] = useState("");
  const [lvl, setLvl] = useState<"all" | RiskLevel>("all");
  const list = useMemo(() => s.data.competitions
    .map((c) => ({ comp: c, r: s.results[c.id] }))
    .filter(({ comp, r }) => (lvl === "all" || r.level === lvl) && (comp.code + comp.title + comp.id).toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => b.r.score - a.r.score), [s.data.competitions, s.results, search, lvl]);
  const selId = q.get("id") ?? list[0]?.comp.id;
  const comp = s.data.competitions.find((c) => c.id === selId);
  const result = comp ? s.results[comp.id] : null;
  const compCases = s.data.cases.filter((c) => c.competitionId === comp?.id);
  const compAlerts = s.alerts.filter((a) => a.competitionId === comp?.id);
  const cands = s.data.candidates.filter((c) => c.competitionId === comp?.id);

  const L = useL();
  const [importing, setImporting] = useState(false);
  const [tech, setTech] = useState(false);
  return (
    <div className="space-y-6">
    <div className="flex flex-col gap-3 md:flex-row md:items-start">
      <div className="flex-1"><HowRiskWorks /></div>
      {(s.allows("cases:manage") || s.allows("settings:manage")) && <Button onClick={() => setImporting(true)} className="shrink-0"><FilePlus2 className="h-4 w-4" />{L("Ma'lumot kiritish / ARGOS importi", "Ввести данные / импорт из ARGOS")}</Button>}
    </div>
    {importing && <ImportDialog open={importing} onClose={() => setImporting(false)} onSaved={(id) => { setImporting(false); navigate(`/xavf-tahlili?id=${id}`); }} />}
    <div className="grid gap-6 lg:grid-cols-[340px_minmax(0,1fr)]">
      <Card className="lg:sticky lg:top-20 lg:max-h-[calc(100vh-7rem)] lg:self-start lg:overflow-hidden">
        <div className="space-y-2 border-b border-border p-3">
          <div className="relative"><Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" /><Input className="pl-9" placeholder={t("Tanlov kodi yoki nomi")} value={search} onChange={(e) => setSearch(e.target.value)} /></div>
          <Select className="w-full" value={lvl} onChange={(e) => setLvl(e.target.value as RiskLevel | "all")}><option value="all">{t("Barcha darajalar")}</option><option value="kritik">{t("Kritik xavf")}</option><option value="yuqori">{t("Yuqori xavf")}</option><option value="orta">{t("O‘rta xavf")}</option><option value="past">{t("Past xavf")}</option></Select>
        </div>
        <ul className="max-h-[420px] overflow-y-auto p-2 lg:max-h-[calc(100vh-15rem)]">
          {list.map(({ comp: c, r }) => (
            <li key={c.id}>
              <button onClick={() => navigate(`/xavf-tahlili?id=${c.id}`)} className={cn("flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition", c.id === selId ? "bg-brand-50 ring-1 ring-brand/20 dark:bg-brand/15" : "hover:bg-muted")}>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 text-sm font-medium">{c.code}{c.simulated && <Badge variant="red" className="px-1.5 py-0 text-[10px]">SIM</Badge>}{c.source === "argos" && <Badge variant="navy" className="px-1.5 py-0 text-[10px]">ARGOS</Badge>}{c.live && <Badge variant="teal" className="px-1.5 py-0 text-[10px]">LIVE</Badge>}</div>
                  <div className="truncate text-xs text-muted-foreground">{c.title}</div>
                </div>
                <RiskBadge score={r.score} className="shrink-0" />
              </button>
            </li>
          ))}
        </ul>
      </Card>

      {comp && result && (
        <div className="min-w-0 space-y-6">
          <Card>
            <CardHeader className="flex-row flex-wrap items-start justify-between gap-3 space-y-0">
              <div>
                <p className="font-mono text-xs text-muted-foreground">{comp.code} · {s.data.organizations.find((o) => o.id === comp.orgId)?.name}</p>
                <CardTitle className="mt-1 text-lg">{comp.title}</CardTitle>
                <CardDescription>{t("Bosqich")}: {t(comp.stage)} · {t("Nomzodlar soni")}: {cands.length} · {t("Komissiya")}: {comp.committee.length}</CardDescription>
              </div>
              <div className="flex flex-wrap gap-2">
                {s.allows("cases:manage") && compAlerts.map((a) => {
                  const cs = compCases.find((c) => c.alertKey === a.key);
                  return cs ? (
                    <Link key={a.key} href={`/tekshiruv?id=${cs.id}`} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border px-3 text-xs font-medium hover:bg-muted">{cs.id} <StatusBadge status={cs.status} /></Link>
                  ) : (
                    <Button key={a.key} size="sm" onClick={() => { const r = s.createCase(a.key); if (r.ok && "caseId" in r) { toast.show(`${t("Tekshiruv ishi ochildi")}: ${r.caseId}`); } }}><FilePlus2 className="h-3.5 w-3.5" />{a.rule}: {t("tekshiruv ochish")}</Button>
                  );
                })}
                {!s.allows("cases:manage") && compCases.map((cs) => <Link key={cs.id} href={`/tekshiruv?id=${cs.id}`} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border px-3 text-xs">{cs.id} <StatusBadge status={cs.status} /></Link>)}
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <WhyRiskFor key={comp.id} compId={comp.id} />
              <button onClick={() => setTech(!tech)} className="text-sm font-medium text-brand hover:underline">{tech ? L("Texnik tafsilotlarni yashirish", "Скрыть технические детали") : L("Texnik tafsilotlar: barcha dalillar, ishonchlilik, cheklovlar", "Технические детали: все доказательства, достоверность, ограничения")}</button>
              {tech && <RiskExplanation key={`${comp.id}-tech`} result={result} status={compCases[0] ? <StatusBadge status={compCases[0].status} /> : <Badge variant="neutral">{t(compAlerts.length ? "Ko‘rib chiqilmagan" : "Signal yo‘q")}</Badge>} />}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>{t("Komissiya baholarini solishtirish")}</CardTitle><CardDescription>{t("Nomzodlar psevdonimlashtirilgan (faqat ID). Rangli kataklar boshqa a'zolar o‘rtachasidan 20+ ball farqni bildiradi.")}</CardDescription></CardHeader>
            <CardContent><CommitteeMatrix compId={comp.id} /></CardContent>
          </Card>
        </div>
      )}
      {toast.node}
    </div>
    </div>
  );
}

export function CommitteeMatrix({ compId }: { compId: string }) {
  const s = useStore();
  const { t } = useI18n();
  const comp = s.data.competitions.find((c) => c.id === compId)!;
  const cands = s.data.candidates.filter((c) => c.competitionId === compId);
  const flagged = new Set(s.results[compId].indicators.filter((i) => !i.informational).map((i) => i.candidateId));
  const coi = s.data.declarations.filter((d) => d.competitionId === compId);
  return (
    <Table>
      <thead><tr><Th>ID</Th><Th className="text-right">{t("Test")}</Th><Th className="text-right">{t("Amaliy")}</Th>{comp.committee.map((e, i) => <Th key={e} className="text-center" title={s.data.evaluators.find((x) => x.id === e)?.fullName}>{t("Baholovchi")} {String.fromCharCode(65 + i)}</Th>)}<Th className="text-right">Δ max</Th></tr></thead>
      <tbody>
        {cands.map((c) => {
          const scores = comp.committee.map((e) => c.interviews.find((i) => i.evaluatorId === e)?.score);
          const valid = scores.filter((x): x is number => x != null);
          const spread = valid.length > 1 ? Math.max(...valid) - Math.min(...valid) : 0;
          return (
            <tr key={c.id} className={cn(flagged.has(c.id) && "bg-red-50/50 dark:bg-red-500/5")}>
              <Td className="font-mono text-xs">{c.id}{flagged.has(c.id) && <ShieldAlert className="ml-1 inline h-3.5 w-3.5 text-red-600" />}</Td>
              <Td className="text-right tabular-nums">{c.test ?? "—"}</Td>
              <Td className="text-right tabular-nums">{c.practical ?? "—"}</Td>
              {comp.committee.map((e, i) => {
                const v = scores[i];
                const others = valid.filter((_, k) => comp.committee[k] !== e);
                const om = others.length ? others.reduce((a, b) => a + b, 0) / others.length : v ?? 0;
                const dev = v != null ? v - om : 0;
                const hasCoi = coi.some((d) => d.evaluatorId === e && d.candidateId === c.id);
                return (
                  <Td key={e} className="text-center">
                    {v == null ? <span className="text-xs text-muted-foreground">{hasCoi ? t("chetlashgan") : "—"}</span> : (
                      <span className={cn("inline-flex min-w-[44px] items-center justify-center gap-1 rounded-md px-2 py-1 text-sm tabular-nums", Math.abs(dev) >= 20 ? (dev < 0 ? "bg-red-100 font-semibold text-red-800 dark:bg-red-500/20 dark:text-red-200" : "bg-orange-100 font-semibold text-orange-800 dark:bg-orange-500/20 dark:text-orange-200") : "")}>
                        {v}{hasCoi && <Scale className="h-3 w-3" aria-label="COI" />}
                      </span>
                    )}
                  </Td>
                );
              })}
              <Td className={cn("text-right tabular-nums", spread >= 35 && "font-semibold text-red-600")}>{spread}</Td>
            </tr>
          );
        })}
      </tbody>
    </Table>
  );
}

const RULE_DOC: Record<RuleId, { what: string; why: string }> = {
  R1: { what: "Yozma test va amaliy topshiriq o‘rtachasi bilan komissiya suhbati o‘rtachasi o‘rtasidagi farq chegaradan oshsa.", why: "Mustaqil va obyektiv baholarga zid subyektiv suhbat natijasi nomzodni sun'iy ravishda chetlatish yoki ko‘tarish belgisi bo‘lishi mumkin." },
  R2: { what: "Bir a'zoning bahosi boshqa a'zolar medianasidan chegaradan ko‘proq farq qilsa.", why: "Kelishilmagan keskin baho kelishuvsiz ta'sir yoki xolislik buzilishiga ishora qilishi mumkin." },
  R3: { what: "Yakunlangan baho o‘zgartirilsa, bitta baho takroran o‘zgartirilsa, sabab ko‘rsatilmasa yoki mezonlar arizalar boshlangandan keyin o‘zgartirilsa.", why: "Natijalarni yashirincha moslashtirish — eng keng tarqalgan manipulyatsiya usullaridan biri." },
  R4: { what: "A'zo e'lon qilgan yoki vakolatli reyestrda qayd etilgan munosabatga qaramay nomzodni baholasa.", why: "Manfaatlar to‘qnashuvi boshqarilmasa, qaror xolisligi shubha ostida qoladi." },
  R5: { what: "Bitta baholovchidan muntazam yuqori ballar, reytingni izohsiz o‘zgartirish, suhbat ballarini takroriy yirik tuzatish.", why: "Alohida holatda sezilmaydigan, lekin takrorlanuvchi naqshlar tizimli muammoni ko‘rsatadi." },
  R6: { what: "Onlayn test ajratilgan vaqtning juda kichik qismida yuqori ball bilan yechilsa yoki nomzod test vaqtida oynadan bir necha marta chiqsa.", why: "Savollar oldindan oshkor bo‘lishi yoki tashqi yordamdan foydalanish testning xolisligini buzadi." },
};

function Rules() {
  const s = useStore();
  const { t } = useI18n();
  const toast = useToast();
  const [cfg, setCfg] = useState<RiskConfig>(s.riskConfig);
  const editable = s.allows("risk:configure");
  const num = (path: [keyof RiskConfig, string], label: string, min: number, max: number, step = 1) => (
    <div>
      <Label>{t(label)}</Label>
      <Input type="number" min={min} max={max} step={step} disabled={!editable} value={(cfg[path[0]] as unknown as Record<string, number>)[path[1]]}
        onChange={(e) => setCfg({ ...cfg, [path[0]]: { ...cfg[path[0]], [path[1]]: Math.max(min, Math.min(max, Number(e.target.value))) } })} />
    </div>
  );
  const ruleKey: Record<RuleId, keyof RiskConfig> = { R1: "scoreGap", R2: "dispersion", R3: "modification", R4: "coi", R5: "patterns", R6: "testIntegrity" };
  return (
    <div className="space-y-4">
      {!editable && <p className="flex items-center gap-2 rounded-xl border border-border bg-muted/50 p-3 text-sm"><Info className="h-4 w-4" />{t("Qoidalarni faqat administrator o‘zgartira oladi (vazifalar taqsimoti). Har bir o‘zgarish audit jurnaliga yoziladi.")}</p>}
      <div className="grid gap-4 lg:grid-cols-2">
        {(Object.keys(RULE_META) as RuleId[]).map((r) => {
          const k = ruleKey[r];
          const enabled = cfg[k].enabled;
          return (
            <Card key={r} className={cn(!enabled && "opacity-60")}>
              <CardHeader className="flex-row items-start justify-between gap-3 space-y-0">
                <div><p className="font-mono text-xs text-brand">{r}</p><CardTitle>{t(RULE_META[r].title)}</CardTitle></div>
                <label className="flex items-center gap-2 text-xs"><input type="checkbox" disabled={!editable} checked={enabled} onChange={(e) => setCfg({ ...cfg, [k]: { ...cfg[k], enabled: e.target.checked } })} />{t("Faol")}</label>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-sm"><b>{t("Qachon")}:</b> {t(RULE_DOC[r].what)}</p>
                <p className="text-sm text-muted-foreground"><b>{t("Nima uchun")}:</b> {t(RULE_DOC[r].why)}</p>
                <div className="grid grid-cols-2 gap-3">
                  {r === "R1" && <>{num(["scoreGap", "threshold"], "Farq chegarasi (ball)", 10, 90)}{num(["scoreGap", "weight"], "Vazn koeffitsienti", 0.1, 2, 0.1)}</>}
                  {r === "R2" && <>{num(["dispersion", "threshold"], "Mediana og‘ishi (ball)", 10, 90)}{num(["dispersion", "weight"], "Vazn koeffitsienti", 0.1, 2, 0.1)}</>}
                  {r === "R3" && <>{num(["modification", "repeatThreshold"], "Takroriy o‘zgarishlar soni", 2, 10)}{num(["modification", "weight"], "Vazn koeffitsienti", 0.1, 2, 0.1)}</>}
                  {r === "R4" && <>{num(["coi", "weight"], "Vazn koeffitsienti", 0.1, 2, 0.1)}</>}
                  {r === "R5" && <>{num(["patterns", "concentrationDelta"], "Yuqori ball farqi", 5, 60)}{num(["patterns", "minOccurrences"], "Minimal holatlar", 2, 10)}{num(["patterns", "adjustmentDelta"], "Yirik tuzatish (ball)", 5, 60)}{num(["patterns", "weight"], "Vazn koeffitsienti", 0.1, 2, 0.1)}</>}
                  {r === "R6" && <>{num(["testIntegrity", "fastRatio"], "Tez yechish ulushi (0–1)", 0.05, 0.5, 0.05)}{num(["testIntegrity", "fastMinScore"], "Minimal ball (tez yechishda)", 30, 100)}{num(["testIntegrity", "tabSwitches"], "Oynadan chiqishlar soni", 1, 20)}{num(["testIntegrity", "weight"], "Vazn koeffitsienti", 0.1, 2, 0.1)}</>}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><Settings2 className="h-4 w-4" />{t("Ballarni birlashtirish")}</CardTitle></CardHeader>
        <CardContent className="space-y-2 text-sm">
          <p>{t("Har bir indikator 0–75 oralig‘ida ball beradi. Umumiy baho mustaqil ehtimolliklarni birlashtirish formulasi bilan hisoblanadi: 100 × (1 − Π(1 − pᵢ/100)). Bu bir nechta zaif signal umumiy bahoni oshirishini, lekin 100 dan oshmasligini ta'minlaydi.")}</p>
          <div className="grid gap-2 sm:grid-cols-4">
            {[["0–29", "Past xavf", "#0d9488"], ["30–59", "O‘rta xavf", "#fab219"], ["60–79", "Yuqori xavf", "#ec835a"], ["80–100", "Kritik xavf", "#d03b3b"]].map(([r, l, c]) => (
              <div key={l} className="rounded-lg border border-border p-2"><div className="h-1.5 rounded-full" style={{ background: c }} /><div className="mt-1.5 text-xs font-medium">{t(l)}</div><div className="font-mono text-[11px] text-muted-foreground">{r}</div></div>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">{t("Chegaralar prototip uchun belgilangan va O‘zbekistonning rasmiy normativ standarti emas.")}</p>
        </CardContent>
      </Card>
      {editable && (
        <div className="flex gap-2">
          <Button onClick={() => { const r = s.updateRiskConfig(cfg); toast.show(r.ok ? t(r.message ?? "Saqlandi") : t(r.error), r.ok ? "ok" : "err"); }}>{t("Saqlash")}</Button>
          <Button variant="outline" onClick={() => setCfg(DEFAULT_RISK_CONFIG)}>{t("Standart qiymatlar")}</Button>
        </div>
      )}
      {toast.node}
    </div>
  );
}

function Ethics() {
  const { t } = useI18n();
  const items = [
    [ShieldCheck, "Inson nazorati", "Tizim faqat signal beradi. Ayblash, rad etish yoki diskvalifikatsiya qilish qarori faqat vakolatli shaxs tomonidan, tekshiruvdan so‘ng qabul qilinadi."],
    [Ban, "Taqiqlangan xulosalar", "Qarindoshlik familiya, millat, tashqi ko‘rinish, yashash joyi yoki AI taxminlari asosida aniqlanmaydi. Faqat e'lon qilingan va qonuniy olingan ma'lumotlar ishlatiladi."],
    [BookOpen, "Tushuntiriladiganlik", "Har bir indikator — ochiq qoida, chegara va dalillar ro‘yxati. Mashinaviy o‘qitish modeli o‘qitilmagan va tasdiqlanmagan, shuning uchun bashorat sifatida taqdim etilmaydi."],
    [Scale, "Adolatli ko‘rib chiqish", "Auditor nomzodlarni psevdonimlashtirilgan ID bo‘yicha ko‘radi. Komissiya a'zosiga izoh berish imkoniyati beriladi. Nomzod apellyatsiya bera oladi."],
    [Info, "Cheklovlar", "Ball farqi haqiqiy natijani ham aks ettirishi mumkin. Ishonchlilik darajasi va ma'lumot cheklovlari har bir tahlilda ko‘rsatiladi."],
  ] as const;
  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {items.map(([Icon, title, text]) => (
        <Card key={title} className="p-5">
          <div className="mb-3 grid h-10 w-10 place-items-center rounded-xl bg-brand-50 text-brand dark:bg-brand/15"><Icon className="h-5 w-5" /></div>
          <h3 className="font-semibold">{t(title)}</h3>
          <p className="mt-1 text-sm text-muted-foreground">{t(text)}</p>
        </Card>
      ))}
    </div>
  );
}
