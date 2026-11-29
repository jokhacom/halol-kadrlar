"use client";
import { Eye, EyeOff, Search, ShieldCheck, Users } from "lucide-react";
import { useMemo, useState } from "react";
import { PageHeader } from "@/components/app-shell";
import { Badge, Button, Card, Dialog, Input, Select, Table, Td, Textarea, Th, useToast } from "@/components/ui/primitives";
import { useI18n } from "@/lib/i18n";
import { Link } from "@/lib/nav";
import { maskName } from "@/lib/rbac";
import { finalScore } from "@/lib/scoring";
import { useStore } from "@/lib/store";
import type { AppealStatus, Candidate } from "@/lib/types";
import { cn } from "@/lib/utils";

export default function CandidatesPage() {
  const s = useStore();
  const { t } = useI18n();
  const [search, setSearch] = useState("");
  const [comp, setComp] = useState("all");
  const [onlyFlagged, setOnlyFlagged] = useState(false);
  const [revealed, setRevealed] = useState<Set<string>>(new Set());
  const [page, setPage] = useState(0);
  const [appealFor, setAppealFor] = useState<Candidate | null>(null);
  const pii = s.allows("candidates:pii");
  const flagged = useMemo(() => new Set(Object.values(s.results).flatMap((r) => r.indicators.filter((i) => !i.informational).map((i) => i.candidateId))), [s.results]);
  const rows = useMemo(() => s.data.candidates.filter((c) =>
    (comp === "all" || c.competitionId === comp) && (!onlyFlagged || flagged.has(c.id)) &&
    (c.id.toLowerCase().includes(search.toLowerCase()) || (pii && c.fullName.toLowerCase().includes(search.toLowerCase()))),
  ), [s.data.candidates, comp, onlyFlagged, flagged, search, pii]);
  const PAGE = 25;
  const reveal = (id: string) => {
    if (!revealed.has(id)) s.viewPersonalData(id);
    setRevealed((r) => { const n = new Set(r); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  };
  return (
    <div className="space-y-5">
      <PageHeader title="Nomzodlar" subtitle="Nomzodlar yozuvlari. Shaxsiy ma'lumotlar sukut bo‘yicha yashirilgan; ochish faqat administrator uchun va har safar audit jurnaliga yoziladi." icon={Users} />
      <div className="flex items-start gap-2 rounded-xl border border-brand/20 bg-brand-50/60 p-3 text-sm dark:bg-brand/10">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
        <span>{pii ? t("Siz shaxsiy ma'lumotlarni xizmat zaruriyati bilan ochishingiz mumkin. Har bir ochish qayd etiladi.") : t("Auditorlar nomzodlarni psevdonimlashtirilgan ID bo‘yicha ko‘radi — bu xolis tekshiruvni ta'minlaydi va ortiqcha shaxsiy ma'lumotlarga kirishni cheklaydi.")}</span>
      </div>
      <Card>
        <div className="grid gap-2 border-b border-border p-3 md:grid-cols-[1fr_220px_auto]">
          <div className="relative"><Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" /><Input className="pl-9" placeholder={t(pii ? "ID yoki F.I.Sh." : "Nomzod ID")} value={search} onChange={(e) => { setSearch(e.target.value); setPage(0); }} /></div>
          <Select value={comp} onChange={(e) => { setComp(e.target.value); setPage(0); }}><option value="all">{t("Barcha tanlovlar")}</option>{s.data.competitions.map((c) => <option key={c.id} value={c.id}>{c.code}</option>)}</Select>
          <label className="flex items-center gap-2 px-2 text-sm"><input type="checkbox" checked={onlyFlagged} onChange={(e) => { setOnlyFlagged(e.target.checked); setPage(0); }} />{t("Faqat signal bo‘lganlar")}</label>
        </div>
        <Table>
          <thead><tr><Th>ID</Th><Th>{t("F.I.Sh.")}</Th><Th>{t("Tanlov")}</Th><Th className="text-right">{t("Test")}</Th><Th className="text-right">{t("Amaliy")}</Th><Th className="text-right">{t("Suhbat")}</Th><Th className="text-right">{t("Yakuniy ball")}</Th><Th>{t("Apellyatsiya")}</Th><Th /></tr></thead>
          <tbody>
            {rows.slice(page * PAGE, page * PAGE + PAGE).map((c) => {
              const comp = s.data.competitions.find((x) => x.id === c.competitionId)!;
              const b = finalScore(c, comp);
              const open = revealed.has(c.id);
              const ap = c.appeals.at(-1);
              return (
                <tr key={c.id} className={cn(flagged.has(c.id) && "bg-red-50/50 dark:bg-red-500/5")}>
                  <Td className="font-mono text-xs font-semibold">{c.id}</Td>
                  <Td>{c.anonymized ? <Badge variant="neutral">{t("Anonimlashtirilgan")}</Badge> : open ? <div><div className="font-medium">{c.fullName}</div><div className="text-[11px] text-muted-foreground">{c.birthYear} · {c.phone}</div></div> : <span className="font-mono text-sm text-muted-foreground">{maskName(c.fullName)}</span>}</Td>
                  <Td><Link href={`/tanlovlar?id=${comp.id}`} className="text-xs hover:text-brand">{comp.code}</Link></Td>
                  <Td className="text-right tabular-nums">{b.test ?? "—"}</Td>
                  <Td className="text-right tabular-nums">{b.practical ?? "—"}</Td>
                  <Td className="text-right tabular-nums">{b.interview ?? "—"}</Td>
                  <Td className="text-right font-semibold tabular-nums">{b.total ?? "—"}</Td>
                  <Td>{ap ? <button onClick={() => s.allows("appeal:review") && setAppealFor(c)}><Badge variant={ap.status === "Qanoatlantirildi" ? "teal" : ap.status === "Rad etildi" ? "neutral" : "amber"}>{t(ap.status)}</Badge></button> : <span className="text-xs text-muted-foreground">—</span>}</Td>
                  <Td>{pii && !c.anonymized && <Button variant="ghost" size="icon" onClick={() => reveal(c.id)} title={t(open ? "Yashirish" : "Ko‘rsatish (qayd etiladi)")}>{open ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</Button>}</Td>
                </tr>
              );
            })}
          </tbody>
        </Table>
        <div className="flex items-center justify-between border-t border-border p-3 text-sm">
          <span className="text-muted-foreground">{rows.length} {t("ta nomzod")}</span>
          <div className="flex gap-2"><Button size="sm" variant="outline" disabled={page === 0} onClick={() => setPage(page - 1)}>←</Button><span className="px-2 tabular-nums">{page + 1} / {Math.max(1, Math.ceil(rows.length / PAGE))}</span><Button size="sm" variant="outline" disabled={(page + 1) * PAGE >= rows.length} onClick={() => setPage(page + 1)}>→</Button></div>
        </div>
      </Card>
      {appealFor && <AppealReview cand={appealFor} onClose={() => setAppealFor(null)} />}
    </div>
  );
}

function AppealReview({ cand, onClose }: { cand: Candidate; onClose: () => void }) {
  const s = useStore();
  const { t } = useI18n();
  const toast = useToast();
  const ap = cand.appeals.at(-1)!;
  const [status, setStatus] = useState<AppealStatus>(ap.status);
  const [resp, setResp] = useState(ap.response ?? "");
  return (
    <Dialog open onClose={onClose} title={`${t("Apellyatsiya")} ${ap.id} · ${cand.id}`}>
      <div className="space-y-3 text-sm">
        <p className="rounded-lg bg-muted p-3">{ap.text}</p>
        <Select className="w-full" value={status} onChange={(e) => setStatus(e.target.value as AppealStatus)}>{(["Yuborildi", "Ko‘rib chiqilmoqda", "Qanoatlantirildi", "Rad etildi"] as AppealStatus[]).map((x) => <option key={x} value={x}>{t(x)}</option>)}</Select>
        <Textarea placeholder={t("Nomzodga javob")} value={resp} onChange={(e) => setResp(e.target.value)} />
        <div className="flex justify-end"><Button onClick={() => { const r = s.updateAppeal(cand.id, ap.id, status, resp); if (r.ok) onClose(); else toast.show(t(r.error), "err"); }}>{t("Saqlash")}</Button></div>
      </div>
      {toast.node}
    </Dialog>
  );
}
