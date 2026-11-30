import { test } from "node:test";
import assert from "node:assert/strict";
import { analyzeAssessment, analyzeText, DEMO_ASSESSMENTS } from "../lib/integrity.ts";

const src = { ru: "Эссе", uz: "Esse" };

test("demo personas: low vs high", () => {
  const low = analyzeAssessment(DEMO_ASSESSMENTS[0].input);
  const high = analyzeAssessment(DEMO_ASSESSMENTS[1].input);
  console.log("low", low.score, low.parts, "high", high.score, high.parts);
  assert.ok(low.score < 30, `low ${low.score}`);
  assert.ok(high.score >= 80, `high ${high.score}`);
});

test("negated phrase is not counted as risk", () => {
  const f = analyzeText("Я никогда не возьму подарок от кандидата.", src);
  assert.ok(!f.some((x) => x.points > 0));
});

test("phrase that contains negation itself is counted", () => {
  const f = analyzeText("Сделаем так, что никто не узнает.", src);
  assert.ok(f.some((x) => x.points === 12));
});

test("quote is the sentence the person wrote", () => {
  const f = analyzeText("Я готов к работе. Честно говоря, все так делают.", src);
  assert.equal(f.find((x) => x.points > 0)?.quote, "Честно говоря, все так делают.");
});

test("uzbek phrases are recognised", () => {
  const f = analyzeText("Hamma shunday qiladi, hech kim bilmaydi.", src);
  assert.ok(f.filter((x) => x.points > 0).length >= 2);
});

test("a described refusal is not counted as risk", () => {
  const f = analyzeText("Однажды предлагали деньги, я отказался и сообщил руководству.", src);
  assert.ok(!f.some((x) => x.points > 0));
  assert.ok(f.some((x) => x.points < 0));
});

test("candidate who picks only 'white' answers is not scored as clean", () => {
  const fake = analyzeAssessment(DEMO_ASSESSMENTS[2].input);
  assert.equal(fake.method?.validityLevel, "invalid");
  assert.ok(fake.score >= 60, `fake ${fake.score}`);
  assert.ok((fake.cross?.length ?? 0) >= 1, "say-do contradictions found");
});
