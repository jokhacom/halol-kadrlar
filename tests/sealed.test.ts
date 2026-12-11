import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { appendSeal, coiFlags, progress, demoContest, drawCheck, hhGap, hhImport, favorFlags, isRecused, makeCode, makeSeal, maskCode, newApplicationCode, receipt, sha256, verifyChain, type Seal } from "../lib/sealed.ts";

test("sha256 matches node crypto", () => {
  for (const s of ["", "abc", "Балл, который нельзя тихо поменять", "x".repeat(1000)]) assert.equal(sha256(s), createHash("sha256").update(s).digest("hex"));
});

function sealAll() {
  const c = demoContest();
  let prev = "GENESIS";
  const add = (code: string, ev: string, answers: number[], change?: Seal["change"]) => {
    const s = makeSeal({ id: `S-${c.seals.length + 1}`, code, evaluatorId: ev, answers, ts: "2026-11-30T10:00:00Z", version: change ? 2 : 1, prevHash: prev, change });
    c.seals.push(s); prev = s.hash; return s;
  };
  return { c, add };
}

test("editing a sealed score quietly breaks the chain", () => {
  const { c, add } = sealAll();
  const code = c.candidates[1].code;
  add(code, "E01", [3, 3, 3, 3, 3]); add(code, "E02", [3, 3, 4, 3, 3]); add(code, "E03", [4, 3, 3, 3, 3]);
  assert.ok(verifyChain(c.seals).ok);
  c.seals[0] = { ...c.seals[0], answers: [5, 5, 5, 5, 5] }; // admin edits the database directly
  assert.equal(verifyChain(c.seals).ok, false);
});

test("an open change is visible on the receipt and raises the favouritism flag", () => {
  const { c, add } = sealAll();
  const code = c.candidates[1].code;
  const first = add(code, "E01", [3, 3, 3, 3, 3]); add(code, "E02", [3, 3, 3, 3, 3]); add(code, "E03", [3, 3, 3, 3, 3]);
  add(code, "E01", [5, 5, 5, 5, 5], { reason: "пересмотрел", prevSealId: first.id, from: 60, to: 100 });
  assert.ok(verifyChain(c.seals).ok);
  assert.equal(receipt(c, code).changes.length, 1);
  assert.ok(favorFlags(c).some((f) => f.code === code && f.evaluatorId === "E01" && f.changedUp));
});

test("same surname is only a signal for the observer, never an automatic recusal (no inferring kinship)", () => {
  const c = demoContest();
  const aziz = c.candidates.find((x) => x.fullName === "Aziz Karimov")!;
  assert.ok(coiFlags(c).some((f) => f.code === aziz.code && f.evaluatorId === "E02"));
  assert.equal(isRecused(c, aziz.code, "E02"), false);
});

test("a declared conflict or a shared employer takes the member off that code", () => {
  const c = demoContest();
  const code = c.candidates[0].code;
  assert.ok(isRecused({ ...c, recusals: [{ code, evaluatorId: "E01", reason: "сосед", ts: "t" }] }, code, "E01"));
  const bobur = c.candidates.find((x) => x.employer === "TDTrU")!;
  assert.ok(isRecused({ ...c, committee: [...c.committee, "E05"] }, bobur.code, "E05"));
});

test("two members sealing at the same moment still give one unbroken chain", () => {
  const base = demoContest();
  const [a, b] = base.candidates;
  // both browsers start from the same state; the second one is re-applied on top of the first (409 → rebase)
  const first = appendSeal(base, { code: a.code, evaluatorId: "E01", answers: [3, 3, 3, 3, 3], ts: "t1", note: "ok answers" }).contest;
  const both = appendSeal(first, { code: b.code, evaluatorId: "E02", answers: [4, 4, 4, 4, 4], ts: "t2", note: "good answers" }).contest;
  assert.ok(verifyChain(both.seals).ok);
  assert.deepEqual(both.seals.map((x) => x.id), ["S-1", "S-2"]);
  const changed = appendSeal(both, { code: a.code, evaluatorId: "E01", answers: [5, 5, 5, 5, 5], ts: "t3", change: { reason: "пересмотрел ответ", prevSealId: "?", from: 0, to: 100 } }).contest;
  const last = changed.seals[2];
  assert.equal(last.version, 2); assert.equal(last.change?.prevSealId, "S-1"); assert.equal(last.change?.from, 60);
  assert.ok(verifyChain(changed.seals).ok);
  // the written explanation is sealed: editing it breaks the chain
  assert.equal(verifyChain([{ ...both.seals[0], note: "edited" }, both.seals[1]]).ok, false);
  const p = progress(both);
  assert.equal(p.sealsDone, 2);
  assert.ok(p.sealsNeeded > 2);
});

test("every application gets a fresh code; the candidate sees only the tail", () => {
  const taken = ["HK-AAAAAA"];
  const a = newApplicationCode("HT-1", taken), b = newApplicationCode("HT-2", taken);
  assert.match(a, /^HK-[0-9A-F]{6}$/);
  assert.notEqual(a, b);
  let n = 0;
  const forced = newApplicationCode("HT-1", [makeCode("HT-1:x")], () => (n++ === 0 ? "x" : "y"));
  assert.equal(forced, makeCode("HT-1:y"));
  assert.equal(maskCode("HK-7F3A75"), "HK-••••75");
  assert.equal(maskCode("HK-7F3A75", 3), "HK-•••A75");
});

test("lottery key is committed by hash before the draw and checkable after it", () => {
  const c = demoContest();
  assert.equal(drawCheck(c).ok, true);
  assert.equal(drawCheck({ ...c, drawSeed: "TDTrU-2026-11-30" }).ok, false);
  assert.equal(drawCheck({ ...c, committee: [] }).drawn, false);
});

test("observer flag when hh has more applicants than the contest", () => {
  const c = demoContest();
  const g = hhGap(c);
  assert.equal(g.imported, 9); assert.equal(g.invited, 9); assert.equal(g.participants, 4); assert.equal(g.flag, true);
  assert.equal(hhGap({ ...c, hh: hhImport(c.id, 0, 4, "t") }).flag, false);
});
