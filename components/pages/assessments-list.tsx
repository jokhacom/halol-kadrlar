"use client";
import { ClipboardCheck, PlayCircle } from "lucide-react";
import { PageHeader } from "@/components/app-shell";
import { LEVEL_COLOR } from "@/components/risk";
import { Badge, Button, Card, Table, Td, Th } from "@/components/ui/primitives";
import { useI18n } from "@/lib/i18n";
import { analyzeAssessment } from "@/lib/integrity";
import { Link, useNavigate } from "@/lib/nav";
import { useStore } from "@/lib/store";
import { fmtDateTime } from "@/lib/utils";

/** Reviewer view: every candidate's integrity assessment with its % and the main reason. */
export default function AssessmentsListPage() {
  const s = useStore();
  const { lang } = useI18n();
  const L = (uz: string, ru: string) => (lang === "ru" ? ru : uz);
  const navigate = useNavigate();
  const rows = s.assessments.map((a) => ({ a, r: analyzeAssessment(a.input) })).sort((x, y) => y.r.score - x.r.score);
  return (
    <div className="space-y-5">
      <PageHeader title={L("Nomzodlar bahosi", "Оценки кандидатов")} subtitle={L("Har bir nomzod uchun bitta xavf foizi va asosiy sabab. Batafsil iqtiboslar uchun qatorni bosing.", "Для каждого кандидата один процент риска и главная причина. Нажмите на строку, чтобы увидеть все цитаты.")} icon={ClipboardCheck}
        actions={<Link href="/baho"><Button><PlayCircle className="h-4 w-4" />{L("Baholashdan o‘tish", "Пройти оценку")}</Button></Link>} />
      <Card>
        <Table>
          <thead><tr><Th>{L("Nomzod", "Кандидат")}</Th><Th className="text-right">{L("Xavf", "Риск")}</Th><Th className="text-right">{L("Ishonchlilik", "Достоверность")}</Th><Th>{L("Asosiy sabab", "Главная причина")}</Th><Th>{L("Sana", "Дата")}</Th></tr></thead>
          <tbody>
            {rows.map(({ a, r }) => {
              const top = r.cross?.[0] ?? r.findings.find((f) => f.points > 0);
              return (
                <tr key={a.id} onClick={() => navigate(`/baho?id=${a.id}`)} className="cursor-pointer hover:bg-muted/40">
                  <Td className="font-medium">{a.name}{a.demo && <Badge variant="neutral" className="ml-2">{L("namuna", "пример")}</Badge>}</Td>
                  <Td className="text-right"><span className="text-xl font-bold tabular-nums" style={{ color: LEVEL_COLOR[r.level] }}>{r.score}%</span></Td>
                  <Td className="text-right">{r.method ? <span className="font-semibold tabular-nums" style={{ color: r.method.validityLevel === "ok" ? LEVEL_COLOR.past : r.method.validityLevel === "doubt" ? LEVEL_COLOR.yuqori : LEVEL_COLOR.kritik }}>{r.method.validity}%</span> : <span className="text-muted-foreground">—</span>}</Td>
                  <Td className="max-w-[420px] text-sm">{top ? <><b>+{top.points}</b> {lang === "ru" ? top.label.ru : top.label.uz}{top.quote && <span className="block truncate text-xs italic text-muted-foreground">«{top.quote}»</span>}</> : <span className="text-muted-foreground">{L("Xavf belgilari yo‘q", "Признаков риска нет")}</span>}</Td>
                  <Td className="font-mono text-xs text-muted-foreground">{fmtDateTime(a.createdAt)}</Td>
                </tr>
              );
            })}
          </tbody>
        </Table>
      </Card>
      <p className="text-xs text-muted-foreground">{L("Foiz — tekshiruvchi uchun signal, ayblov emas. Qarorni inson qabul qiladi.", "Процент — сигнал для проверяющего, а не обвинение. Решение принимает человек.")}</p>
    </div>
  );
}
