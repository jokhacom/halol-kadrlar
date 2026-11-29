import { test } from "node:test";
import assert from "node:assert/strict";
import { generateDemoData } from "../lib/data.ts";
import { analyzeCompetition } from "../lib/risk.ts";
import { finalScore } from "../lib/scoring.ts";
import { scoreTest, TEST_QUESTIONS } from "../lib/test-bank.ts";
import type { Candidate, Competition } from "../lib/types.ts";

const d = generateDemoData();
const comp: Competition = {
  id: "L01", code: "HK-2026-001", title: "Test tanlov", orgId: "O1", position: "Bosh mutaxassis", vacancies: 1, stage: "Test",
  createdAt: "2026-11-29T10:00:00Z", createdBy: "Admin", applicationsOpenedAt: "2026-11-29T10:00:00Z",
  weights: { test: 50, practical: 0, interview: 50 }, interviewCriteria: [{ name: "Kasbiy bilim", weight: 100 }],
  committee: ["E01", "E02", "E03"], finalized: false, overrides: [], live: true, testTimeLimitSec: 600,
};
const cand = (over: Partial<Candidate>): Candidate => ({ id: "HK-2001", competitionId: "L01", fullName: "Ali Valiyev", birthYear: 1998, phone: "+998", test: null, practical: null, interviews: [], appeals: [], ...over });
const run = (cands: Candidate[]) => analyzeCompetition({ competition: comp, candidates: cands, audit: [], declarations: [], evaluators: d.evaluators });
const iv = (evaluatorId: string, score: number) => ({ evaluatorId, score, comment: "izoh", submittedAt: "2026-11-29T12:00:00Z" });

test("test bank scoring", () => {
  assert.equal(scoreTest(TEST_QUESTIONS.map((q) => q.answer)).score, 100);
  assert.equal(scoreTest(TEST_QUESTIONS.map(() => null)).score, 0);
});

test("final score is complete without practical when its weight is 0", () => {
  const b = finalScore(cand({ test: 80, interviews: [iv("E01", 60)] }), comp);
  assert.equal(b.complete, true);
  assert.equal(b.total, 70);
});

test("low test + very high interview raises R1", () => {
  const r = run([cand({ test: 20, interviews: [iv("E01", 90)] })]);
  assert.ok(r.indicators.some((i) => i.rule === "R1"));
  assert.ok(r.score >= 60);
});

test("evaluator outlier raises R2", () => {
  const r = run([cand({ test: 80, interviews: [iv("E01", 95), iv("E02", 50), iv("E03", 50)] })]);
  assert.ok(r.indicators.some((i) => i.rule === "R2"));
});

test("leaving the test window and too-fast high score raise R6", () => {
  const meta = { startedAt: "2026-11-29T11:00:00Z", timeLimitSec: 600, total: 10, durationSec: 40, correct: 9, tabSwitches: 4 };
  const r = run([cand({ test: 90, testMeta: meta })]);
  const codes = r.indicators.filter((i) => i.rule === "R6").map((i) => i.code).sort();
  assert.deepEqual(codes, ["R6.1", "R6.2"]);
});
