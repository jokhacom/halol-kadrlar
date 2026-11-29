import type { Candidate, Competition } from "./types";

export const round1 = (n: number) => Math.round(n * 10) / 10;

export function interviewMean(c: Candidate): number | null {
  if (!c.interviews.length) return null;
  return c.interviews.reduce((s, i) => s + i.score, 0) / c.interviews.length;
}

export function median(values: number[]): number {
  if (!values.length) return 0;
  const s = [...values].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

export interface ScoreBreakdown {
  test: number | null;
  practical: number | null;
  interview: number | null;
  testPart: number;
  practicalPart: number;
  interviewPart: number;
  total: number | null;
  complete: boolean;
}

export function finalScore(c: Candidate, comp: Competition): ScoreBreakdown {
  const iv = interviewMean(c);
  const w = comp.weights;
  const testPart = c.test != null ? (c.test * w.test) / 100 : 0;
  const practicalPart = c.practical != null ? (c.practical * w.practical) / 100 : 0;
  const interviewPart = iv != null ? (iv * w.interview) / 100 : 0;
  // A competition may be configured without a practical task (weight 0), e.g. live UI-created competitions.
  const needsPractical = w.practical > 0;
  const complete = c.test != null && (!needsPractical || c.practical != null) && iv != null;
  return {
    test: c.test,
    practical: c.practical,
    interview: iv != null ? round1(iv) : null,
    testPart: round1(testPart),
    practicalPart: round1(practicalPart),
    interviewPart: round1(interviewPart),
    total: complete ? round1(testPart + practicalPart + interviewPart) : null,
    complete,
  };
}

export interface RankedCandidate {
  candidate: Candidate;
  breakdown: ScoreBreakdown;
  rank: number;
  recommended: boolean;
}

export function rankCandidates(cands: Candidate[], comp: Competition): RankedCandidate[] {
  const rows = cands.map((c) => ({ candidate: c, breakdown: finalScore(c, comp) }));
  rows.sort((a, b) => (b.breakdown.total ?? -1) - (a.breakdown.total ?? -1) || a.candidate.id.localeCompare(b.candidate.id));
  return rows.map((r, i) => ({ ...r, rank: i + 1, recommended: r.breakdown.complete && i < comp.vacancies }));
}

export function criteriaWeightedScore(scores: number[], weights: number[]): number {
  const tw = weights.reduce((a, b) => a + b, 0) || 1;
  return round1(scores.reduce((s, v, i) => s + v * (weights[i] ?? 0), 0) / tw);
}
