"use client";
import { KeyRound, Save, Settings, ShieldCheck, UserRound } from "lucide-react";
import { Link } from "@/lib/nav";
import { useEffect, useState } from "react";
import { useL } from "@/components/method-test";
import { Button, Card, Input, Label, PasswordInput, useToast } from "@/components/ui/primitives";
import { ROLE_LABEL } from "@/lib/rbac";
import { useI18n } from "@/lib/i18n";
import { useStore } from "@/lib/store";

/** Own profile: every user can edit their name and contacts; self-registered accounts can change the password. */
export default function ProfilePage() {
  const s = useStore();
  const L = useL();
  const { t } = useI18n();
  const toast = useToast();
  const u = s.user;
  const [form, setForm] = useState({ fullName: "", phone: "", email: "" });
  const [pw, setPw] = useState({ old: "", next: "" });
  useEffect(() => { if (u) setForm({ fullName: u.fullName, phone: u.phone ?? "", email: u.email ?? "" }); }, [u?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!u) return null;
  const apps = s.sealed.candidates.filter((c) => c.userId === u.id).length + s.data.candidates.filter((c) => c.userId === u.id).length;

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight"><UserRound className="h-6 w-6 text-brand" />{L("Sozlamalar", "Настройки")}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{L("Login", "Логин")}: <b className="font-mono">{u.username}</b> · {s.superadmin ? L("Superadministrator", "Суперадминистратор") : t(ROLE_LABEL[u.role])}</p>
      </div>

      {s.allows("settings:manage") && (
        <Link href="/sozlamalar" className="flex items-center justify-between rounded-xl border border-border bg-card p-4 text-sm hover:bg-muted">
          <span className="flex items-center gap-2 font-medium"><Settings className="h-4 w-4 text-brand" />{L("Tizim sozlamalari: rollar, foydalanuvchilar, qoidalar", "Настройки системы: роли, пользователи, правила")}</span><span>→</span>
        </Link>
      )}
      {s.superadmin && (
        <Card className="flex gap-3 border-brand/40 p-4 text-sm">
          <ShieldCheck className="h-5 w-5 shrink-0 text-brand" />
          <p>{L("Siz superadministratorsiz: barcha bo‘limlar va amallar ochiq. Yuqoridagi ro‘yxatdan saytni istalgan rol ko‘zi bilan ko‘rishingiz mumkin. Pochta va parol serverda tekshiriladi va bu yerda o‘zgartirilmaydi.", "Вы суперадминистратор: открыты все разделы и действия. В списке вверху можно смотреть сайт глазами любой роли. Почта и пароль проверяются на сервере и здесь не меняются.")}</p>
        </Card>
      )}

      <Card className="space-y-4 p-5">
        <p className="font-semibold">{L("Shaxsiy ma'lumotlar", "Личные данные")}</p>
        <div><Label htmlFor="pf-name">{L("F.I.Sh.", "Ф.И.О.")}</Label><Input id="pf-name" value={form.fullName} maxLength={80} onChange={(e) => setForm({ ...form, fullName: e.target.value })} /></div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div><Label htmlFor="pf-phone">{L("Telefon", "Телефон")}</Label><Input id="pf-phone" value={form.phone} maxLength={20} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="+998 90 123 45 67" /></div>
          <div><Label htmlFor="pf-email">E-mail</Label><Input id="pf-email" type="email" value={form.email} maxLength={80} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="ism@example.com" /></div>
        </div>
        {apps > 0 && <p className="text-xs text-muted-foreground">{L("O‘zgarishlar arizalaringizga ham o‘tadi: suhbatga taklif yangi telefon yoki e-mailga yuboriladi. Komissiya ismingizni baribir ko‘rmaydi.", "Изменения перейдут и в ваши заявки: приглашение на собеседование придёт на новый телефон или e-mail. Комиссия ваше имя всё равно не видит.")}</p>}
        <Button onClick={() => { const r = s.updateProfile(form); toast.show(r.ok ? L("Saqlandi", "Сохранено") : r.error, r.ok ? "ok" : "err"); }}><Save className="h-4 w-4" />{L("Saqlash", "Сохранить")}</Button>
      </Card>

      <Card className="space-y-4 p-5">
        <p className="flex items-center gap-2 font-semibold"><KeyRound className="h-4 w-4 text-brand" />{L("Parolni o‘zgartirish", "Сменить пароль")}</p>
        {s.superadmin ? <p className="text-sm text-muted-foreground">{L("Superadmin paroli Vercel sozlamalarida (SUPERADMIN_PASSWORD) o‘zgartiriladi.", "Пароль суперадмина меняется в настройках Vercel (SUPERADMIN_PASSWORD).")}</p> : u.selfRegistered ? (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              <div><Label htmlFor="pf-old">{L("Joriy parol", "Текущий пароль")}</Label><PasswordInput id="pf-old" autoComplete="current-password" value={pw.old} onChange={(e) => setPw({ ...pw, old: e.target.value })} /></div>
              <div><Label htmlFor="pf-new">{L("Yangi parol (kamida 6 belgi)", "Новый пароль (от 6 символов)")}</Label><PasswordInput id="pf-new" autoComplete="new-password" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} /></div>
            </div>
            <Button variant="outline" disabled={!pw.old || !pw.next} onClick={async () => { const r = await s.changePassword(pw.old, pw.next); toast.show(r.ok ? L("Parol o‘zgartirildi", "Пароль изменён") : r.error, r.ok ? "ok" : "err"); if (r.ok) setPw({ old: "", next: "" }); }}>{L("Parolni o‘zgartirish", "Сменить пароль")}</Button>
          </>
        ) : <p className="text-sm text-muted-foreground">{L("Bu demo hisob: paroli hammaga ma'lum (Demo2026!) va o‘zgartirilmaydi.", "Это демо-аккаунт: его пароль общий (Demo2026!) и не меняется.")}</p>}
      </Card>
      {toast.node}
    </div>
  );
}
