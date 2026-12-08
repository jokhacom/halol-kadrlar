"use client";
import { Building2, Clock, KeyRound, RotateCcw, Settings, ShieldCheck, Trash2, UserCog } from "lucide-react";
import { useState } from "react";
import { PageHeader } from "@/components/app-shell";
import { Badge, Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Input, Label, Select, Table, Tabs, Td, Th, useToast } from "@/components/ui/primitives";
import { useI18n } from "@/lib/i18n";
import { Link } from "@/lib/nav";
import { ROLE_LABEL, ROLE_PERMISSIONS, type Permission } from "@/lib/rbac";
import { useStore, type Template } from "@/lib/store";
import type { Role } from "@/lib/types";
import { cn } from "@/lib/utils";

const PERM_LABEL: Partial<Record<Permission, string>> = {
  "dashboard:view": "Dashboard", "competitions:view_all": "Barcha tanlovlar", "candidates:pii": "Shaxsiy ma'lumotlar", "risk:view": "Xavf tahlili",
  "risk:configure": "Qoidalarni sozlash", "cases:manage": "Tekshiruvni boshqarish", "audit:view_all": "To‘liq audit jurnali", "access_logs:view": "Kirish jurnali",
  "settings:manage": "Tizim sozlamalari", evaluate: "Baholash", "coi:declare": "Deklaratsiya", "own_application:view": "O‘z arizasi", "appeal:submit": "Apellyatsiya berish", "appeal:review": "Apellyatsiyani ko‘rish",
};

export default function SettingsPage() {
  const { t } = useI18n();
  const [tab, setTab] = useState<"users" | "orgs" | "templates" | "security" | "retention">("users");
  return (
    <div className="space-y-5">
      <PageHeader title="Sozlamalar" subtitle="Tashkilotlar, foydalanuvchilar va rollar, baholash shablonlari, xavfsizlik siyosati va ma'lumotlarni saqlash muddatlari." icon={Settings} />
      <Tabs value={tab} onChange={setTab} tabs={[{ id: "users", label: t("Foydalanuvchilar") }, { id: "orgs", label: t("Tashkilotlar") }, { id: "templates", label: t("Baholash shablonlari") }, { id: "security", label: t("Xavfsizlik") }, { id: "retention", label: t("Saqlash muddati") }]} />
      {tab === "users" && <UsersTab />}
      {tab === "orgs" && <OrgsTab />}
      {tab === "templates" && <TemplatesTab />}
      {tab === "security" && <SecurityTab />}
      {tab === "retention" && <RetentionTab />}
    </div>
  );
}

function UsersTab() {
  const s = useStore();
  const { t } = useI18n();
  const toast = useToast();
  const r = (x: { ok: boolean; error?: string }) => !x.ok && toast.show(t(x.error!), "err");
  const roles: Role[] = ["candidate", "committee", "auditor", "admin"];
  const perms = [...new Set(roles.flatMap((x) => ROLE_PERMISSIONS[x]))].filter((p) => PERM_LABEL[p]);
  return (
    <div className="space-y-6">
      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><UserCog className="h-4 w-4" />{t("Foydalanuvchilar va rollar")}</CardTitle><CardDescription>{t("Rol o‘zgarishi darhol kuchga kiradi va audit jurnaliga yoziladi.")}</CardDescription></CardHeader>
        <CardContent>
          <Table>
            <thead><tr><Th>{t("Foydalanuvchi")}</Th><Th>{t("Login")}</Th><Th>{t("Rol")}</Th><Th>{t("Holat")}</Th><Th /></tr></thead>
            <tbody>{s.data.users.map((u) => (
              <tr key={u.id}>
                <Td className="font-medium">{u.fullName}{u.id === s.user?.id && <Badge className="ml-2">{t("Siz")}</Badge>}</Td>
                <Td className="font-mono text-xs">{u.username}</Td>
                <Td><Select value={u.role} disabled={u.id === s.user?.id} onChange={(e) => r(s.setUserRole(u.id, e.target.value as Role))}>{roles.map((x) => <option key={x} value={x}>{t(ROLE_LABEL[x])}</option>)}</Select></Td>
                <Td>{u.active ? <Badge variant="teal">{t("Faol")}</Badge> : <Badge variant="red">{t("Bloklangan")}</Badge>}</Td>
                <Td><Button size="sm" variant="outline" disabled={u.id === s.user?.id} onClick={() => r(s.toggleUser(u.id))}>{t(u.active ? "Bloklash" : "Faollashtirish")}</Button></Td>
              </tr>
            ))}</tbody>
          </Table>
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>{t("Ruxsatlar matritsasi")}</CardTitle><CardDescription>{t("Server tomonida ham xuddi shu matritsa bo‘yicha tekshiriladi (lib/rbac.ts).")}</CardDescription></CardHeader>
        <CardContent>
          <Table>
            <thead><tr><Th>{t("Ruxsat")}</Th>{roles.map((x) => <Th key={x} className="text-center">{t(ROLE_LABEL[x])}</Th>)}</tr></thead>
            <tbody>{perms.map((p) => <tr key={p}><Td className="text-sm">{t(PERM_LABEL[p]!)}</Td>{roles.map((x) => <Td key={x} className="text-center">{ROLE_PERMISSIONS[x].includes(p) ? <span className="text-teal-600">●</span> : <span className="text-muted-foreground/40">○</span>}</Td>)}</tr>)}</tbody>
          </Table>
        </CardContent>
      </Card>
      {toast.node}
    </div>
  );
}

function OrgsTab() {
  const s = useStore();
  const { t } = useI18n();
  return (
    <Card>
      <CardHeader><CardTitle className="flex items-center gap-2"><Building2 className="h-4 w-4" />{t("Tashkilotlar (fiktiv)")}</CardTitle><CardDescription>{t("Barcha tashkilotlar shartli va haqiqiy tashkilotlarga ishora qilmaydi.")}</CardDescription></CardHeader>
      <CardContent>
        <Table>
          <thead><tr><Th>ID</Th><Th>{t("Nomi")}</Th><Th>{t("Soha")}</Th><Th>{t("Hudud")}</Th><Th className="text-right">{t("Tanlovlar")}</Th><Th className="text-right">{t("Komissiya a'zolari")}</Th></tr></thead>
          <tbody>{s.data.organizations.map((o) => <tr key={o.id}><Td className="font-mono text-xs">{o.id}</Td><Td className="font-medium">{o.name}</Td><Td>{t(o.type)}</Td><Td>{t(o.region)}</Td><Td className="text-right tabular-nums">{s.data.competitions.filter((c) => c.orgId === o.id).length}</Td><Td className="text-right tabular-nums">{s.data.evaluators.filter((e) => e.orgId === o.id).length}</Td></tr>)}</tbody>
        </Table>
      </CardContent>
    </Card>
  );
}

function TemplatesTab() {
  const s = useStore();
  const { t } = useI18n();
  const toast = useToast();
  const [drafts, setDrafts] = useState<Template[]>(s.templates);
  return (
    <div className="space-y-4">
      <p className="rounded-xl border border-border bg-muted/50 p-3 text-sm">{t("Shablonlar faqat yangi tanlovlarga qo‘llanadi. Arizalar qabuli boshlangan tanlov mezonlarini o‘zgartirish asos talab qiladi va xavf tahliliga (R3.4) tushadi.")}</p>
      <div className="grid gap-4 lg:grid-cols-2">
        {drafts.map((d, i) => {
          const sum = d.weights.test + d.weights.practical + d.weights.interview;
          const set = (k: keyof Template["weights"], v: number) => setDrafts(drafts.map((x, j) => (j === i ? { ...x, weights: { ...x.weights, [k]: v } } : x)));
          return (
            <Card key={d.id}>
              <CardHeader><CardTitle>{t(d.name)}</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                <div className="grid grid-cols-3 gap-2">
                  {(["test", "practical", "interview"] as const).map((k) => <div key={k}><Label>{t({ test: "Test", practical: "Amaliy", interview: "Suhbat" }[k])} %</Label><Input type="number" min={0} max={100} value={d.weights[k]} onChange={(e) => set(k, Number(e.target.value))} /></div>)}
                </div>
                <p className={cn("text-xs", sum === 100 ? "text-teal-600" : "text-red-600")}>{t("Jami")}: {sum}%</p>
                <p className="text-xs text-muted-foreground">{t("Suhbat mezonlari")}: {d.interviewCriteria.map((c) => `${t(c.name)} ${c.weight}%`).join(", ")}</p>
                <Button size="sm" onClick={() => { const r = s.updateTemplate(d); toast.show(t(r.ok ? r.message ?? "Saqlandi" : r.error), r.ok ? "ok" : "err"); }}>{t("Saqlash")}</Button>
              </CardContent>
            </Card>
          );
        })}
      </div>
      <Link href="/xavf-tahlili" className="text-sm font-medium text-brand hover:underline">{t("Xavf qoidalarini sozlash")} →</Link>
      {toast.node}
    </div>
  );
}

function SecurityTab() {
  const { t } = useI18n();
  const items = [
    ["Autentifikatsiya", "Server rejimida parollar scrypt (tuz + kalit cho‘zish) bilan muhrlanadi, sessiya HMAC-imzolangan httpOnly, SameSite=Strict cookie orqali yuritiladi. Kirish urinishlari cheklanadi."],
    ["Rolga asoslangan kirish (RBAC)", "Har bir API so‘rovi server tomonida rol va ruxsat bo‘yicha tekshiriladi. Interfeysdagi cheklovlar faqat qulaylik uchun — xavfsizlik serverda ta'minlanadi."],
    ["Kiritishni tekshirish", "Barcha API ma'lumotlari Zod sxemalari bilan tekshiriladi: ball oralig‘i, matn uzunligi, ruxsat etilgan qiymatlar."],
    ["Ma'lumotlarni minimallashtirish", "Auditor nomzodlarni psevdonim ID bo‘yicha ko‘radi; nomzod faqat o‘z ma'lumotlarini ko‘radi; shaxsiy ma'lumotni ochish qayd etiladi."],
    ["Audit va kirish jurnallari", "O‘zgarishlar faqat qo‘shiladigan, muhrlar zanjiri bilan himoyalangan jurnalga yoziladi. Rad etilgan kirish urinishlari ham qayd etiladi."],
    ["Xavfsizlik sarlavhalari", "X-Frame-Options, X-Content-Type-Options, Referrer-Policy va Permissions-Policy sarlavhalari o‘rnatilgan."],
    ["Muvofiqlik", "Arxitektura O‘zbekistonning shaxsga doir ma'lumotlar va davlat sektori talablariga kelajakda muvofiqlik tekshiruvi uchun mo‘ljallangan. Prototip rasmiy sertifikatlanmagan va davlat tizimlariga ulanmagan."],
  ];
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {items.map(([title, text]) => (
        <Card key={title} className="p-5"><div className="flex items-center gap-2 font-semibold"><ShieldCheck className="h-4 w-4 text-teal-600" />{t(title)}</div><p className="mt-1.5 text-sm text-muted-foreground">{t(text)}</p></Card>
      ))}
      <Card className="p-5 md:col-span-2"><div className="flex items-center gap-2 font-semibold"><KeyRound className="h-4 w-4 text-brand" />{t("Parol siyosati")}</div><p className="mt-1.5 text-sm text-muted-foreground">{t("Kamida 12 belgi, katta-kichik harf, raqam va belgi; 90 kunda yangilash; 5 ta muvaffaqiyatsiz urinishdan keyin 15 daqiqa bloklash; administratorlar uchun ikki bosqichli autentifikatsiya (rejalashtirilgan).")}</p></Card>
    </div>
  );
}

function RetentionTab() {
  const s = useStore();
  const { t } = useI18n();
  const toast = useToast();
  const [r, setR] = useState(s.retention);
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><Clock className="h-4 w-4" />{t("Saqlash muddatlari")}</CardTitle><CardDescription>{t("Prototip qiymatlari — huquqiy ekspertiza bilan aniqlashtiriladi")}</CardDescription></CardHeader>
        <CardContent className="space-y-3">
          <div><Label>{t("Nomzod shaxsiy ma'lumotlari (tanlov yakunidan keyin, kun)")}</Label><Input type="number" min={30} max={3650} value={r.personalDataDays} onChange={(e) => setR({ ...r, personalDataDays: Number(e.target.value) })} /></div>
          <div><Label>{t("Audit jurnali (yil)")}</Label><Input type="number" min={1} max={25} value={r.auditYears} onChange={(e) => setR({ ...r, auditYears: Number(e.target.value) })} /></div>
          <div><Label>{t("Kirish jurnali (kun)")}</Label><Input type="number" min={30} max={3650} value={r.accessLogDays} onChange={(e) => setR({ ...r, accessLogDays: Number(e.target.value) })} /></div>
          <Button onClick={() => { const x = s.updateRetention(r); toast.show(t(x.ok ? "Saqlandi" : x.error)); }}>{t("Saqlash")}</Button>
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><Trash2 className="h-4 w-4" />{t("O‘chirish va anonimlashtirish")}</CardTitle><CardDescription>{t("Muddati o‘tgan shaxsiy ma'lumotlar anonimlashtiriladi. Ochiq tekshiruv yoki apellyatsiya bo‘lgan yozuvlar saqlanadi.")}</CardDescription></CardHeader>
        <CardContent className="space-y-3">
          <Button variant="outline" onClick={() => { const x = s.anonymizeExpired(); toast.show(t(x.ok ? x.message ?? "" : x.error), x.ok ? "ok" : "err"); }}>{t("Muddati o‘tganlarni anonimlashtirish")}</Button>
          <div className="border-t border-border pt-3">
            <p className="mb-2 text-sm text-muted-foreground">{t("Demo ma'lumotlarni boshlang‘ich holatga qaytarish (barcha o‘zgarishlar va simulyatsiyalar o‘chadi).")}</p>
            <Button variant="danger" onClick={() => { s.reset(); toast.show(t("Demo ma'lumotlar tiklandi")); }}><RotateCcw className="h-4 w-4" />{t("Demo ma'lumotlarni tiklash")}</Button>
          </div>
        </CardContent>
      </Card>
      {toast.node}
    </div>
  );
}
