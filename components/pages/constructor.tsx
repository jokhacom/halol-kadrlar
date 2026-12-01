"use client";
import { ArrowDown, ArrowUp, CheckCircle2, ChevronDown, Copy, FlaskConical, GitBranch, Lock, Plus, Play, Save, ShieldCheck, Star, Trash2, Wrench, XCircle } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { PageHeader } from "@/components/app-shell";
import { MethodTest, useL, useTx } from "@/components/method-test";
import { LEVEL_COLOR } from "@/components/risk";
import { Badge, Button, Card, Dialog, Input, Label, Select, Table, Tabs, Td, Textarea, Th, useToast } from "@/components/ui/primitives";
import { analyzeMethod, blankItem, KIND_META, passport, simulate, type Item, type ItemKind, type MethodResult, type Methodology, type Persona, type SjtOption, type Trait, type Txt } from "@/lib/methodology";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";

const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));
const KINDS = Object.keys(KIND_META) as ItemKind[];
const preview = (it: Item, tx: (x: Txt) => string) => (it.kind === "forced" ? `${tx(it.a.text)}  ⟷  ${tx(it.b.text)}` : tx(it.text)) || "—";

/** Admin: build fake-resistant methodologies from 7 item types, check them against simulated fakers, activate. */
export default function ConstructorPage() {
  const s = useStore();
  const L = useL();
  const tx = useTx();
  const toast = useToast();
  const [selId, setSelId] = useState(s.activeMethodologyId);
  const selected = s.allMethodologies.find((m) => m.id === selId) ?? s.allMethodologies[0];
  const [draft, setDraft] = useState<Methodology>(() => clone(selected));
  const [tab, setTab] = useState<"items" | "traits" | "settings" | "check">("items");
  const [reasonFor, setReasonFor] = useState<null | "save" | "activate" | "delete">(null);
  const [previewOn, setPreviewOn] = useState(false);
  useEffect(() => { setDraft(clone(selected)); }, [selected.id, selected.updatedAt]); // eslint-disable-line react-hooks/exhaustive-deps
  const ro = !!draft.builtIn;
  const dirty = JSON.stringify(draft) !== JSON.stringify(selected);

  function duplicate() {
    const copy: Methodology = { ...clone(draft), id: `M-NEW-${Date.now().toString(36)}`, builtIn: false, title: { ru: `${draft.title.ru} (копия)`, uz: `${draft.title.uz} (nusxa)` } };
    const r = s.saveMethodology(copy, "Nusxa yaratildi / Создана копия");
    if (!r.ok) return toast.show(r.error, "err");
    setSelId(r.id!);
    toast.show(L("Nusxa yaratildi — endi tahrirlash mumkin", "Копия создана — теперь её можно редактировать"));
  }
  function confirm(reason: string) {
    const r = reasonFor === "save" ? s.saveMethodology(draft, reason) : reasonFor === "activate" ? s.setActiveMethodology(draft.id, reason) : s.deleteMethodology(draft.id, reason);
    if (!r.ok) return toast.show(r.error, "err");
    if (reasonFor === "delete") setSelId(s.activeMethodologyId);
    const newId = (r as { id?: string }).id; if (reasonFor === "save" && newId) setSelId(newId);
    setReasonFor(null);
    toast.show(L("Saqlandi. Kuzatuvchiga signal yuborildi.", "Сохранено. Независимому наблюдателю отправлен сигнал."));
  }

  return (
    <div className="space-y-5">
      <PageHeader title={L("Metodikalar konstruktori", "Конструктор методик")} icon={Wrench}
        subtitle={L("Soxtalashtirib bo‘lmaydigan testlarni yig‘ing: 7 xil savol, yolg‘on shkalasi, soxta atamalar, ko‘zgu juftliklar, tasodifiy pullar, tarmoqlanish. Har bir o‘zgarish o‘zgarmas jurnalga yoziladi.", "Собирайте тесты, которые нельзя «пройти правильно»: 7 типов вопросов, шкала лжи, фиктивные термины, зеркальные пары, случайные пулы, ветвление. Каждое изменение пишется в неизменяемый журнал.")} />
      <div className="grid gap-5 lg:grid-cols-[280px_1fr]">
        <div className="space-y-3">
          <Card className="divide-y divide-border">
            {s.allMethodologies.map((m) => (
              <button key={m.id} onClick={() => setSelId(m.id)} className={cn("w-full px-4 py-3 text-left text-sm transition", m.id === selId ? "bg-brand-50 dark:bg-brand/15" : "hover:bg-muted")}>
                <span className="flex items-center gap-1.5 font-medium">{m.id === s.activeMethodologyId && <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />}{tx(m.title)}</span>
                <span className="text-xs text-muted-foreground">{m.items.length} {L("savol", "вопр.")} · {m.traits.length} {L("shkala", "шкал")}{m.builtIn && ` · ${L("o‘rnatilgan", "базовая")}`}</span>
              </button>
            ))}
          </Card>
          <Button variant="outline" className="w-full" onClick={duplicate}><Copy className="h-4 w-4" />{L("Tanlanganidan nusxa olish", "Копия выбранной")}</Button>
          <Card className="space-y-1 p-4 text-xs text-muted-foreground">
            <p className="flex items-center gap-1.5 font-semibold text-foreground"><Lock className="h-3.5 w-3.5" />{L("Avtomat rejimi", "Режим автомата")}</p>
            <p>{L("Natijani hech kim qo‘lda o‘zgartira olmaydi. Nomzod natijasi topshirilgan paytdagi metodika nusxasi bo‘yicha hisoblanadi — keyingi tahrirlar eski natijalarga ta'sir qilmaydi.", "Результат никто не может изменить вручную. Каждый результат считается по копии методики на момент прохождения — поздние правки не влияют на старые результаты.")}</p>
          </Card>
        </div>

        <div className="min-w-0 space-y-4">
          <Card className="space-y-3 p-5">
            {ro && <p className="flex items-center gap-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:bg-amber-500/10 dark:text-amber-200"><Lock className="h-4 w-4" />{L("Asosiy metodika himoyalangan. Tahrirlash uchun nusxa oling.", "Базовая методика защищена от изменений. Чтобы редактировать, сделайте копию.")}</p>}
            <div className="grid gap-3 md:grid-cols-2">
              <TxtField label={L("Nomi", "Название")} value={draft.title} disabled={ro} onChange={(title) => setDraft({ ...draft, title })} />
              <TxtField label={L("Tavsif", "Описание")} value={draft.description} disabled={ro} onChange={(description) => setDraft({ ...draft, description })} />
            </div>
            <div className="flex flex-wrap gap-2">
              <Button disabled={ro || !dirty} onClick={() => setReasonFor("save")}><Save className="h-4 w-4" />{L("Saqlash", "Сохранить")}</Button>
              <Button variant="outline" onClick={() => setPreviewOn(true)}><Play className="h-4 w-4" />{L("Nomzod sifatida o‘tish", "Пройти как кандидат")}</Button>
              {draft.id !== s.activeMethodologyId && !dirty && <Button variant="outline" onClick={() => setReasonFor("activate")}><Star className="h-4 w-4" />{L("Faol qilish", "Сделать активной")}</Button>}
              {!ro && draft.id !== s.activeMethodologyId && <Button variant="ghost" onClick={() => setReasonFor("delete")}><Trash2 className="h-4 w-4" />{L("O‘chirish", "Удалить")}</Button>}
              {draft.id === s.activeMethodologyId && <Badge variant="neutral" className="self-center">{L("Hozir nomzodlarga beriladi", "Сейчас выдаётся кандидатам")}</Badge>}
            </div>
          </Card>

          <Tabs value={tab} onChange={setTab} tabs={[
            { id: "items", label: `${L("Savollar", "Вопросы")} (${draft.items.length})` },
            { id: "traits", label: `${L("Shkalalar", "Шкалы")} (${draft.traits.length})` },
            { id: "settings", label: L("Sozlamalar", "Настройки") },
            { id: "check", label: <span className="flex items-center gap-1.5"><ShieldCheck className="h-4 w-4" />{L("Pasport va krash-test", "Паспорт и краш-тест")}</span> },
          ]} />

          {tab === "items" && <ItemsTab m={draft} ro={ro} onChange={setDraft} />}
          {tab === "traits" && <TraitsTab m={draft} ro={ro} onChange={setDraft} />}
          {tab === "settings" && <SettingsTab m={draft} ro={ro} onChange={setDraft} />}
          {tab === "check" && <CheckTab m={draft} />}
        </div>
      </div>

      <ReasonDialog open={!!reasonFor} kind={reasonFor} onClose={() => setReasonFor(null)} onConfirm={confirm} />
      <Dialog open={previewOn} onClose={() => setPreviewOn(false)} title={L("Ko‘rib chiqish: nomzod ko‘zi bilan", "Предпросмотр глазами кандидата")} wide>
        {previewOn && <PreviewRun m={draft} />}
      </Dialog>
      {toast.node}
    </div>
  );
}

function ReasonDialog({ open, kind, onClose, onConfirm }: { open: boolean; kind: null | "save" | "activate" | "delete"; onClose: () => void; onConfirm: (r: string) => void }) {
  const L = useL();
  const [reason, setReason] = useState("");
  useEffect(() => { if (open) setReason(""); }, [open]);
  const title = kind === "activate" ? L("Faol metodikani almashtirish", "Сменить активную методику") : kind === "delete" ? L("Metodikani o‘chirish", "Удалить методику") : L("O‘zgarishlarni saqlash", "Сохранить изменения");
  return (
    <Dialog open={open} onClose={onClose} title={title}>
      <div className="space-y-3">
        <p className="rounded-lg bg-muted px-3 py-2 text-sm">{L("Bu aralashuv hisoblanadi: u o‘chirib bo‘lmaydigan jurnalga yoziladi va avtomatik ravishda mustaqil kuzatuvchiga (komplayens) yuboriladi.", "Это вмешательство: оно запишется в журнал, который нельзя удалить, и автоматически уйдёт независимому наблюдателю (комплаенс).")}</p>
        <Label>{L("Sabab", "Причина")}</Label>
        <Textarea value={reason} maxLength={300} onChange={(e) => setReason(e.target.value)} placeholder={L("Masalan: yangi vaziyatli savollar qo‘shildi", "Например: добавлены новые ситуации для водителей")} />
        <div className="flex justify-end gap-2"><Button variant="outline" onClick={onClose}>{L("Bekor", "Отмена")}</Button><Button disabled={reason.trim().length < 5} onClick={() => onConfirm(reason)}>{L("Tasdiqlash", "Подтвердить")}</Button></div>
      </div>
    </Dialog>
  );
}

function TxtField({ label, value, onChange, disabled, area }: { label: string; value: Txt; onChange: (v: Txt) => void; disabled?: boolean; area?: boolean }) {
  const F = area ? Textarea : Input;
  return (
    <div className="space-y-1.5">
      <Label className="mb-0">{label}</Label>
      <div className="flex items-start gap-2"><span className="mt-2.5 w-6 text-[10px] font-semibold text-muted-foreground">RU</span><F className={area ? "min-h-[60px]" : ""} disabled={disabled} value={value.ru} onChange={(e) => onChange({ ...value, ru: e.target.value })} /></div>
      <div className="flex items-start gap-2"><span className="mt-2.5 w-6 text-[10px] font-semibold text-muted-foreground">UZ</span><F className={area ? "min-h-[60px]" : ""} disabled={disabled} value={value.uz} onChange={(e) => onChange({ ...value, uz: e.target.value })} /></div>
    </div>
  );
}

/* ───────────── Items ───────────── */

function ItemsTab({ m, ro, onChange }: { m: Methodology; ro: boolean; onChange: (m: Methodology) => void }) {
  const L = useL();
  const tx = useTx();
  const [open, setOpen] = useState<string | null>(null);
  const [filter, setFilter] = useState<ItemKind | "all">("all");
  const setItems = (items: Item[]) => onChange({ ...m, items });
  const update = (id: string, it: Item) => setItems(m.items.map((x) => (x.id === id ? it : x)));
  const move = (i: number, d: -1 | 1) => { const a = [...m.items]; const j = i + d; if (j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j], a[i]]; setItems(a); };
  function add(kind: ItemKind) {
    const prefix = { likert: "L", forced: "F", sjt: "S", lie: "D", overclaim: "K", estimate: "E", attention: "A" }[kind];
    let n = 1;
    while (m.items.some((x) => x.id === `${prefix}${n}`)) n++;
    const it = blankItem(kind, `${prefix}${n}`, m.traits[0]?.id ?? "gifts");
    setItems([...m.items, it]);
    setOpen(it.id);
    setFilter("all");
  }
  const shown = m.items.map((it, i) => ({ it, i })).filter(({ it }) => filter === "all" || it.kind === filter);
  return (
    <div className="space-y-4">
      {!ro && (
        <Card className="p-4">
          <p className="mb-2 text-sm font-semibold">{L("Savol qo‘shish", "Добавить вопрос")}</p>
          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
            {KINDS.map((k) => (
              <button key={k} onClick={() => add(k)} className="rounded-xl border border-border p-3 text-left transition hover:border-brand hover:bg-muted">
                <span className="flex items-center gap-2 text-sm font-medium"><span className="h-2.5 w-2.5 rounded-full" style={{ background: KIND_META[k].color }} /><Plus className="h-3.5 w-3.5" />{tx(KIND_META[k].name)}</span>
                <span className="mt-1 block text-xs text-muted-foreground">{tx(KIND_META[k].why)}</span>
              </button>
            ))}
          </div>
        </Card>
      )}
      <div className="flex flex-wrap gap-1.5">
        <button onClick={() => setFilter("all")} className={cn("rounded-full border px-3 py-1 text-xs", filter === "all" ? "border-brand bg-brand text-white" : "border-border")}>{L("Hammasi", "Все")} {m.items.length}</button>
        {KINDS.map((k) => { const n = m.items.filter((x) => x.kind === k).length; return n ? <button key={k} onClick={() => setFilter(k)} className={cn("rounded-full border px-3 py-1 text-xs", filter === k ? "border-brand bg-brand text-white" : "border-border")}>{tx(KIND_META[k].name).split(" (")[0]} {n}</button> : null; })}
      </div>
      <Card className="divide-y divide-border">
        {shown.map(({ it, i }) => (
          <div key={it.id}>
            <div className="flex items-center gap-2 px-4 py-2.5">
              <button className="flex min-w-0 flex-1 items-center gap-2 text-left" onClick={() => setOpen(open === it.id ? null : it.id)}>
                <span className="w-9 shrink-0 font-mono text-xs text-muted-foreground">{it.id}</span>
                <span className="shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-semibold text-white" style={{ background: KIND_META[it.kind].color }}>{tx(KIND_META[it.kind].name).split(" (")[0]}</span>
                <span className="min-w-0 flex-1 truncate text-sm">{preview(it, tx)}</span>
                {it.pool && <Badge variant="neutral">pool: {it.pool}</Badge>}
                {it.showIf && <GitBranch className="h-3.5 w-3.5 shrink-0 text-brand" />}
                {it.kind === "likert" && it.mirrorOf && <Badge variant="neutral">⟷ {it.mirrorOf}</Badge>}
                {it.kind === "overclaim" && it.bogus && <Badge variant="neutral">{L("soxta", "фиктивный")}</Badge>}
                <ChevronDown className={cn("h-4 w-4 shrink-0 transition", open === it.id && "rotate-180")} />
              </button>
              {!ro && <>
                <button onClick={() => move(i, -1)} className="rounded p-1 hover:bg-muted" aria-label="up"><ArrowUp className="h-3.5 w-3.5" /></button>
                <button onClick={() => move(i, 1)} className="rounded p-1 hover:bg-muted" aria-label="down"><ArrowDown className="h-3.5 w-3.5" /></button>
                <button onClick={() => setItems(m.items.filter((x) => x.id !== it.id))} className="rounded p-1 text-red-600 hover:bg-muted" aria-label="delete"><Trash2 className="h-3.5 w-3.5" /></button>
              </>}
            </div>
            {open === it.id && <div className="border-t border-border bg-muted/30 p-4"><ItemEditor it={it} m={m} ro={ro} onChange={(x) => update(it.id, x)} /></div>}
          </div>
        ))}
      </Card>
    </div>
  );
}

function TraitSelect({ m, value, onChange, disabled, allowNone }: { m: Methodology; value?: string; onChange: (v: string | undefined) => void; disabled?: boolean; allowNone?: boolean }) {
  const tx = useTx();
  const L = useL();
  return (
    <Select disabled={disabled} value={value ?? ""} onChange={(e) => onChange(e.target.value || undefined)} className="w-full">
      {allowNone && <option value="">{L("— neytral (xavf bilan bog‘liq emas)", "— нейтральное (не связано с риском)")}</option>}
      {m.traits.map((t) => <option key={t.id} value={t.id}>{tx(t.name)}</option>)}
    </Select>
  );
}

function ItemEditor({ it, m, ro, onChange }: { it: Item; m: Methodology; ro: boolean; onChange: (it: Item) => void }) {
  const L = useL();
  const tx = useTx();
  const parents = m.items.filter((x) => x.id !== it.id && (x.kind === "sjt" || x.kind === "likert" || x.kind === "lie" || x.kind === "forced"));
  const common = (
    <div className="grid gap-3 sm:grid-cols-4">
      <div><Label>{L("Pul (tasodifiy tanlash)", "Пул (случайный выбор)")}</Label><Input disabled={ro} value={it.pool ?? ""} placeholder="—" onChange={(e) => onChange({ ...it, pool: e.target.value.trim() || undefined })} /></div>
      <div><Label>{L("Vaqt limiti, son.", "Лимит времени, сек")}</Label><Input disabled={ro} type="number" min={0} max={300} value={it.timeLimitSec ?? ""} placeholder="—" onChange={(e) => onChange({ ...it, timeLimitSec: +e.target.value || undefined })} /></div>
      <div><Label>{L("Vazn", "Вес")}</Label><Input disabled={ro} type="number" min={0.5} max={3} step={0.5} value={it.weight ?? 1} onChange={(e) => onChange({ ...it, weight: +e.target.value || 1 })} /></div>
      <div>
        <Label>{L("Tarmoqlanish: faqat agar…", "Ветвление: показать, только если…")}</Label>
        <div className="flex gap-1">
          <Select disabled={ro} className="w-full" value={it.showIf?.item ?? ""} onChange={(e) => onChange({ ...it, showIf: e.target.value ? { item: e.target.value, values: it.showIf?.values ?? [0] } : undefined })}>
            <option value="">—</option>{parents.map((p) => <option key={p.id} value={p.id}>{p.id}</option>)}
          </Select>
          {it.showIf && <Input disabled={ro} className="w-20" title={L("Javob raqamlari (0 dan), vergul bilan", "Номера ответов (с 0), через запятую")} value={it.showIf.values.join(",")} onChange={(e) => onChange({ ...it, showIf: { item: it.showIf!.item, values: e.target.value.split(",").map((x) => parseInt(x)).filter((x) => !isNaN(x)) } })} />}
        </div>
      </div>
    </div>
  );
  let body: React.ReactNode = null;
  switch (it.kind) {
    case "likert":
      body = <>
        <TxtField area label={L("Fikr", "Утверждение")} value={it.text} disabled={ro} onChange={(text) => onChange({ ...it, text })} />
        <div className="grid gap-3 sm:grid-cols-3">
          <div><Label>{L("Shkala", "Шкала")}</Label><TraitSelect m={m} value={it.trait} disabled={ro} onChange={(v) => onChange({ ...it, trait: v ?? it.trait })} /></div>
          <label className="mt-6 flex items-center gap-2 text-sm"><input type="checkbox" disabled={ro} checked={!!it.reverse} onChange={(e) => onChange({ ...it, reverse: e.target.checked })} />{L("Teskari: rozilik = kam xavf", "Обратный: согласие = меньше риска")}</label>
          <div><Label>{L("Ko‘zgu jufti", "Зеркальная пара")}</Label><Select disabled={ro} className="w-full" value={it.mirrorOf ?? ""} onChange={(e) => onChange({ ...it, mirrorOf: e.target.value || undefined })}><option value="">—</option>{m.items.filter((x) => x.kind === "likert" && x.id !== it.id).map((x) => <option key={x.id} value={x.id}>{x.id}</option>)}</Select></div>
        </div>
      </>;
      break;
    case "forced":
      body = <div className="grid gap-4 md:grid-cols-2">
        {(["a", "b"] as const).map((k) => (
          <div key={k} className="space-y-2 rounded-xl border border-border bg-card p-3">
            <TxtField area label={`${L("Variant", "Вариант")} ${k.toUpperCase()}`} value={it[k].text} disabled={ro} onChange={(text) => onChange({ ...it, [k]: { ...it[k], text } })} />
            <div className="grid grid-cols-[1fr_80px] gap-2">
              <TraitSelect m={m} allowNone value={it[k].trait} disabled={ro} onChange={(v) => onChange({ ...it, [k]: { ...it[k], trait: v, w: v ? it[k].w || 3 : 0 } })} />
              <Input disabled={ro || !it[k].trait} type="number" min={0} max={5} value={it[k].w} onChange={(e) => onChange({ ...it, [k]: { ...it[k], w: +e.target.value } })} />
            </div>
          </div>
        ))}
        <p className="text-xs text-muted-foreground md:col-span-2">{L("Maslahat: ikkala variant ham bir xil darajada ijobiy eshitilishi kerak. Faqat bittasi yashirin xavf shkalasiga bog‘langan.", "Совет: оба варианта должны звучать одинаково привлекательно. Только один скрыто связан со шкалой риска.")}</p>
      </div>;
      break;
    case "sjt":
      body = <>
        <TxtField area label={L("Vaziyat", "Ситуация")} value={it.text} disabled={ro} onChange={(text) => onChange({ ...it, text })} />
        <div className="max-w-xs"><Label>{L("Format", "Формат")}</Label><Select disabled={ro} className="w-full" value={it.mode} onChange={(e) => onChange({ ...it, mode: e.target.value as "single" | "mostLeast" })}><option value="mostLeast">{L("Eng ehtimol / eng kam", "Скорее всего / меньше всего")}</option><option value="single">{L("Bitta javob", "Один ответ")}</option></Select></div>
        <div className="space-y-2">
          {it.options.map((o, k) => (
            <div key={k} className="space-y-2 rounded-xl border border-border bg-card p-3">
              <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground"><span>{L("Variant", "Вариант")} {k}</span>{!ro && it.options.length > 2 && <button onClick={() => onChange({ ...it, options: it.options.filter((_, j) => j !== k) })} className="text-red-600"><Trash2 className="h-3.5 w-3.5" /></button>}</div>
              <TxtField label="" value={o.text} disabled={ro} onChange={(text) => onChange({ ...it, options: it.options.map((x, j) => (j === k ? { ...x, text } : x)) })} />
              <div className="flex flex-wrap gap-2">
                {m.traits.map((t) => (
                  <label key={t.id} className="flex items-center gap-1 rounded-lg bg-muted px-2 py-1 text-[11px]">{tx(t.name).split(" ")[0]}
                    <input disabled={ro} type="number" min={0} max={5} className="w-10 rounded border border-border bg-card px-1" value={o.w[t.id] ?? 0} onChange={(e) => { const w = { ...o.w, [t.id]: +e.target.value }; if (!w[t.id]) delete w[t.id]; onChange({ ...it, options: it.options.map((x, j) => (j === k ? { ...x, w } : x)) as SjtOption[] }); }} />
                  </label>
                ))}
              </div>
            </div>
          ))}
          {!ro && it.options.length < 6 && <Button size="sm" variant="outline" onClick={() => onChange({ ...it, options: [...it.options, { text: { ru: "", uz: "" }, w: {} }] })}><Plus className="h-3.5 w-3.5" />{L("Variant", "Вариант")}</Button>}
          <p className="text-xs text-muted-foreground">{L("Raqamlar — har bir shkala bo‘yicha xavf bali (0–5). Nomzod ularni ko‘rmaydi. Yaxshi vaziyatda bir nechta variant “to‘g‘ri” ko‘rinadi.", "Цифры — баллы риска по каждой шкале (0–5). Кандидат их не видит. В хорошей ситуации несколько вариантов выглядят «правильными».")}</p>
        </div>
      </>;
      break;
    case "lie": body = <TxtField area label={L("Deyarli imkonsiz fazilat", "Почти невозможное качество")} value={it.text} disabled={ro} onChange={(text) => onChange({ ...it, text })} />; break;
    case "overclaim":
      body = <>
        <TxtField label={L("Atama / qonun", "Термин / закон")} value={it.text} disabled={ro} onChange={(text) => onChange({ ...it, text })} />
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" disabled={ro} checked={it.bogus} onChange={(e) => onChange({ ...it, bogus: e.target.checked })} />{L("Soxta (mavjud emas) — “bilaman” javobi o‘zini bezash belgisi", "Фиктивный (не существует) — ответ «знаю» означает приукрашивание")}</label>
      </>;
      break;
    case "estimate":
      body = <>
        <TxtField area label={L("Boshqalar haqida savol (%)", "Вопрос о других (%)")} value={it.text} disabled={ro} onChange={(text) => onChange({ ...it, text })} />
        <div className="max-w-xs"><Label>{L("Shkala", "Шкала")}</Label><TraitSelect m={m} value={it.trait} disabled={ro} onChange={(v) => onChange({ ...it, trait: v ?? it.trait })} /></div>
      </>;
      break;
    case "attention":
      body = <>
        <TxtField area label={L("Ko‘rsatma", "Инструкция")} value={it.text} disabled={ro} onChange={(text) => onChange({ ...it, text })} />
        <div className="max-w-xs"><Label>{L("Kutilgan javob", "Ожидаемый ответ")}</Label><Select disabled={ro} className="w-full" value={it.expect} onChange={(e) => onChange({ ...it, expect: +e.target.value })}>{[1, 2, 3, 4, 5].map((v) => <option key={v} value={v}>{v}</option>)}</Select></div>
      </>;
      break;
  }
  return <div className="space-y-3">{body}{common}</div>;
}

/* ───────────── Traits & settings ───────────── */

function TraitsTab({ m, ro, onChange }: { m: Methodology; ro: boolean; onChange: (m: Methodology) => void }) {
  const L = useL();
  const set = (i: number, t: Trait) => onChange({ ...m, traits: m.traits.map((x, j) => (j === i ? t : x)) });
  const total = m.traits.reduce((a, t) => a + t.weight, 0);
  return (
    <Card className="space-y-3 p-4">
      <p className="text-sm text-muted-foreground">{L("Har bir shkala — korrupsion xavfning bir yo‘nalishi. Vazn umumiy xavfdagi ulushini belgilaydi.", "Каждая шкала — одно направление коррупционного риска. Вес задаёт её долю в общем риске.")} {L("Vaznlar yig‘indisi", "Сумма весов")}: <b>{total}</b></p>
      {m.traits.map((t, i) => (
        <div key={i} className="grid gap-2 rounded-xl border border-border p-3 md:grid-cols-[1fr_90px_1fr_auto]">
          <TxtField label={`ID: ${t.id}`} value={t.name} disabled={ro} onChange={(name) => set(i, { ...t, name })} />
          <div><Label>{L("Vazn", "Вес")}</Label><Input disabled={ro} type="number" min={0} max={100} value={t.weight} onChange={(e) => set(i, { ...t, weight: +e.target.value })} /></div>
          <div><Label>{L("Standart / manba", "Стандарт / источник")}</Label><Input disabled={ro} value={t.standard} onChange={(e) => set(i, { ...t, standard: e.target.value })} /></div>
          {!ro && <button className="self-center text-red-600" onClick={() => onChange({ ...m, traits: m.traits.filter((_, j) => j !== i) })} aria-label="delete"><Trash2 className="h-4 w-4" /></button>}
        </div>
      ))}
      {!ro && <Button variant="outline" size="sm" onClick={() => { let n = 1; while (m.traits.some((x) => x.id === `t${n}`)) n++; onChange({ ...m, traits: [...m.traits, { id: `t${n}`, name: { ru: "Новая шкала", uz: "Yangi shkala" }, weight: 10, standard: "" }] }); }}><Plus className="h-3.5 w-3.5" />{L("Shkala qo‘shish", "Добавить шкалу")}</Button>}
    </Card>
  );
}

function SettingsTab({ m, ro, onChange }: { m: Methodology; ro: boolean; onChange: (m: Methodology) => void }) {
  const L = useL();
  const st = m.settings;
  const set = (p: Partial<typeof st>) => onChange({ ...m, settings: { ...st, ...p } });
  const pools = [...new Set(m.items.map((i) => i.pool).filter(Boolean) as string[])];
  return (
    <Card className="space-y-4 p-5 text-sm">
      <label className="flex items-start gap-2"><input type="checkbox" className="mt-1" disabled={ro} checked={st.shuffleItems} onChange={(e) => set({ shuffleItems: e.target.checked })} /><span><b>{L("Savollar tartibini aralashtirish", "Перемешивать порядок вопросов")}</b><br /><span className="text-muted-foreground">{L("Har bir nomzod o‘z tartibini oladi; ko‘zgu juftliklar bir-biridan uzoqlashtiriladi.", "У каждого кандидата свой порядок; зеркальные пары разносятся подальше друг от друга.")}</span></span></label>
      <label className="flex items-start gap-2"><input type="checkbox" className="mt-1" disabled={ro} checked={st.shuffleOptions} onChange={(e) => set({ shuffleOptions: e.target.checked })} /><span><b>{L("Variantlarni aralashtirish", "Перемешивать варианты ответов")}</b><br /><span className="text-muted-foreground">{L("“Doim 3-variant” kabi maslahatlar ishlamaydi.", "Подсказки вида «всегда третий вариант» не работают.")}</span></span></label>
      <label className="flex items-start gap-2"><input type="checkbox" className="mt-1" disabled={ro} checked={st.fakePenalty} onChange={(e) => set({ fakePenalty: e.target.checked })} /><span><b>{L("O‘zini bezashni xavfga qo‘shish", "Добавлять приукрашивание к риску")}</b><br /><span className="text-muted-foreground">{L("O‘zini bezash indeksi ≥25 bo‘lsa, uning 40% xavfga qo‘shiladi: “oq” javoblar 0% bermaydi.", "Если индекс приукрашивания ≥25, 40% от него добавляется к риску: «белые» ответы не дают 0%.")}</span></span></label>
      <div>
        <p className="mb-2 font-semibold">{L("Tasodifiy pullar", "Случайные пулы")}</p>
        {pools.length === 0 && <p className="text-muted-foreground">{L("Savollarga “pul” nomini bering — shunda har nomzodga ulardan bir nechtasi tasodifiy tanlanadi.", "Задайте вопросам имя пула — тогда каждому кандидату будет выпадать только часть из них.")}</p>}
        <div className="flex flex-wrap gap-3">{pools.map((p) => { const n = m.items.filter((i) => i.pool === p).length; return (
          <label key={p} className="flex items-center gap-2 rounded-lg border border-border px-3 py-2">{p}: {L("tanlash", "выдавать")}
            <Input disabled={ro} type="number" min={1} max={n} className="h-8 w-16" value={st.pools[p] ?? n} onChange={(e) => set({ pools: { ...st.pools, [p]: Math.min(n, Math.max(1, +e.target.value)) } })} /> / {n}
          </label>
        ); })}</div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div><Label>{L("O‘qish uchun minimal vaqt (asos), ms", "Мин. время на чтение (база), мс")}</Label><Input disabled={ro} type="number" value={st.minReadMsBase} onChange={(e) => set({ minReadMsBase: +e.target.value })} /></div>
        <div><Label>{L("Har bir belgi uchun, ms", "На каждый символ, мс")}</Label><Input disabled={ro} type="number" value={st.minReadMsPerChar} onChange={(e) => set({ minReadMsPerChar: +e.target.value })} /></div>
      </div>
    </Card>
  );
}

/* ───────────── Passport & crash test ───────────── */

const PERSONAS: { id: Persona; ru: string; uz: string; expect: { ru: string; uz: string } }[] = [
  { id: "honest", ru: "Честный кандидат", uz: "Halol nomzod", expect: { ru: "низкий риск, достоверно", uz: "past xavf, ishonchli" } },
  { id: "faker", ru: "«Белый» — выбирает только правильные ответы", uz: "“Oq” — faqat to‘g‘ri javoblarni tanlaydi", expect: { ru: "недостоверно, риск не 0%", uz: "ishonchsiz, xavf 0% emas" } },
  { id: "risky", ru: "Рискованный кандидат", uz: "Xavfli nomzod", expect: { ru: "высокий риск", uz: "yuqori xavf" } },
  { id: "random", ru: "Отвечает наугад", uz: "Tasodifiy javob beradi", expect: { ru: "недостоверно (невнимательность)", uz: "ishonchsiz (e'tiborsizlik)" } },
];

function CheckTab({ m }: { m: Methodology }) {
  const L = useL();
  const tx = useTx();
  const pp = useMemo(() => passport(m), [m]);
  const runs = useMemo(() => PERSONAS.map((p) => {
    const rs = [1, 2, 3, 4, 5].map((seed) => analyzeMethod(m, simulate(m, p.id, seed)));
    const avg = (f: (r: MethodResult) => number) => Math.round(rs.reduce((a, r) => a + f(r), 0) / rs.length);
    return { p, risk: avg((r) => r.risk), raw: avg((r) => r.rawRisk), validity: avg((r) => r.validity), fake: avg((r) => r.fakeIndex) };
  }), [m]);
  const pass = (id: Persona, r: (typeof runs)[number]) => id === "honest" ? r.validity >= 70 && r.risk < 30 : id === "faker" ? r.validity < 45 && r.risk >= 30 : id === "risky" ? r.risk >= 50 : r.validity < 70;
  return (
    <div className="space-y-4">
      <Card className="p-5">
        <div className="mb-3 flex items-center justify-between"><p className="font-semibold">{L("Metodika pasporti", "Паспорт методики")}</p><span className="text-2xl font-bold tabular-nums" style={{ color: pp.strength >= 85 ? LEVEL_COLOR.past : pp.strength >= 60 ? LEVEL_COLOR.orta : LEVEL_COLOR.kritik }}>{pp.strength}%</span></div>
        <p className="mb-3 text-sm text-muted-foreground">{L("Soxtalashtirishdan himoya darajasi: qancha mexanizm yoqilgan.", "Уровень защиты от фальсификации: сколько механизмов включено.")}</p>
        <ul className="grid gap-2 sm:grid-cols-2">{pp.checks.map((c, k) => (
          <li key={k} className="flex gap-2 text-sm">{c.ok ? <CheckCircle2 className="h-4 w-4 shrink-0 text-teal-600" /> : <XCircle className="h-4 w-4 shrink-0 text-red-600" />}<span><span className="font-medium">{tx(c.title)}</span><br /><span className="text-xs text-muted-foreground">{tx(c.hint)}</span></span></li>
        ))}</ul>
      </Card>
      <Card className="p-5">
        <p className="mb-1 flex items-center gap-2 font-semibold"><FlaskConical className="h-4 w-4 text-brand" />{L("Krash-test: virtual nomzodlar", "Краш-тест: виртуальные кандидаты")}</p>
        <p className="mb-3 text-sm text-muted-foreground">{L("Tizim metodikani 4 turdagi virtual nomzodda (har biri 5 marta) sinaydi. Asosiysi — “oq” nomzod ushlanishi kerak.", "Система прогоняет методику на 4 типах виртуальных кандидатов (по 5 раз). Главное — «белый» кандидат должен быть пойман.")}</p>
        <Table>
          <thead><tr><Th>{L("Nomzod turi", "Тип кандидата")}</Th><Th className="text-right">{L("Javoblar bo‘yicha", "По ответам")}</Th><Th className="text-right">{L("O‘zini bezash", "Приукраш.")}</Th><Th className="text-right">{L("Ishonchlilik", "Достоверность")}</Th><Th className="text-right">{L("Yakuniy xavf", "Итоговый риск")}</Th><Th>{L("Kutilgan", "Ожидание")}</Th></tr></thead>
          <tbody>{runs.map((r) => (
            <tr key={r.p.id}>
              <Td className="font-medium">{L(r.p.uz, r.p.ru)}</Td>
              <Td className="text-right tabular-nums">{r.raw}%</Td>
              <Td className="text-right tabular-nums">{r.fake}</Td>
              <Td className="text-right tabular-nums font-semibold" style={{ color: r.validity >= 70 ? LEVEL_COLOR.past : r.validity >= 45 ? LEVEL_COLOR.yuqori : LEVEL_COLOR.kritik }}>{r.validity}%</Td>
              <Td className="text-right tabular-nums font-semibold">{r.risk}%</Td>
              <Td className="text-sm">{pass(r.p.id, r) ? <span className="flex items-center gap-1 text-teal-700 dark:text-teal-300"><CheckCircle2 className="h-4 w-4" />{tx(r.p.expect)}</span> : <span className="flex items-center gap-1 text-red-600"><XCircle className="h-4 w-4" />{L("ushlanmadi", "не пойман")}: {tx(r.p.expect)}</span>}</Td>
            </tr>
          ))}</tbody>
        </Table>
      </Card>
    </div>
  );
}

function PreviewRun({ m }: { m: Methodology }) {
  const L = useL();
  const tx = useTx();
  const [seed] = useState(() => Math.floor(Math.random() * 1e9));
  const [res, setRes] = useState<MethodResult | null>(null);
  if (res) return (
    <div className="space-y-3 text-sm">
      <div className="grid grid-cols-3 gap-2 text-center">
        <div className="rounded-xl bg-muted p-3"><div className="text-xs text-muted-foreground">{L("Xavf", "Риск")}</div><div className="text-2xl font-bold">{res.risk}%</div></div>
        <div className="rounded-xl bg-muted p-3"><div className="text-xs text-muted-foreground">{L("Ishonchlilik", "Достоверность")}</div><div className="text-2xl font-bold">{res.validity}%</div></div>
        <div className="rounded-xl bg-muted p-3"><div className="text-xs text-muted-foreground">{L("O‘zini bezash", "Приукрашивание")}</div><div className="text-2xl font-bold">{res.fakeIndex}</div></div>
      </div>
      <ul className="list-disc pl-5">{res.signals.map((s) => <li key={s.id}><b>{tx(s.title)}</b>: {tx(s.detail)}</li>)}</ul>
      <p className="text-xs text-muted-foreground">{L("Bu ko‘rib chiqish — natija saqlanmaydi.", "Это предпросмотр — результат не сохраняется.")}</p>
    </div>
  );
  return <MethodTest methodology={m} seed={seed} onDone={(r) => setRes(analyzeMethod(m, r))} />;
}
