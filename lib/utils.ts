import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));
export const fmtDate = (s: string) => (s ? new Date(s).toLocaleDateString("uz-UZ", { year: "numeric", month: "2-digit", day: "2-digit" }) : "—");
export const fmtDateTime = (s: string) => (s ? `${s.slice(0, 10)} ${s.slice(11, 16)}` : "—");
type Downloads = { save: (a: { filename: string; data: string | Blob }) => Promise<unknown> };
/** Saves a generated file. Inside a claude.ai artifact it uses the `downloads` capability; elsewhere a normal browser download. */
export async function downloadFile(name: string, content: string, type = "text/plain") {
  const blob = new Blob([content], { type: `${type};charset=utf-8` });
  const w = window as unknown as { claude?: { use?: (n: string) => Promise<Downloads | null> } };
  if (w.claude?.use) {
    try {
      const d = await w.claude.use("downloads");
      if (d) { await d.save({ filename: name, data: blob }).catch(() => {}); return; }
    } catch {}
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function toCSV(rows: Record<string, unknown>[]): string {
  if (!rows.length) return "";
  const cols = Object.keys(rows[0]);
  const esc = (v: unknown) => {
    const s = v == null ? "" : String(v);
    return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return "﻿" + [cols.join(","), ...rows.map((r) => cols.map((c) => esc(r[c])).join(","))].join("\n");
}
