import { test } from "node:test";
import assert from "node:assert/strict";
import { generateDemoData, verifyChain } from "../lib/data.ts";
import { analyzeCompetition, alertsFrom } from "../lib/risk.ts";

const d = generateDemoData();
const results = d.competitions.map((comp) =>
  analyzeCompetition({ competition: comp, candidates: d.candidates.filter((c) => c.competitionId === comp.id), audit: d.audit, declarations: d.declarations, evaluators: d.evaluators }),
);
const alerts = results.flatMap((r) => alertsFrom(r, ""));

test("dataset sizes", () => {
  assert.equal(d.organizations.length, 8);
  assert.equal(d.competitions.length, 25);
  assert.equal(d.candidates.length, 200);
  assert.equal(d.evaluators.length, 15);
  assert.equal(d.cases.length, 8);
});
test("exactly 20 risk alerts", () => {
  console.log(alerts.map((a) => `${a.key}=${a.score}`).join(" "));
  console.log(results.map((r) => `${r.competitionId}:${r.score}`).join(" "));
  assert.equal(alerts.length, 20);
});
test("HK-1024 scenario flagged", () => {
  const r = results.find((x) => x.competitionId === "C03")!;
  assert.ok(r.indicators.some((i) => i.rule === "R1" && i.candidateId === "HK-1024"));
  assert.ok(r.score >= 80);
});
test("cases reference real alerts", () => {
  for (const c of d.cases) assert.ok(alerts.some((a) => a.key === c.alertKey), c.alertKey);
});
test("audit chain verifies and detects tampering", () => {
  assert.ok(verifyChain(d.audit).ok);
  const t = d.audit.map((e) => ({ ...e }));
  t[10].newValue = "99";
  assert.equal(verifyChain(t).ok, false);
});
