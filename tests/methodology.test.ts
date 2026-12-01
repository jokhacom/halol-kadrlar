import { test } from "node:test";
import assert from "node:assert/strict";
import { analyzeMethod, DEFAULT_METHODOLOGY as M, drawSequence, passport, simulate } from "../lib/methodology.ts";

test("faker who picks only the 'right' answers is flagged, not scored as clean", () => {
  const r = analyzeMethod(M, simulate(M, "faker"));
  console.log("faker", r.rawRisk, r.fakeIndex, r.validity, r.risk);
  assert.equal(r.validityLevel, "invalid");
  assert.ok(r.risk >= 35, `risk ${r.risk}`);
});

test("honest respondent: low risk, trustworthy", () => {
  const r = analyzeMethod(M, simulate(M, "honest"));
  console.log("honest", r.rawRisk, r.fakeIndex, r.validity, r.risk);
  assert.equal(r.validityLevel, "ok");
  assert.ok(r.risk < 30, `risk ${r.risk}`);
});

test("risky respondent scores high", () => {
  const r = analyzeMethod(M, simulate(M, "risky"));
  console.log("risky", r.rawRisk, r.validity, r.risk);
  assert.ok(r.risk >= 50, `risk ${r.risk}`);
});

test("random clicker is caught as careless", () => {
  const r = analyzeMethod(M, simulate(M, "random"));
  console.log("random", r.carelessIndex, r.validity);
  assert.notEqual(r.validityLevel, "ok");
});

test("sequences differ per candidate and respect pools", () => {
  const a = drawSequence(M, 1), b = drawSequence(M, 2);
  assert.notDeepEqual(a, b);
  assert.equal(a.filter((id) => id.startsWith("D")).length, 4);
});

test("default methodology passes its own passport", () => {
  assert.equal(passport(M).strength, 100);
});
