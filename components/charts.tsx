"use client";
import type { ReactNode } from "react";
import {
  Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ReferenceLine, ResponsiveContainer, Scatter, ScatterChart,
  Tooltip, XAxis, YAxis, ZAxis,
} from "recharts";
import { useI18n } from "@/lib/i18n";
import { LEVEL_COLOR } from "./risk";

export const SERIES = ["#2a78d6", "#eb6834", "#1baf7a", "#eda100", "#e87ba4", "#008300", "#6250d6", "#e34948"];
export const LEVEL_KEYS = [
  { key: "past", label: "Past xavf" },
  { key: "orta", label: "O‘rta xavf" },
  { key: "yuqori", label: "Yuqori xavf" },
  { key: "kritik", label: "Kritik xavf" },
] as const;

export function ChartTooltip({ active, payload, label, unit }: { active?: boolean; payload?: { name: string; value: number; color?: string; payload?: Record<string, unknown> }[]; label?: string; unit?: string }) {
  const { t } = useI18n();
  if (!active || !payload?.length) return null;
  return (
    <div className="min-w-[150px] rounded-lg border border-border bg-card px-3 py-2 text-xs shadow-xl">
      {label != null && <p className="mb-1 font-semibold text-foreground">{t(String(label))}</p>}
      {payload.filter((p) => p.value != null).map((p) => (
        <div key={p.name} className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 text-muted-foreground"><span className="h-2 w-2 rounded-sm" style={{ background: p.color }} />{t(p.name)}</span>
          <span className="font-semibold tabular-nums text-foreground">{p.value}{unit}</span>
        </div>
      ))}
    </div>
  );
}

const legendFmt = (t: (s: string) => string) => (v: string) => <span className="text-xs text-muted-foreground">{t(v)}</span>;

export function LevelStackedBar({ data, xKey, horizontal, height = 260 }: { data: Record<string, unknown>[]; xKey: string; horizontal?: boolean; height?: number }) {
  const { t } = useI18n();
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} layout={horizontal ? "vertical" : "horizontal"} margin={{ top: 8, right: 8, left: horizontal ? 8 : -18, bottom: 0 }} barCategoryGap={horizontal ? 6 : "28%"}>
        <CartesianGrid vertical={!!horizontal} horizontal={!horizontal} strokeDasharray="0" />
        {horizontal
          ? [
              <XAxis key="x" type="number" allowDecimals={false} tickLine={false} axisLine={false} />,
              <YAxis key="y" type="category" dataKey={xKey} width={150} tickLine={false} axisLine={false} tick={{ fontSize: 11 }} interval={0} />,
            ]
          : [
              <XAxis key="x" dataKey={xKey} tickLine={false} axisLine={false} tickFormatter={(v) => t(String(v))} interval={0} tick={{ fontSize: 10 }} />,
              <YAxis key="y" allowDecimals={false} tickLine={false} axisLine={false} />,
            ]}
        <Tooltip content={<ChartTooltip />} cursor={{ fill: "hsl(var(--muted))", opacity: 0.6 }} />
        <Legend iconType="square" iconSize={9} formatter={legendFmt(t)} />
        {LEVEL_KEYS.map((l, i) => (
          <Bar key={l.key} dataKey={l.key} name={l.label} stackId="a" fill={LEVEL_COLOR[l.key]} stroke="hsl(var(--card))" strokeWidth={1.5}
            radius={i === LEVEL_KEYS.length - 1 ? (horizontal ? [0, 4, 4, 0] : [4, 4, 0, 0]) : 0} maxBarSize={horizontal ? 18 : 34} />
        ))}
      </BarChart>
    </ResponsiveContainer>
  );
}

export function SimpleBar({ data, xKey, yKey, name, color = SERIES[0], colorFn, height = 240, refLine, unit }: { data: Record<string, unknown>[]; xKey: string; yKey: string; name: string; color?: string; colorFn?: (d: Record<string, unknown>) => string; height?: number; refLine?: { y: number; label: string }; unit?: string }) {
  const { t } = useI18n();
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 12, right: 8, left: -18, bottom: 0 }}>
        <CartesianGrid vertical={false} />
        <XAxis dataKey={xKey} tickLine={false} axisLine={false} tickFormatter={(v) => t(String(v))} interval={0} tick={{ fontSize: 10 }} angle={data.length > 8 ? -40 : 0} textAnchor={data.length > 8 ? "end" : "middle"} height={data.length > 8 ? 64 : 30} />
        <YAxis tickLine={false} axisLine={false} allowDecimals={false} />
        <Tooltip content={<ChartTooltip unit={unit} />} cursor={{ fill: "hsl(var(--muted))", opacity: 0.6 }} />
        {refLine && <ReferenceLine y={refLine.y} stroke="#d03b3b" strokeDasharray="4 4" label={{ value: t(refLine.label), position: "insideTopRight", fontSize: 10, fill: "#d03b3b" }} />}
        <Bar dataKey={yKey} name={name} fill={color} radius={[4, 4, 0, 0]} maxBarSize={32}>
          {colorFn && data.map((d, i) => <Cell key={i} fill={colorFn(d)} />)}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

export function ScoreScatter({ normal, flagged, height = 280 }: { normal: { x: number; y: number; id: string }[]; flagged: { x: number; y: number; id: string }[]; height?: number }) {
  const { t } = useI18n();
  const Tip = ({ active, payload }: { active?: boolean; payload?: { payload: { x: number; y: number; id: string } }[] }) => {
    if (!active || !payload?.length) return null;
    const p = payload[0].payload;
    return (
      <div className="rounded-lg border border-border bg-card px-3 py-2 text-xs shadow-xl">
        <p className="font-mono font-semibold">{p.id}</p>
        <p className="text-muted-foreground">{t("Test + amaliy o‘rtachasi")}: <b className="text-foreground">{p.x}</b></p>
        <p className="text-muted-foreground">{t("Suhbat o‘rtachasi")}: <b className="text-foreground">{p.y}</b></p>
        <p className="text-muted-foreground">{t("Farq")}: <b className="text-foreground">{Math.round((p.x - p.y) * 10) / 10}</b></p>
      </div>
    );
  };
  return (
    <ResponsiveContainer width="100%" height={height}>
      <ScatterChart margin={{ top: 8, right: 12, left: -12, bottom: 8 }}>
        <CartesianGrid />
        <XAxis type="number" dataKey="x" domain={[20, 100]} name="Test" tickLine={false} axisLine={false} label={{ value: t("Test + amaliy"), position: "insideBottom", offset: -4, fontSize: 10 }} />
        <YAxis type="number" dataKey="y" domain={[0, 100]} name="Suhbat" tickLine={false} axisLine={false} label={{ value: t("Suhbat"), angle: -90, position: "insideLeft", offset: 20, fontSize: 10 }} />
        <ZAxis range={[36, 36]} />
        <ReferenceLine segment={[{ x: 20, y: 20 }, { x: 100, y: 100 }]} stroke="hsl(var(--muted-foreground))" strokeDasharray="4 4" />
        <Tooltip content={<Tip />} />
        <Legend iconSize={9} formatter={legendFmt(t)} />
        <Scatter name="Nomzodlar" data={normal} fill={SERIES[0]} fillOpacity={0.45} />
        <Scatter name="Tafovut aniqlangan" data={flagged} fill="#d03b3b" stroke="hsl(var(--card))" strokeWidth={2} />
      </ScatterChart>
    </ResponsiveContainer>
  );
}

export function Donut({ data, height = 240, center }: { data: { name: string; value: number; color: string }[]; height?: number; center?: ReactNode }) {
  const { t } = useI18n();
  return (
    <div className="relative">
      <ResponsiveContainer width="100%" height={height}>
        <PieChart>
          <Pie data={data} dataKey="value" nameKey="name" cy={110} innerRadius={58} outerRadius={84} paddingAngle={2} stroke="hsl(var(--card))" strokeWidth={2}>
            {data.map((d) => <Cell key={d.name} fill={d.color} />)}
          </Pie>
          <Tooltip content={<ChartTooltip />} />
          <Legend iconType="square" iconSize={9} layout="horizontal" align="center" verticalAlign="bottom" formatter={legendFmt(t)} wrapperStyle={{ paddingTop: 8 }} />
        </PieChart>
      </ResponsiveContainer>
      {center && <div className="pointer-events-none absolute inset-x-0 top-0 grid place-items-center" style={{ height: 220 }}>{center}</div>}
    </div>
  );
}
