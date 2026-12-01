import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { coiFlags, demoContest, drawCheck, hhGap, hhImport, favorFlags, isRecused, makeCode, makeSeal, maskCode, newApplicationCode, receipt, sha256, verifyChain, type Seal } from "../lib/sealed.ts";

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

test("same surname is detected and the member is recused automatically", () => {
  const c = demoContest();
  const aziz = c.candidates.find((x) => x.fullName === "Aziz Karimov")!;
  assert.ok(coiFlags(c).some((f) => f.code === aziz.code && f.evaluatorId === "E02"));
  assert.ok(isRecused(c, aziz.code, "E02"));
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
