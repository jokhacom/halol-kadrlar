"use client";
import { BellRing, CheckCircle2, Eye, Lock, ShieldBan } from "lucide-react";
import { PageHeader } from "@/components/app-shell";
import { useL } from "@/components/method-test";
import { ObserverPanel } from "@/components/pages/sealed";
import { Badge, Button, Card, EmptyState, Table, Td, Th, useToast } from "@/components/ui/primitives";
import { useStore } from "@/lib/store";
import { fmtDateTime } from "@/lib/utils";

const ACTION: Record<string, [string, string]> = {
  SCORE_MODIFIED: ["Ball qo‘lda o‘zgartirildi", "Балл изменён вручную"],
  RANKING_OVERRIDE: ["Reyting qo‘lda o‘zgartirildi", "Рейтинг изменён вручную"],
  CRITERIA_MODIFIED: ["Tanlov mezonlari o‘zgartirildi", "Изменены критерии конкурса"],
  RULES_UPDATED: ["Xavf qoidalari o‘zgartirildi", "Изменены правила риска"],
  TEMPLATE_UPDATED: ["Baholash shabloni o‘zgartirildi", "Изменён шаблон оценки"],
  ROLE_CHANGED: ["Foydalanuvchi huquqlari o‘zgartirildi", "Изменены права пользователя"],
  METHOD_SAVED: ["Test metodikasi tahrirlandi", "Отредактирована методика теста"],
  METHOD_ACTIVATED: ["Faol test almashtirildi", "Заменён активный тест"],
  METHOD_DELETED: ["Metodika o‘chirildi", "Удалена методика"],
  MANUAL_EDIT_BLOCKED: ["Avtomatik natijani o‘zgartirishga urinish (bloklandi)", "Попытка изменить автоматический результат (заблокирована)"],
  DATA_ANONYMIZED: ["Ma'lumotlar anonimlashtirildi", "Данные обезличены"],
  APPEAL_SUBMITTED: ["Nomzod apellyatsiya berdi", "Кандидат подал апелляцию"],
};

/** Independent observer (compliance / anti-corruption unit): every human intervention arrives here automatically. */
export default function ObserverPage() {
  const s = useStore();
  const L = useL();
  const toast = useToast();
  const canAck = s.allows("observer:ack");
  const alerts = s.observerAlerts ?? [];
  const fresh = alerts.filter((a) => !a.ackAt).length;
  return (
    <div className="space-y-5">
      <PageHeader title={L("Mustaqil kuzatuvchi", "Независимый наблюдатель")} icon={BellRing}
        subtitle={L("Avtomatik jarayonga har qanday inson aralashuvi shu yerga o‘zi tushadi. Signalni o‘chirib yoki yashirib bo‘lmaydi; administrator uni faqat ko‘ra oladi, tasdiqlashni esa faqat kuzatuvchi (auditor) qiladi.", "Любое вмешательство человека в автоматический процесс попадает сюда само. Сигнал нельзя удалить или скрыть: администратор может только смотреть, подтверждает получение только наблюдатель (аудитор/комплаенс).")} />
      <ObserverPanel c={s.sealed} />
      <div className="grid gap-3 sm:grid-cols-3">
        <Card className="p-4"><p className="text-xs text-muted-foreground">{L("Yangi signallar", "Новые сигналы")}</p><p className="text-3xl font-bold tabular-nums text-red-600">{fresh}</p></Card>
        <Card className="p-4"><p className="text-xs text-muted-foreground">{L("Jami aralashuvlar", "Всего вмешательств")}</p><p className="text-3xl font-bold tabular-nums">{alerts.length}</p></Card>
        <Card className="p-4"><p className="text-xs text-muted-foreground">{L("Bloklangan urinishlar", "Заблокировано попыток")}</p><p className="text-3xl font-bold tabular-nums">{alerts.filter((a) => a.blocked).length}</p></Card>
      </div>
      <Card className="flex gap-3 p-4 text-sm text-muted-foreground"><Lock className="h-5 w-5 shrink-0 text-brand" /><p>{L("Har bir signal muhrlar zanjiri bilan himoyalangan audit jurnalidagi yozuvga bog‘langan (№). Yozuvni o‘zgartirsa yoki o‘chirsa, zanjir buziladi va “Shaffoflik tarixi”da ko‘rinadi. Haqiqiy tizimda signal komplayens xizmatining e-pochtasi / Telegram'iga ham yuboriladi.", "Каждый сигнал привязан к записи журнала, защищённого цепочкой печатей (№). Если запись изменить или удалить, цепочка ломается, и это видно в «Истории прозрачности». В рабочей системе сигнал дополнительно уходит на e-mail / Telegram службы комплаенса.")}</p></Card>
      {alerts.length === 0 ? <EmptyState icon={<Eye className="h-6 w-6" />} title={L("Hozircha aralashuvlar yo‘q", "Вмешательств пока нет")} text={L("Masalan, konstruktorda metodikani o‘zgartirib ko‘ring — signal shu yerda paydo bo‘ladi.", "Например, измените методику в конструкторе — сигнал появится здесь.")} /> : (
        <Card>
          <Table>
            <thead><tr><Th>№</Th><Th>{L("Vaqt", "Время")}</Th><Th>{L("Kim", "Кто")}</Th><Th>{L("Nima", "Что")}</Th><Th>{L("Sabab", "Причина")}</Th><Th>{L("Holat", "Статус")}</Th></tr></thead>
            <tbody>{alerts.map((a) => (
              <tr key={a.id} className={a.ackAt ? "" : "bg-red-50/60 dark:bg-red-500/5"}>
                <Td className="font-mono text-xs">#{a.auditSeq}</Td>
                <Td className="whitespace-nowrap font-mono text-xs text-muted-foreground">{fmtDateTime(a.ts)}</Td>
                <Td className="text-sm">{a.actorName}<span className="block text-xs text-muted-foreground">{a.role}</span></Td>
                <Td className="max-w-[360px] text-sm"><span className="flex items-center gap-1.5 font-medium">{a.blocked && <ShieldBan className="h-4 w-4 text-red-600" />}{ACTION[a.action] ? L(...ACTION[a.action]) : a.action}</span>{a.summary && <span className="block truncate text-xs text-muted-foreground">{a.summary}</span>}</Td>
                <Td className="max-w-[240px] text-sm">{a.reason || <span className="text-red-600">{L("ko‘rsatilmagan", "не указана")}</span>}</Td>
                <Td>{a.ackAt ? <Badge variant="neutral"><CheckCircle2 className="mr-1 h-3 w-3" />{a.ackBy}</Badge> : canAck ? <Button size="sm" variant="outline" onClick={() => { const r = s.ackAlert(a.id); if (!r.ok) toast.show(r.error, "err"); }}>{L("Ko‘rdim", "Принято")}</Button> : <Badge variant="neutral">{L("Yangi", "Новый")}</Badge>}</Td>
              </tr>
            ))}</tbody>
          </Table>
        </Card>
      )}
      {toast.node}
    </div>
  );
}
