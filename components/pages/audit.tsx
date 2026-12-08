"use client";
import { Download, History, Link2, Lock, Search, ShieldCheck, ShieldX } from "lucide-react";
import { useMemo, useState } from "react";
import { PageHeader } from "@/components/app-shell";
import { Badge, Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Input, Select, Table, Tabs, Td, Th } from "@/components/ui/primitives";
import { verifyChain } from "@/lib/data";
import { useI18n } from "@/lib/i18n";
import { ROLE_LABEL } from "@/lib/rbac";
import { useStore } from "@/lib/store";
import type { AuditAction } from "@/lib/types";
import { cn, downloadFile, fmtDateTime, toCSV } from "@/lib/utils";

export const ACTION_LABEL: Record<AuditAction, string> = {
  COMPETITION_CREATED: "Tanlov yaratildi", CRITERIA_CONFIGURED: "Mezonlar belgilandi", CRITERIA_MODIFIED: "Mezonlar o‘zgartirildi",
  CANDIDATE_ADDED: "Ariza qabul qilindi", EVALUATION_SUBMITTED: "Baho kiritildi", SCORE_MODIFIED: "Ball o‘zgartirildi",
  EVALUATIONS_FINALIZED: "Baholash yakunlandi", RANKING_OVERRIDE: "Reyting o‘zgartirildi", COI_DECLARED: "Manfaatlar to‘qnashuvi e'lon qilindi",
  CASE_CREATED: "Tekshiruv ochildi", CASE_STATUS_CHANGED: "Tekshiruv holati o‘zgardi", CASE_NOTE_ADDED: "Auditor izohi",
  EXPLANATION_REQUESTED: "Izoh so‘raldi", APPEAL_SUBMITTED: "Apellyatsiya yuborildi", APPEAL_UPDATED: "Apellyatsiya ko‘rib chiqildi",
  ROLE_CHANGED: "Foydalanuvchi huquqi o‘zgardi", TEMPLATE_UPDATED: "Sozlama o‘zgardi", RULES_UPDATED: "Xavf qoidalari o‘zgardi",
  DATA_ANONYMIZED: "Ma'lumotlar anonimlashtirildi", PERSONAL_DATA_VIEWED: "Shaxsiy ma'lumot ko‘rildi", LOGIN: "Tizimga kirish",
  USER_REGISTERED: "Ro‘yxatdan o‘tdi", APPLICATION_SUBMITTED: "Ariza topshirildi", TEST_STARTED: "Test boshlandi",
  TEST_SUBMITTED: "Test topshirildi", STAGE_CHANGED: "Tanlov bosqichi o‘zgardi", DATA_IMPORTED: "Ma'lumot import qilindi", ASSESSMENT_SUBMITTED: "Halollik bahosi topshirildi",
  METHOD_SAVED: "Metodika o‘zgartirildi", METHOD_ACTIVATED: "Faol metodika almashtirildi", METHOD_DELETED: "Metodika o‘chirildi",
  MANUAL_EDIT_BLOCKED: "Qo‘lda o‘zgartirish bloklandi", ALERT_ACKNOWLEDGED: "Kuzatuvchi signalni ko‘rdi", COMMITTEE_DRAWN: "Komissiya qur'a bilan tanlandi", INVITES_SENT: "Tizim tanlov havolasini yubordi", INTERVIEW_SCHEDULED: "Suhbat vaqti belgilandi", PROFILE_UPDATED: "Profil ma'lumotlari o‘zgartirildi",
};
const SENSITIVE: AuditAction[] = ["SCORE_MODIFIED", "CRITERIA_MODIFIED", "RANKING_OVERRIDE", "METHOD_SAVED", "METHOD_ACTIVATED", "METHOD_DELETED", "MANUAL_EDIT_BLOCKED"];

export default function AuditPage() {
  const s = useStore();
  const { t } = useI18n();
  const [tab, setTab] = useState<"all" | "changes" | "access">("all");
  const [search, setSearch] = useState("");
  const [action, setAction] = useState<"all" | AuditAction>("all");
  const [comp, setComp] = useState("all");
  const [verify, setVerify] = useState<null | { ok: boolean; brokenAt?: number; n: number }>(null);
  const [limit, setLimit] = useState(60);
  const fullAccess = s.allows("audit:view_all");

  // RBAC + data minimisation: committee members only see their own entries
  const visible = useMemo(() => {
    let list = s.data.audit;
    if (!fullAccess) list = list.filter((a) => a.actorId === s.user?.evaluatorId || a.actorId === s.user?.id);
    return list;
  }, [s.data.audit, fullAccess, s.user]);

  const rows = useMemo(() => [...visible].reverse().filter((a) =>
    (tab !== "changes" || SENSITIVE.includes(a.action)) && (action === "all" || a.action === action) && (comp === "all" || a.competitionId === comp) &&
    `${a.id} ${a.actorName} ${a.candidateId ?? ""} ${a.competitionId ?? ""} ${a.field ?? ""} ${a.reason ?? ""} ${a.caseId ?? ""}`.toLowerCase().includes(search.toLowerCase()),
  ), [visible, tab, action, comp, search]);

  return (
    <div className="space-y-5">
      <PageHeader title="Shaffoflik tarixi" subtitle="Faqat qo‘shiladigan (append-only) audit jurnali: har bir yozuv oldingi yozuv muhriga bog‘langan. Yozuvlarni tahrirlash yoki o‘chirish imkoniyati yo‘q." icon={History}
        actions={<>
          <Button variant="outline" onClick={() => setVerify({ ...verifyChain(s.data.audit), n: s.data.audit.length })}><ShieldCheck className="h-4 w-4" />{t("Yaxlitlikni tekshirish")}</Button>
          <Button variant="outline" onClick={() => downloadFile("audit-jurnali.csv", toCSV(rows.map((a) => ({ id: a.id, vaqt: a.ts, muallif: a.actorName, rol: a.role, amal: a.action, tanlov: a.competitionId ?? "", nomzod: a.candidateId ?? "", maydon: a.field ?? "", eski: a.oldValue ?? "", yangi: a.newValue ?? "", sabab: a.reason ?? "", tasdiqlagan: a.approvedBy ?? "", muhr: a.hash }))), "text/csv")}><Download className="h-4 w-4" />{t("Eksport (CSV)")}</Button>
        </>} />

      {verify && (
        <div className={cn("flex animate-fade-in items-center gap-3 rounded-xl border p-3 text-sm", verify.ok ? "border-teal-600/30 bg-teal-50 text-teal-900 dark:bg-teal-500/10 dark:text-teal-200" : "border-red-500/40 bg-red-50 text-red-900 dark:bg-red-500/10 dark:text-red-200")}>
          {verify.ok ? <ShieldCheck className="h-5 w-5" /> : <ShieldX className="h-5 w-5" />}
          {verify.ok ? `${t("Zanjir butun")}: ${verify.n} ${t("ta yozuv tekshirildi, birorta ham o‘zgartirilmagan.")}` : `${t("Zanjir buzilgan")}: #${verify.brokenAt}`}
          <span className="ml-auto text-[11px] opacity-70">{t("Prototip muhri (FNV). Ishlab chiqarishda SHA-256 va WORM saqlash tavsiya etiladi.")}</span>
        </div>
      )}
      {!fullAccess && <p className="flex items-center gap-2 rounded-xl border border-border bg-muted/50 p-3 text-sm"><Lock className="h-4 w-4" />{t("Siz faqat o‘zingiz bajargan amallarni ko‘rasiz (ma'lumotlarni minimallashtirish tamoyili).")}</p>}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs value={tab} onChange={setTab} tabs={[{ id: "all", label: t("Barcha yozuvlar") }, { id: "changes", label: t("Ball va mezon o‘zgarishlari") }, ...(s.allows("access_logs:view") ? [{ id: "access" as const, label: t("Kirish jurnali") }] : [])]} />
        <span className="text-xs text-muted-foreground">{visible.length} {t("ta yozuv")}</span>
      </div>

      {tab === "access" ? <AccessLogs /> : (
        <Card>
          <div className="grid gap-2 border-b border-border p-3 md:grid-cols-[1fr_220px_200px]">
            <div className="relative"><Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" /><Input className="pl-9" placeholder={t("Muallif, nomzod, sabab yoki ID")} value={search} onChange={(e) => setSearch(e.target.value)} /></div>
            <Select value={action} onChange={(e) => setAction(e.target.value as AuditAction | "all")}><option value="all">{t("Barcha amallar")}</option>{(Object.keys(ACTION_LABEL) as AuditAction[]).map((a) => <option key={a} value={a}>{t(ACTION_LABEL[a])}</option>)}</Select>
            <Select value={comp} onChange={(e) => setComp(e.target.value)}><option value="all">{t("Barcha tanlovlar")}</option>{s.data.competitions.map((c) => <option key={c.id} value={c.id}>{c.code}</option>)}</Select>
          </div>
          <Table>
            <thead><tr><Th>#</Th><Th>{t("Vaqt")}</Th><Th>{t("Muallif")}</Th><Th>{t("Amal")}</Th><Th>{t("Obyekt")}</Th><Th>{t("Oldingi → yangi qiymat")}</Th><Th>{t("Sabab")}</Th><Th>{t("Tasdiqlagan")}</Th><Th>{t("Muhr")}</Th></tr></thead>
            <tbody>
              {rows.slice(0, limit).map((a) => {
                const risky = a.action === "SCORE_MODIFIED" && (a.afterFinalization || !a.reason);
                return (
                  <tr key={a.id} className={cn(risky && "bg-red-50/60 dark:bg-red-500/5", !risky && SENSITIVE.includes(a.action) && "bg-amber-50/50 dark:bg-amber-500/5")}>
                    <Td className="font-mono text-[11px] text-muted-foreground">{a.seq}</Td>
                    <Td className="whitespace-nowrap font-mono text-xs">{fmtDateTime(a.ts)}</Td>
                    <Td><div className="text-sm">{a.actorName}</div><div className="text-[11px] text-muted-foreground">{a.role === "system" ? t("Tizim") : t(ROLE_LABEL[a.role])}</div></Td>
                    <Td><Badge variant={SENSITIVE.includes(a.action) ? "amber" : "neutral"}>{t(ACTION_LABEL[a.action])}</Badge>{a.afterFinalization && <Badge variant="red" className="ml-1">{t("yakunlangandan keyin")}</Badge>}</Td>
                    <Td className="font-mono text-xs">{[a.competitionId, a.candidateId, a.caseId].filter(Boolean).join(" · ")}<div className="font-sans text-[11px] text-muted-foreground">{a.field}</div></Td>
                    <Td className="text-sm">{a.oldValue != null && <><span className="text-muted-foreground line-through">{a.oldValue}</span> → </>}<span className="font-medium">{a.newValue}</span></Td>
                    <Td className="max-w-[220px] text-xs">{SENSITIVE.includes(a.action) && !a.reason ? <span className="font-medium text-red-600">{t("ko‘rsatilmagan")}</span> : a.reason}</Td>
                    <Td className="text-xs">{a.approvedBy ?? (SENSITIVE.includes(a.action) ? <span className="text-muted-foreground">—</span> : "")}</Td>
                    <Td className="font-mono text-[10px] text-muted-foreground" title={`prev: ${a.prevHash}`}><Link2 className="mr-1 inline h-3 w-3" />{a.hash.slice(0, 8)}</Td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
          {rows.length > limit && <div className="p-3 text-center"><Button variant="ghost" size="sm" onClick={() => setLimit(limit + 100)}>{t("Ko‘proq ko‘rsatish")} ({rows.length - limit})</Button></div>}
        </Card>
      )}
    </div>
  );
}

function AccessLogs() {
  const s = useStore();
  const { t } = useI18n();
  return (
    <Card>
      <CardHeader><CardTitle>{t("Kirish jurnali")}</CardTitle><CardDescription>{t("Har bir himoyalangan bo‘limga murojaat, ruxsat etilgan va rad etilgan urinishlar")}</CardDescription></CardHeader>
      <CardContent>
        <Table>
          <thead><tr><Th>{t("Vaqt")}</Th><Th>{t("Foydalanuvchi")}</Th><Th>{t("Rol")}</Th><Th>{t("Resurs")}</Th><Th>{t("Natija")}</Th></tr></thead>
          <tbody>
            {s.accessLogs.slice(0, 200).map((l) => (
              <tr key={l.id}>
                <Td className="font-mono text-xs">{fmtDateTime(l.ts)}</Td>
                <Td>{s.data.users.find((u) => u.id === l.userId)?.fullName}</Td>
                <Td className="text-xs">{t(ROLE_LABEL[l.role])}</Td>
                <Td className="font-mono text-xs">{l.resource}</Td>
                <Td>{l.allowed ? <Badge variant="teal">{t("Ruxsat")}</Badge> : <Badge variant="red">{t("Rad etildi")}</Badge>}</Td>
              </tr>
            ))}
          </tbody>
        </Table>
        {!s.accessLogs.length && <p className="p-6 text-center text-sm text-muted-foreground">{t("Hali yozuv yo‘q")}</p>}
      </CardContent>
    </Card>
  );
}
