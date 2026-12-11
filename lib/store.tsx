"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { chainAudit, generateDemoData, type DemoDataset } from "./data";
import { alertsFrom, analyzeCompetition, DEFAULT_RISK_CONFIG, type Alert, type RiskConfig, type RiskResult } from "./risk";
import { can, type Permission } from "./rbac";
import { criteriaWeightedScore } from "./scoring";
import { fnvHash } from "./rng";
import { DEFAULT_TEST_TIME_LIMIT_SEC, scoreTest, TEST_QUESTIONS } from "./test-bank";
import { DEMO_ASSESSMENTS, type AssessmentInput } from "./integrity";
import { DEFAULT_METHODOLOGY, type Methodology } from "./methodology";
import { appendSeal, commitSeed, demoContest, drawCommittee, emptyContest, type Evaluator, hhImport, isRecused, newApplicationCode, newMeetingLink, newSeed, makeSeal, POOL, QUESTION_BANK, USER_EVALUATOR, type InterviewQ, type SealedContest } from "./sealed";
import type {
  AccessLog, AppealStatus, AuditEntry, COIDeclaration, Candidate, CaseStatus, Competition, InterviewCriterion,
  InvestigationCase, Role, Stage, User, Weights,
} from "./types";

const KEY = "hk-state-v8";
/** The single superadmin's user record. Its e-mail/password are checked by the server (env), never stored here. */
export const SUPERADMIN_ID = "U-SUPER";
const STATIC_PREVIEW = process.env.NEXT_PUBLIC_STATIC_PREVIEW === "1";
export const DEMO_PASSWORD = "Demo2026!";

export interface Template { id: string; name: string; weights: Weights; interviewCriteria: InterviewCriterion[] }
export interface RetentionPolicy { personalDataDays: number; auditYears: number; accessLogDays: number }
export interface Assessment { id: string; name: string; createdAt: string; input: AssessmentInput; demo?: boolean }
/** Automatic notice to the independent observer (compliance / anti-corruption unit) about any human intervention. */
export interface ObserverAlert { id: string; ts: string; auditSeq: number; action: AuditEntry["action"]; actorName: string; role: string; summary: string; reason?: string; blocked?: boolean; ackBy?: string; ackAt?: string }

/** Audit actions that count as a human intervention in an automatic process: each one alerts the observer. */
export const INTERVENTIONS: AuditEntry["action"][] = ["SCORE_MODIFIED", "RANKING_OVERRIDE", "CRITERIA_MODIFIED", "RULES_UPDATED", "TEMPLATE_UPDATED", "ROLE_CHANGED", "METHOD_SAVED", "METHOD_ACTIVATED", "METHOD_DELETED", "MANUAL_EDIT_BLOCKED", "DATA_ANONYMIZED", "APPEAL_SUBMITTED"];

interface PersistState {
  data: DemoDataset;
  riskConfig: RiskConfig;
  accessLogs: AccessLog[];
  sessionUserId: string | null;
  templates: Template[];
  retention: RetentionPolicy;
  serverMode: boolean;
  assessments: Assessment[];
  /** admin-built methodologies (the built-in one is always available) */
  methodologies: Methodology[];
  activeMethodologyId: string;
  observerAlerts: ObserverAlert[];
  /** the sealed competition (main flow) */
  sealed: SealedContest;
  /** 1 = live site: the shared database was cleared of all demo data (set once, by the migration). */
  clean?: number;
}

type Mutation = (s: PersistState) => PersistState;
export type SyncStatus = "connecting" | "shared" | "local";
/** Fields that belong to this device only (who is logged in here); everything else is shared. */
const LOCAL_KEYS = ["sessionUserId", "serverMode", "accessLogs"] as const;
type SharedState = Omit<PersistState, (typeof LOCAL_KEYS)[number]>;
function localPart(s: PersistState): Pick<PersistState, (typeof LOCAL_KEYS)[number]> {
  return { sessionUserId: s.sessionUserId, serverMode: s.serverMode, accessLogs: s.accessLogs };
}
function sharedPart(s: PersistState): SharedState {
  const { sessionUserId: _a, serverMode: _b, accessLogs: _c, ...rest } = s;
  return rest;
}

function initialState(): PersistState {
  return {
    data: generateDemoData(),
    riskConfig: DEFAULT_RISK_CONFIG,
    accessLogs: [],
    sessionUserId: null,
    templates: [
      { id: "T1", name: "Standart davlat xizmati shabloni", weights: { test: 40, practical: 30, interview: 30 }, interviewCriteria: [{ name: "Kasbiy bilim", weight: 40 }, { name: "Vaziyatli masalani yechish", weight: 30 }, { name: "Muloqot va kasbiy etika", weight: 30 }] },
      { id: "T2", name: "Rahbar lavozimlari shabloni", weights: { test: 30, practical: 30, interview: 40 }, interviewCriteria: [{ name: "Boshqaruv ko‘nikmalari", weight: 40 }, { name: "Strategik fikrlash", weight: 30 }, { name: "Kasbiy etika", weight: 30 }] },
    ],
    retention: { personalDataDays: 365, auditYears: 5, accessLogDays: 180 },
    serverMode: false,
    assessments: DEMO_ASSESSMENTS.map((d) => ({ id: d.id, name: d.name, createdAt: "2026-11-28T09:00:00.000Z", input: d.input, demo: true })),
    methodologies: [],
    activeMethodologyId: DEFAULT_METHODOLOGY.id,
    observerAlerts: [],
    sealed: demoContest(),
  };
}

/** Live site (shared database): no demo people, no demo contest. Only real accounts that users create. */
function cleanState(): PersistState {
  const base = initialState();
  return {
    ...base,
    data: { organizations: [], evaluators: [], competitions: [], candidates: [], declarations: [], audit: [], cases: [], users: [] },
    assessments: [],
    sealed: emptyContest(),
    clean: 1,
  };
}
/** One-time migration of an old (demo) shared state: wipe everything, keep only the superadmin's own record. */
function toClean(s: PersistState): PersistState {
  if (s.clean) return s;
  const sa = s.data?.users?.find((u) => u.id === SUPERADMIN_ID);
  const c = cleanState();
  return { ...c, ...localPart(s), data: { ...c.data, users: sa ? [sa] : [] } };
}

type RawAudit = Omit<AuditEntry, "id" | "seq" | "prevHash" | "hash">;
export type ActionResult = { ok: true; message?: string } | { ok: false; error: string };

interface StoreApi extends PersistState {
  ready: boolean;
  /** "shared": data is saved in the common database (Supabase); "local": only in this browser. */
  sync: SyncStatus;
  syncError: string | null;
  user: User | null;
  role: Role | null;
  results: Record<string, RiskResult>;
  alerts: Alert[];
  allows: (p: Permission) => boolean;
  login: (username: string, password: string) => Promise<ActionResult>;
  logout: () => void;
  logAccess: (resource: string, allowed: boolean) => void;
  audit: (e: Omit<RawAudit, "actorId" | "actorName" | "role" | "ts"> & Partial<RawAudit>) => void;
  submitEvaluation: (args: { competitionId: string; candidateId: string; evaluatorId: string; criteriaScores: number[]; comment: string; reason?: string }) => ActionResult;
  setScore: (args: { candidateId: string; field: "test" | "practical"; value: number; reason?: string }) => ActionResult;
  declareCOI: (d: Omit<COIDeclaration, "id" | "declaredAt" | "source">) => ActionResult;
  finalize: (competitionId: string) => ActionResult;
  overrideRanking: (competitionId: string, candidateId: string, fromRank: number, toRank: number, reason: string) => ActionResult;
  createCase: (alertKey: string, auditorName?: string) => ActionResult & { caseId?: string };
  setCaseStatus: (caseId: string, status: CaseStatus, note?: string) => ActionResult;
  addCaseNote: (caseId: string, text: string, kind?: "note" | "explanation_request" | "outcome") => ActionResult;
  submitAppeal: (candidateId: string, text: string) => ActionResult;
  updateAppeal: (candidateId: string, appealId: string, status: AppealStatus, response: string) => ActionResult;
  updateRiskConfig: (cfg: RiskConfig) => ActionResult;
  updateTemplate: (t: Template) => ActionResult;
  updateCompetitionWeights: (competitionId: string, w: Weights, reason: string) => ActionResult;
  setUserRole: (userId: string, role: Role) => ActionResult;
  toggleUser: (userId: string) => ActionResult;
  updateRetention: (r: RetentionPolicy) => ActionResult;
  anonymizeExpired: () => ActionResult;
  viewPersonalData: (candidateId: string) => void;
  upsertCompetition: (c: Competition) => void;
  upsertCandidates: (cands: Candidate[]) => void;
  removeCandidate: (id: string) => void;
  removeSimulation: (competitionId: string) => void;
  replaceDeclarations: (competitionId: string, decls: COIDeclaration[]) => void;
  reset: () => void;
  // Live end-to-end flow (UI-created competitions, applications and the built-in test)
  myCandidates: Candidate[];
  register: (args: { fullName: string; username: string; password: string }) => Promise<ActionResult>;
  createCompetition: (args: NewCompetitionInput) => ActionResult & { id?: string };
  setCompetitionStage: (competitionId: string, stage: Stage) => ActionResult;
  applyToCompetition: (competitionId: string, info: { birthYear: number; phone: string }) => ActionResult & { candidateId?: string };
  startTest: (candidateId: string) => ActionResult;
  submitTest: (candidateId: string, answers: (number | null)[], tabSwitches: number, timedOut: boolean) => ActionResult & { score?: number };
  importCompetition: (draft: ImportDraft) => ActionResult & { id?: string };
  saveAssessment: (name: string, input: AssessmentInput) => ActionResult & { id?: string };
  // Methodology constructor
  allMethodologies: Methodology[];
  activeMethodology: Methodology;
  saveMethodology: (m: Methodology, reason: string) => ActionResult & { id?: string };
  deleteMethodology: (id: string, reason: string) => ActionResult;
  setActiveMethodology: (id: string, reason: string) => ActionResult;
  ackAlert: (id: string) => ActionResult;
  // Sealed competition
  myEvaluatorId: string | null;
  /** login is an @javokhir.com address: every permission, can view the site as any role */
  superadmin: boolean;
  viewAs: Role;
  setViewAs: (r: Role) => void;
  createSealed: (args: { titleRu: string; titleUz: string; questionIds: string[]; custom?: InterviewQ[] }) => ActionResult;
  drawSealed: () => ActionResult;
  importHh: (n?: number) => ActionResult & { count?: number };
  registerSealed: (args: { fullName: string; district: string; employer: string; contact?: string }) => ActionResult & { code?: string };
  scheduleInterview: (code: string, atIso: string, link?: string) => ActionResult;
  updateProfile: (args: { fullName: string; phone: string; email: string }) => ActionResult;
  changePassword: (oldPassword: string, newPassword: string) => Promise<ActionResult>;
  markInviteSent: (code: string, via: "SMS" | "e-mail") => ActionResult;
  submitSealedTest: (code: string, correct: number, total: number, durationSec: number, meta?: { tabLeaves: number; timeouts: number; perQuestionSec: number }) => ActionResult & { score?: number };
  sealInterview: (code: string, answers: number[], note?: string) => ActionResult & { hash?: string };
  /** committee member: "I know this candidate" — stops scoring that code, the observer sees it */
  declareConflict: (code: string, reason: string) => ActionResult;
  /** candidate: appeal about their own application; auditor answers it */
  appealSealed: (code: string, text: string) => ActionResult;
  answerSealedAppeal: (id: string, answer: string) => ActionResult;
  changeSeal: (code: string, answers: number[], reason: string) => ActionResult & { hash?: string };
  revealSealed: () => ActionResult;
  resetSealed: () => void;
  /** live site: shared database, no demo data */
  live: boolean;
  createUser: (args: { role: Role; fullName: string; login: string; password: string; district?: string; employer?: string; phone?: string; email?: string }) => Promise<ActionResult>;
  resetUserPassword: (userId: string, password: string) => Promise<ActionResult>;
}

/** A competition with results as exported from an external recruitment system (demo ARGOS format). */
export interface ImportDraft {
  title: string;
  orgId: string;
  committee: string[];
  rows: { fullName: string; test: number; interviews: (number | null)[]; relationWith?: number }[];
}

export function buildImported(draft: ImportDraft, id: string, n: number, ts: string, by: string): { comp: Competition; candidates: Candidate[]; declarations: COIDeclaration[] } {
  const comp: Competition = {
    id, code: `ARG-2026-${String(n).padStart(3, "0")}`, title: draft.title.trim() || "ARGOS tanlovi", orgId: draft.orgId, position: draft.title.trim().split(" ").slice(0, 3).join(" ") || "Mutaxassis",
    vacancies: 1, stage: "Yakunlangan", createdAt: ts, createdBy: by, applicationsOpenedAt: ts, weights: { test: 50, practical: 0, interview: 50 },
    interviewCriteria: [{ name: "Umumiy baho", weight: 100 }], committee: draft.committee, finalized: true, finalizedAt: ts, overrides: [], source: "argos",
  };
  const candidates: Candidate[] = draft.rows.map((r, i) => ({
    id: `${id}-${String(i + 1).padStart(2, "0")}`, competitionId: id, fullName: r.fullName, birthYear: 0, phone: "—", test: r.test, practical: null, appeals: [],
    interviews: r.interviews.flatMap((sc, k) => (sc == null || !draft.committee[k] ? [] : [{ evaluatorId: draft.committee[k], score: sc, comment: "ARGOS", submittedAt: ts }])),
  }));
  const declarations: COIDeclaration[] = draft.rows.flatMap((r, i) => (r.relationWith == null || !draft.committee[r.relationWith] ? [] : [{
    id: `MT-${id}-${i}`, evaluatorId: draft.committee[r.relationWith], competitionId: id, candidateId: candidates[i].id, relation: "Qarindosh (deklaratsiya)", description: "ARGOS importi", declaredAt: ts, recused: false, source: "self" as const,
  }]));
  return { comp, candidates, declarations };
}

export interface NewCompetitionInput {
  title: string;
  position: string;
  orgId: string;
  vacancies: number;
  testWeight: number;
  interviewCriteria: InterviewCriterion[];
  committee: string[];
  testTimeLimitSec: number;
}

async function hashLocalPassword(username: string, password: string): Promise<string> {
  const input = `hk-local:${username}:${password}`;
  try {
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
    return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
  } catch {
    return `fnv-${fnvHash(input)}`;
  }
}

const Ctx = createContext<StoreApi | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<PersistState>(() => initialState());
  const [ready, setReady] = useState(false);
  const stateRef = useRef(state);
  stateRef.current = state;

  // Shared mode: when the server has Supabase configured, everything except this device's login lives in one shared row.
  const [sync, setSync] = useState<SyncStatus>(STATIC_PREVIEW ? "local" : "connecting");
  const [syncError, setSyncError] = useState<string | null>(null);
  const server = useRef<{ version: number; shared: SharedState } | null>(null);
  const queue = useRef<Mutation[]>([]);
  const flushing = useRef(false);
  const flushTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** base for merging the server row: an old row without some field must not pull demo data back in */
  const liveRef = useRef(false);
  // (without the "clean" marker: the server row must say itself whether it was cleaned, or the migration would be skipped)
  const base = (): PersistState => (liveRef.current ? { ...cleanState(), clean: undefined } : initialState());

  const rebase = useCallback(() => {
    const srv = server.current;
    if (!srv) return;
    setState((cur) => queue.current.reduce((acc, fn) => fn(acc), { ...base(), ...srv.shared, ...localPart(cur) } as PersistState));
  }, []);

  const flush = useCallback(async () => {
    if (flushing.current || !server.current) return;
    flushing.current = true;
    try {
      for (let attempt = 0; queue.current.length && attempt < 8; attempt++) {
        const srv = server.current!;
        const fns = queue.current.slice();
        const next = fns.reduce((acc, fn) => fn(acc), { ...base(), ...srv.shared, ...localPart(stateRef.current) } as PersistState);
        const shared = sharedPart(next);
        let res: Response;
        try {
          res = await fetch("/api/state", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ expected: srv.version, data: shared }) });
        } catch {
          setSyncError("Нет связи с сервером, повторю…");
          setTimeout(() => void flush(), 3000);
          return;
        }
        const body = await res.json().catch(() => ({}));
        if (res.ok) {
          server.current = { version: body.version, shared };
          queue.current.splice(0, fns.length);
          setSyncError(null);
          rebase();
        } else if (res.status === 409 && body.data) {
          // Someone else saved first: take their version and re-apply our changes on top of it.
          server.current = { version: body.version, shared: body.data };
        } else {
          setSyncError(body.error ?? `Ошибка сохранения (${res.status})`);
          setTimeout(() => void flush(), 5000);
          return;
        }
      }
    } finally { flushing.current = false; }
  }, [rebase]);

  const pull = useCallback(async () => {
    if (!server.current || queue.current.length || flushing.current) return;
    try {
      const res = await fetch(`/api/state?v=${server.current.version}`, { cache: "no-store" });
      const body = await res.json();
      if (!res.ok) { setSyncError(body.error ?? `Ошибка (${res.status})`); return; }
      setSyncError(null);
      if (body.data && body.version !== server.current.version && !queue.current.length) {
        server.current = { version: body.version, shared: body.data };
        rebase();
      }
    } catch {}
  }, [rebase]);

  /** Full reload from the server: after logging in, the server adds this user's own name and contacts. */
  const refetch = useCallback(async () => {
    // Wait until our own pending saves (e.g. the login entry) are written, then load the server's view.
    for (let i = 0; i < 20; i++) {
      if (server.current && !queue.current.length && !flushing.current) try {
        const res = await fetch("/api/state?v=-1", { cache: "no-store" });
        const body = await res.json();
        if (res.ok && body.data && !queue.current.length && !flushing.current) { server.current = { version: body.version, shared: body.data }; rebase(); return; }
      } catch {}
      await new Promise((r) => setTimeout(r, 500));
    }
  }, [rebase]);

  /** Live site: passwords are checked by the server (hashes never reach the browser). */
  const serverLogin = async (username: string, password: string, check = false): Promise<number> => {
    try {
      const res = await fetch("/api/auth/local", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ username, password, check }) });
      return res.status;
    } catch { return 0; }
  };

  useEffect(() => {
    let local: PersistState | null = null;
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        local = { ...initialState(), ...parsed, riskConfig: { ...DEFAULT_RISK_CONFIG, ...(parsed.riskConfig ?? {}) } };
        setState(local!);
      }
    } catch {}
    if (STATIC_PREVIEW) { setReady(true); return; }
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/state?v=-1", { cache: "no-store" });
        const body = await res.json();
        if (cancelled) return;
        if (!body.configured) { setSync("local"); return; }
        if (!res.ok) { liveRef.current = true; setState((cur) => ({ ...cleanState(), ...localPart(cur) })); setSync("shared"); setSyncError(body.error ?? "Ошибка базы"); return; }
        setSync("shared");
        liveRef.current = true;
        const loc = localPart(local ?? stateRef.current);
        if (loc.sessionUserId && loc.sessionUserId !== SUPERADMIN_ID) {
          const who = await fetch("/api/auth/local", { cache: "no-store" }).then((r) => r.json()).catch(() => ({}));
          if (who.uid !== loc.sessionUserId) loc.sessionUserId = null;
        }
        if (body.data?.clean) {
          server.current = { version: body.version, shared: body.data };
          setState({ ...cleanState(), ...body.data, riskConfig: { ...DEFAULT_RISK_CONFIG, ...(body.data.riskConfig ?? {}) }, ...loc });
        } else {
          // Empty database, or one still holding the old demo data: start the live site clean (done once; the marker stops repeats).
          server.current = { version: body.data ? body.version : 0, shared: (body.data ?? sharedPart(cleanState())) as SharedState };
          const cleaned = toClean({ ...cleanState(), clean: undefined, ...(body.data ?? {}), ...loc } as PersistState);
          setState({ ...cleaned, sessionUserId: cleaned.data.users.some((u) => u.id === loc.sessionUserId) ? loc.sessionUserId : null });
          queue.current.push(toClean);
          void flush();
        }
      } catch { if (!cancelled) setSync("local"); }
      finally { if (!cancelled) setReady(true); }
    })();
    return () => { cancelled = true; };
  }, [flush]);

  useEffect(() => {
    if (sync !== "shared") return;
    const id = setInterval(() => { if (document.visibilityState === "visible") void pull(); }, 4000);
    const onFocus = () => void pull();
    window.addEventListener("focus", onFocus);
    return () => { clearInterval(id); window.removeEventListener("focus", onFocus); };
  }, [sync, pull]);

  useEffect(() => {
    if (!ready) return;
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {}
  }, [state, ready]);

  const user = state.data.users.find((u) => u.id === state.sessionUserId && u.active) ?? null;
  // Superadmin: every account whose login is an @javokhir.com address. Has every permission and can look at the site as any role.
  // Superadmin: the one account verified by the server (/api/auth/superadmin). The flag is kept per device, not in the shared data.
  const [saVerified, setSaVerified] = useState(false);
  useEffect(() => {
    if (STATIC_PREVIEW) return;
    fetch("/api/auth/superadmin", { cache: "no-store" }).then((r) => r.json()).then((b) => setSaVerified(!!b.superadmin)).catch(() => {});
  }, []);
  const superadmin = saVerified && user?.id === SUPERADMIN_ID;
  const [viewAs, setViewAsState] = useState<Role>("admin");
  useEffect(() => { try { const v = localStorage.getItem("hk-viewas") as Role | null; if (v && ["admin", "committee", "auditor", "candidate"].includes(v)) setViewAsState(v); } catch {} }, []);
  const setViewAs = useCallback((r: Role) => { setViewAsState(r); try { localStorage.setItem("hk-viewas", r); } catch {} }, []);
  const role: Role | null = user ? (superadmin ? viewAs : user.role) : null;
  const canDo = (p: Permission) => superadmin || can(role, p);
  const allows = useCallback((p: Permission) => superadmin || can(role, p), [role, superadmin]);
  const live = sync === "shared";
  // Live site: a committee account is its own evaluator. The superadmin never scores in someone else's name there.
  const evaluatorOf = (u: User | null) => (!u ? undefined
    : live ? (u.role === "committee" ? u.evaluatorId ?? u.id : undefined)
    : USER_EVALUATOR[u.id] ?? (superadmin ? (stateRef.current.sealed.committee[0] ?? "E01") : undefined));

  const mutate = useCallback((fn: Mutation) => {
    setState((s) => fn(s));
    if (!server.current) return;
    queue.current.push(fn);
    if (flushTimer.current) clearTimeout(flushTimer.current);
    flushTimer.current = setTimeout(() => void flush(), 250);
  }, [flush]);

  const appendAudit = (s: PersistState, entries: RawAudit[]): PersistState => {
    const last = s.data.audit[s.data.audit.length - 1];
    // A candidate's name never goes into the shared log: the log is visible to staff, applications are worked by code.
    const safe = entries.map((e) => (e.role === "candidate" ? { ...e, actorName: "Nomzod" } : e));
    const chained = chainAudit(safe, (last?.seq ?? 0) + 1, last?.hash ?? "GENESIS");
    // Every human intervention automatically notifies the independent observer. This cannot be switched off from the UI.
    const alerts: ObserverAlert[] = chained
      .filter((e) => INTERVENTIONS.includes(e.action) && !s.data.competitions.find((c) => c.id === e.competitionId)?.simulated)
      .map((e) => ({ id: `AL-${e.seq}`, ts: e.ts, auditSeq: e.seq, action: e.action, actorName: e.actorName, role: e.role, summary: [e.field, e.oldValue && `${e.oldValue} → ${e.newValue}`, !e.oldValue && e.newValue].filter(Boolean).join(": "), reason: e.reason, blocked: e.action === "MANUAL_EDIT_BLOCKED" }));
    return { ...s, observerAlerts: alerts.length ? [...alerts.reverse(), ...(s.observerAlerts ?? [])] : s.observerAlerts, data: { ...s.data, audit: [...s.data.audit, ...chained] } };
  };
  const actor = () => {
    const u = stateRef.current.data.users.find((x) => x.id === stateRef.current.sessionUserId);
    return { actorId: u?.id ?? "anon", actorName: u?.fullName ?? "Mehmon", role: (u?.role ?? "system") as Role | "system" };
  };
  const now = () => new Date().toISOString();
  const deny = (msg = "Ushbu amal uchun ruxsat yo‘q.") => ({ ok: false as const, error: msg });

  const audit: StoreApi["audit"] = useCallback((e) => {
    const a = actor();
    mutate((s) => appendAudit(s, [{ ...a, ts: now(), ...e } as RawAudit]));
  }, [mutate]);

  const results = useMemo(() => {
    const out: Record<string, RiskResult> = {};
    const d = state.data;
    for (const comp of d.competitions) {
      out[comp.id] = analyzeCompetition(
        { competition: comp, candidates: d.candidates.filter((c) => c.competitionId === comp.id), audit: d.audit, declarations: d.declarations, evaluators: d.evaluators },
        state.riskConfig,
      );
    }
    return out;
  }, [state.data, state.riskConfig]);

  const alerts = useMemo(() => {
    const d = state.data;
    return d.competitions.flatMap((comp) => {
      const ts = d.audit.filter((a) => a.competitionId === comp.id).reduce((m, a) => (a.ts > m ? a.ts : m), comp.createdAt);
      return alertsFrom(results[comp.id], ts);
    }).sort((a, b) => b.score - a.score);
  }, [results, state.data]);

  const myCandidates = useMemo(
    () => (user ? state.data.candidates.filter((c) => c.id === user.candidateId || c.userId === user.id) : []),
    [state.data.candidates, user],
  );

  const api: StoreApi = {
    ...state,
    myCandidates,
    ready,
    sync,
    syncError,
    user,
    role,
    results,
    alerts,
    allows,
    async login(username, password) {
      if (!STATIC_PREVIEW && username.includes("@")) {
        const res = await fetch("/api/auth/superadmin", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: username, password }) }).catch(() => null);
        if (res?.status === 200) {
          setSaVerified(true);
          const ts = now();
          mutate((s) => {
            const exists = s.data.users.some((x) => x.id === SUPERADMIN_ID);
            const users = exists ? s.data.users.map((x) => (x.id === SUPERADMIN_ID ? { ...x, active: true, role: "admin" as Role } : x))
              : [...s.data.users, { id: SUPERADMIN_ID, username: "superadmin", fullName: "Superadministrator", role: "admin" as Role, active: true }];
            return appendAudit({ ...s, sessionUserId: SUPERADMIN_ID, data: { ...s.data, users } }, [{ ts, actorId: SUPERADMIN_ID, actorName: "Superadministrator", role: "admin", action: "LOGIN", newValue: "superadmin" }]);
          });
          return { ok: true };
        }
        if (res?.status === 429) return { ok: false, error: "Juda ko‘p urinish. 15 daqiqadan keyin qayta urining." };
        const info = res ? await res.json().catch(() => ({})) : {};
        const known = stateRef.current.data.users.some((x) => x.username === username.trim().toLowerCase());
        if (!known && res?.status === 503) return { ok: false, error: "Superadmin serverda sozlanmagan: Vercel → halol-kadrlar → Settings → Environment Variables da SUPERADMIN_EMAIL va SUPERADMIN_PASSWORD yo‘q (yoki Production uchun belgilanmagan). Qo‘shgach Redeploy qiling." };
        if (!known && res?.status === 401 && info.emailMatches) return { ok: false, error: "Pochta to‘g‘ri, parol esa Vercel’dagi SUPERADMIN_PASSWORD bilan mos emas." };
        if (!known && res?.status === 401) return { ok: false, error: "Bu pochta Vercel’dagi SUPERADMIN_EMAIL bilan mos emas." };
      }
      const u = stateRef.current.data.users.find((x) => x.username === username.trim().toLowerCase());
      // Live site: the server checks the password and sets a login cookie.
      if (u?.selfRegistered && liveRef.current) {
        const st = await serverLogin(u.username, password);
        if (st === 429) return { ok: false, error: "Juda ko‘p urinish. 15 daqiqadan keyin qayta urining." };
        if (st !== 200 || !u.active) return { ok: false, error: "Login yoki parol noto‘g‘ri." };
        mutate((s) => appendAudit({ ...s, sessionUserId: u.id }, [{ ts: now(), actorId: u.id, actorName: u.fullName || u.username, role: u.role, action: "LOGIN", newValue: "local" }]));
        void refetch();
        return { ok: true };
      }
      // Self-registered demo accounts exist only in this browser: verify locally.
      if (u?.selfRegistered) {
        const ok = u.active && u.localPasswordHash === (await hashLocalPassword(u.username, password));
        if (!ok) return { ok: false, error: "Login yoki parol noto‘g‘ri." };
        mutate((s) => appendAudit({ ...s, sessionUserId: u.id }, [{ ts: now(), actorId: u.id, actorName: u.fullName, role: u.role, action: "LOGIN", newValue: "local" }]));
        return { ok: true };
      }
      // Server mode: verify against the API (scrypt-hashed passwords, httpOnly session cookie)
      let serverOk: boolean | null = null;
      if (!STATIC_PREVIEW) try {
        const res = await fetch("/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ username, password }) });
        if (res.status === 200) serverOk = true;
        else if (res.status === 401 || res.status === 400 || res.status === 429) serverOk = false;
      } catch { serverOk = null; }
      const demoOk = !!u && u.id !== SUPERADMIN_ID && u.active && password === DEMO_PASSWORD;
      const ok = serverOk ?? demoOk;
      if (!ok || !u) return { ok: false, error: "Login yoki parol noto‘g‘ri." };
      mutate((s) => appendAudit({ ...s, sessionUserId: u.id, serverMode: serverOk === true }, [{ ts: now(), actorId: u.id, actorName: u.fullName, role: u.role, action: "LOGIN", newValue: serverOk ? "server" : "demo" }]));
      return { ok: true };
    },
    logout() {
      if (!STATIC_PREVIEW) { fetch("/api/auth/logout", { method: "POST" }).catch(() => {}); fetch("/api/auth/superadmin", { method: "DELETE" }).catch(() => {}); fetch("/api/auth/local", { method: "DELETE" }).catch(() => {}); }
      setSaVerified(false);
      mutate((s) => ({ ...s, sessionUserId: null }));
    },
    logAccess(resource, allowed) {
      const u = stateRef.current.data.users.find((x) => x.id === stateRef.current.sessionUserId);
      if (!u) return;
      mutate((s) => ({ ...s, accessLogs: [{ id: `AL-${Date.now()}-${s.accessLogs.length}`, ts: now(), userId: u.id, role: u.role, resource, allowed }, ...s.accessLogs].slice(0, 500) }));
    },
    audit,
    submitEvaluation({ competitionId, candidateId, evaluatorId, criteriaScores, comment, reason }) {
      const s = stateRef.current;
      const comp = s.data.competitions.find((c) => c.id === competitionId);
      const cand = s.data.candidates.find((c) => c.id === candidateId);
      if (!comp || !cand) return deny("Ma'lumot topilmadi.");
      const isSim = !!comp.simulated;
      if (!isSim) {
        if (!canDo("evaluate") || user?.evaluatorId !== evaluatorId || !comp.committee.includes(evaluatorId)) return deny("Siz ushbu tanlov komissiyasi a'zosi emassiz.");
      }
      if (criteriaScores.some((x) => !Number.isFinite(x) || x < 0 || x > 100)) return deny("Ballar 0–100 oralig‘ida bo‘lishi kerak.");
      if (comment.length > 1000) return deny("Izoh 1000 belgidan oshmasligi kerak.");
      const coi = s.data.declarations.find((d) => d.competitionId === competitionId && d.evaluatorId === evaluatorId && d.candidateId === candidateId && d.recused);
      if (coi && !isSim) return deny("Siz ushbu nomzod bo‘yicha manfaatlar to‘qnashuvini e'lon qilib, baholashdan chetlashgansiz.");
      const score = criteriaWeightedScore(criteriaScores, comp.interviewCriteria.map((c) => c.weight));
      const existing = cand.interviews.find((i) => i.evaluatorId === evaluatorId);
      if (existing && comp.finalized && !(reason && reason.trim().length >= 10)) return deny("Yakunlangan bahoni o‘zgartirish uchun kamida 10 belgidan iborat asos ko‘rsating. O‘zgarish audit jurnaliga yoziladi va xavf tahliliga tushadi.");
      const ev = s.data.evaluators.find((e) => e.id === evaluatorId);
      const field = `Suhbat (${ev?.fullName ?? evaluatorId})`;
      const a = actor();
      mutate((st) => {
        const candidates = st.data.candidates.map((c) => c.id !== candidateId ? c : {
          ...c,
          interviews: existing
            ? c.interviews.map((i) => (i.evaluatorId === evaluatorId ? { ...i, score, criteriaScores, comment, submittedAt: now() } : i))
            : [...c.interviews, { evaluatorId, score, criteriaScores, comment, submittedAt: now() }],
        });
        const next = { ...st, data: { ...st.data, candidates } };
        return appendAudit(next, [existing
          ? { ...a, ...(isSim ? { actorId: evaluatorId, actorName: ev?.fullName ?? evaluatorId, role: "committee" as const } : {}), ts: now(), action: "SCORE_MODIFIED", competitionId, candidateId, field, oldValue: String(existing.score), newValue: String(score), reason: reason ?? "", afterFinalization: comp.finalized }
          : { ...a, ...(isSim ? { actorId: evaluatorId, actorName: ev?.fullName ?? evaluatorId, role: "committee" as const } : {}), ts: now(), action: "EVALUATION_SUBMITTED", competitionId, candidateId, field, newValue: String(score) }]);
      });
      return { ok: true, message: existing ? "Baho o‘zgartirildi va audit jurnaliga yozildi." : "Baho saqlandi." };
    },
    setScore({ candidateId, field, value, reason }) {
      const s = stateRef.current;
      const cand = s.data.candidates.find((c) => c.id === candidateId);
      const comp = s.data.competitions.find((c) => c.id === cand?.competitionId);
      if (!cand || !comp) return deny("Ma'lumot topilmadi.");
      if (!comp.simulated && !canDo("settings:manage")) return deny();
      if (!Number.isFinite(value) || value < 0 || value > 100) return deny("Ball 0–100 oralig‘ida bo‘lishi kerak.");
      if (!comp.simulated && field === "test" && cand.testMeta?.finishedAt) {
        // Automatically scored test: nobody can change it by hand. The attempt itself is logged and sent to the observer.
        const a = actor();
        mutate((st) => appendAudit(st, [{ ...a, ts: now(), action: "MANUAL_EDIT_BLOCKED", competitionId: comp.id, candidateId, field: "Yozma test (avtomatik)", oldValue: String(cand.test), newValue: String(value), reason: reason ?? "" }]));
        return deny("Test natijasi avtomatik hisoblangan va qo‘lda o‘zgartirilmaydi. Urinish jurnalga yozildi va mustaqil kuzatuvchiga yuborildi.");
      }
      const old = cand[field];
      if (old === value) return { ok: true };
      if (comp.finalized && !(reason && reason.trim().length >= 10)) return deny("Yakunlangan natijani o‘zgartirish uchun asos ko‘rsating (kamida 10 belgi).");
      const a = actor();
      const label = field === "test" ? "Yozma test" : "Amaliy topshiriq";
      mutate((st) => {
        const next = { ...st, data: { ...st.data, candidates: st.data.candidates.map((c) => (c.id === candidateId ? { ...c, [field]: value } : c)) } };
        return appendAudit(next, [old == null
          ? { ...a, ts: now(), action: "EVALUATION_SUBMITTED", competitionId: comp.id, candidateId, field: label, newValue: String(value) }
          : { ...a, ts: now(), action: "SCORE_MODIFIED", competitionId: comp.id, candidateId, field: label, oldValue: String(old), newValue: String(value), reason: reason ?? "", afterFinalization: comp.finalized }]);
      });
      return { ok: true };
    },
    declareCOI(d) {
      const comp = stateRef.current.data.competitions.find((c) => c.id === d.competitionId);
      if (!comp) return deny("Tanlov topilmadi.");
      if (!comp.simulated && (!canDo("coi:declare") || user?.evaluatorId !== d.evaluatorId)) return deny();
      if (!d.relation.trim() || d.relation.length > 200) return deny("Munosabat turini kiriting (200 belgigacha).");
      const decl: COIDeclaration = { ...d, id: `MT-${Date.now().toString(36).toUpperCase()}`, declaredAt: now(), source: "self" };
      const a = actor();
      mutate((st) => {
        let candidates = st.data.candidates;
        if (d.recused && d.candidateId) candidates = candidates.map((c) => (c.id === d.candidateId ? { ...c, interviews: c.interviews.filter((i) => i.evaluatorId !== d.evaluatorId) } : c));
        const ev = st.data.evaluators.find((e) => e.id === d.evaluatorId);
        const next = { ...st, data: { ...st.data, candidates, declarations: [...st.data.declarations, decl] } };
        return appendAudit(next, [{ ...a, ...(comp.simulated ? { actorId: d.evaluatorId, actorName: ev?.fullName ?? "", role: "committee" as const } : {}), ts: now(), action: "COI_DECLARED", competitionId: d.competitionId, candidateId: d.candidateId, newValue: d.relation, reason: d.recused ? "Baholashdan chetlashdi" : "Chetlashmagan" }]);
      });
      return { ok: true, message: "Deklaratsiya qayd etildi." };
    },
    finalize(competitionId) {
      const comp = stateRef.current.data.competitions.find((c) => c.id === competitionId);
      if (!comp) return deny("Tanlov topilmadi.");
      if (!comp.simulated && !(canDo("evaluate") && comp.committee[0] === user?.evaluatorId)) return deny("Faqat komissiya raisi baholashni yakunlay oladi.");
      const a = actor();
      mutate((st) => appendAudit({ ...st, data: { ...st.data, competitions: st.data.competitions.map((c) => (c.id === competitionId ? { ...c, finalized: true, finalizedAt: now(), stage: "Yakunlangan" } : c)) } }, [{ ...a, ts: now(), action: "EVALUATIONS_FINALIZED", competitionId, newValue: "Yakunlandi" }]));
      return { ok: true, message: "Baholash yakunlandi. Endi har qanday o‘zgarish asos bilan audit jurnaliga yoziladi." };
    },
    overrideRanking(competitionId, candidateId, fromRank, toRank, reason) {
      const comp = stateRef.current.data.competitions.find((c) => c.id === competitionId);
      if (!comp) return deny("Tanlov topilmadi.");
      const a = actor();
      mutate((st) => appendAudit({ ...st, data: { ...st.data, competitions: st.data.competitions.map((c) => (c.id === competitionId ? { ...c, overrides: [...c.overrides, { candidateId, fromRank, toRank, by: a.actorName, reason, ts: now() }] } : c)) } }, [{ ...a, ts: now(), action: "RANKING_OVERRIDE", competitionId, candidateId, field: "Reyting", oldValue: `${fromRank}-o‘rin`, newValue: `${toRank}-o‘rin`, reason }]));
      return { ok: true };
    },
    createCase(alertKey, auditorName) {
      if (!canDo("cases:manage")) return deny();
      const s = stateRef.current;
      const existing = s.data.cases.find((c) => c.alertKey === alertKey);
      if (existing) return { ok: true, caseId: existing.id };
      const [competitionId, rule] = alertKey.split(":");
      const id = `TK-2026-${String(s.data.cases.length + 1).padStart(3, "0")}`;
      const a = actor();
      const cs: InvestigationCase = { id, alertKey, competitionId, createdAt: now(), category: rule, assignedAuditor: auditorName ?? a.actorName, status: "Yangi", notes: [] };
      mutate((st) => appendAudit({ ...st, data: { ...st.data, cases: [...st.data.cases, cs] } }, [{ ...a, ts: now(), action: "CASE_CREATED", competitionId, caseId: id, newValue: "Yangi" }]));
      return { ok: true, caseId: id };
    },
    setCaseStatus(caseId, status, note) {
      if (!canDo("cases:manage")) return deny("Holatni faqat auditor o‘zgartira oladi (vazifalar taqsimoti).");
      const cs = stateRef.current.data.cases.find((c) => c.id === caseId);
      if (!cs) return deny("Ish topilmadi.");
      if ((status === "Yakunlandi" || status === "Xavf tasdiqlanmadi") && !(note && note.trim().length >= 15)) return deny("Yakuniy xulosa uchun kamida 15 belgidan iborat asos yozing.");
      const a = actor();
      mutate((st) => appendAudit({
        ...st,
        data: {
          ...st.data,
          cases: st.data.cases.map((c) => c.id !== caseId ? c : {
            ...c,
            status,
            outcome: status === "Yakunlandi" || status === "Xavf tasdiqlanmadi" ? note : c.outcome,
            notes: [...c.notes, { id: `N-${Date.now()}`, ts: now(), author: a.actorName, text: `Holat: ${c.status} → ${status}${note ? `. ${note}` : ""}`, kind: "status" as const }],
          }),
        },
      }, [{ ...a, ts: now(), action: "CASE_STATUS_CHANGED", competitionId: cs.competitionId, caseId, oldValue: cs.status, newValue: status, reason: note }]));
      return { ok: true };
    },
    addCaseNote(caseId, text, kind = "note") {
      if (!canDo("cases:manage")) return deny();
      const cs = stateRef.current.data.cases.find((c) => c.id === caseId);
      if (!cs) return deny("Ish topilmadi.");
      const clean = text.trim();
      if (clean.length < 3 || clean.length > 2000) return deny("Izoh 3–2000 belgi bo‘lishi kerak.");
      const a = actor();
      mutate((st) => appendAudit({
        ...st,
        data: { ...st.data, cases: st.data.cases.map((c) => c.id !== caseId ? c : { ...c, status: kind === "explanation_request" ? "Izoh so‘ralgan" : c.status, notes: [...c.notes, { id: `N-${Date.now()}`, ts: now(), author: a.actorName, text: clean, kind }] }) },
      }, [{ ...a, ts: now(), action: kind === "explanation_request" ? "EXPLANATION_REQUESTED" : "CASE_NOTE_ADDED", competitionId: cs.competitionId, caseId, newValue: clean.slice(0, 120) }]));
      return { ok: true };
    },
    submitAppeal(candidateId, text) {
      const owned = stateRef.current.data.candidates.find((c) => c.id === candidateId && (c.id === user?.candidateId || (!!user && c.userId === user.id)));
      if (!canDo("appeal:submit") || !owned) return deny();
      const clean = text.trim();
      if (clean.length < 20 || clean.length > 2000) return deny("Apellyatsiya matni 20–2000 belgi bo‘lishi kerak.");
      const cand = stateRef.current.data.candidates.find((c) => c.id === candidateId)!;
      const id = `AP-${String(Date.now()).slice(-5)}`;
      const a = actor();
      mutate((st) => appendAudit({ ...st, data: { ...st.data, candidates: st.data.candidates.map((c) => (c.id === candidateId ? { ...c, appeals: [...c.appeals, { id, submittedAt: now(), text: clean, status: "Yuborildi" }] } : c)) } }, [{ ...a, ts: now(), action: "APPEAL_SUBMITTED", competitionId: cand.competitionId, candidateId, newValue: id }]));
      return { ok: true, message: "Apellyatsiya yuborildi." };
    },
    updateAppeal(candidateId, appealId, status, response) {
      if (!canDo("appeal:review")) return deny();
      const cand = stateRef.current.data.candidates.find((c) => c.id === candidateId);
      if (!cand) return deny("Nomzod topilmadi.");
      const a = actor();
      mutate((st) => appendAudit({ ...st, data: { ...st.data, candidates: st.data.candidates.map((c) => (c.id === candidateId ? { ...c, appeals: c.appeals.map((ap) => (ap.id === appealId ? { ...ap, status, response } : ap)) } : c)) } }, [{ ...a, ts: now(), action: "APPEAL_UPDATED", competitionId: cand.competitionId, candidateId, field: appealId, newValue: status, reason: response }]));
      return { ok: true };
    },
    updateRiskConfig(cfg) {
      if (!canDo("risk:configure")) return deny("Qoidalarni faqat administrator sozlay oladi.");
      const a = actor();
      mutate((st) => appendAudit({ ...st, riskConfig: cfg }, [{ ...a, ts: now(), action: "RULES_UPDATED", field: "Xavf qoidalari", oldValue: JSON.stringify(st.riskConfig).slice(0, 120), newValue: JSON.stringify(cfg).slice(0, 120) }]));
      return { ok: true, message: "Qoidalar yangilandi va audit jurnaliga yozildi." };
    },
    updateTemplate(t) {
      if (!canDo("settings:manage")) return deny();
      const total = t.weights.test + t.weights.practical + t.weights.interview;
      if (total !== 100) return deny("Vaznlar yig‘indisi 100% bo‘lishi kerak.");
      const a = actor();
      mutate((st) => appendAudit({ ...st, templates: st.templates.map((x) => (x.id === t.id ? t : x)) }, [{ ...a, ts: now(), action: "TEMPLATE_UPDATED", field: t.name, newValue: `Test ${t.weights.test}% / Amaliy ${t.weights.practical}% / Suhbat ${t.weights.interview}%` }]));
      return { ok: true, message: "Shablon saqlandi. U faqat yangi tanlovlarga qo‘llanadi." };
    },
    updateCompetitionWeights(competitionId, w, reason) {
      const comp = stateRef.current.data.competitions.find((c) => c.id === competitionId);
      if (!comp) return deny("Tanlov topilmadi.");
      if (!comp.simulated && !canDo("settings:manage")) return deny();
      if (w.test + w.practical + w.interview !== 100) return deny("Vaznlar yig‘indisi 100% bo‘lishi kerak.");
      const started = new Date(comp.applicationsOpenedAt) <= new Date();
      if (started && !(reason && reason.trim().length >= 10)) return deny("Arizalar qabuli boshlangan. Mezonni o‘zgartirish uchun asos kiriting — o‘zgarish xavf tahliliga tushadi.");
      const a = actor();
      const fmt = (x: Weights) => `Test ${x.test}% / Amaliy ${x.practical}% / Suhbat ${x.interview}%`;
      mutate((st) => appendAudit({ ...st, data: { ...st.data, competitions: st.data.competitions.map((c) => (c.id === competitionId ? { ...c, weights: w } : c)) } }, [{ ...a, ts: now(), action: started ? "CRITERIA_MODIFIED" : "CRITERIA_CONFIGURED", competitionId, field: "Vaznlar", oldValue: fmt(comp.weights), newValue: fmt(w), reason }]));
      return { ok: true };
    },
    setUserRole(userId, newRole) {
      if (!canDo("settings:manage")) return deny();
      if (userId === user?.id) return deny("O‘z rolingizni o‘zgartira olmaysiz.");
      if (userId === SUPERADMIN_ID) return deny("Superadministratorni o‘zgartirib bo‘lmaydi.");
      if (newRole === "admin" && live && !superadmin) return deny("Administratorni faqat superadministrator tayinlaydi.");
      const u = stateRef.current.data.users.find((x) => x.id === userId)!;
      const a = actor();
      mutate((st) => appendAudit({ ...st, data: { ...st.data, users: st.data.users.map((x) => (x.id === userId ? { ...x, role: newRole } : x)) } }, [{ ...a, ts: now(), action: "ROLE_CHANGED", field: u.fullName || u.username, oldValue: u.role, newValue: newRole }]));
      return { ok: true };
    },
    toggleUser(userId) {
      if (!canDo("settings:manage")) return deny();
      if (userId === user?.id) return deny("O‘z hisobingizni bloklay olmaysiz.");
      if (userId === SUPERADMIN_ID) return deny("Superadministratorni bloklab bo‘lmaydi.");
      const u = stateRef.current.data.users.find((x) => x.id === userId)!;
      const a = actor();
      mutate((st) => appendAudit({ ...st, data: { ...st.data, users: st.data.users.map((x) => (x.id === userId ? { ...x, active: !x.active } : x)) } }, [{ ...a, ts: now(), action: "ROLE_CHANGED", field: u.fullName || u.username, oldValue: u.active ? "faol" : "bloklangan", newValue: u.active ? "bloklangan" : "faol" }]));
      return { ok: true };
    },
    updateRetention(r) {
      if (!canDo("settings:manage")) return deny();
      const a = actor();
      mutate((st) => appendAudit({ ...st, retention: r }, [{ ...a, ts: now(), action: "TEMPLATE_UPDATED", field: "Saqlash muddatlari", newValue: `Shaxsiy: ${r.personalDataDays} kun; audit: ${r.auditYears} yil; kirish jurnali: ${r.accessLogDays} kun` }]));
      return { ok: true };
    },
    anonymizeExpired() {
      if (!canDo("settings:manage")) return deny();
      const s = stateRef.current;
      const limit = Date.now() - s.retention.personalDataDays * 86400000;
      const expiredComps = new Set(s.data.competitions.filter((c) => c.finalized && c.finalizedAt && new Date(c.finalizedAt).getTime() < limit).map((c) => c.id));
      const openCaseComps = new Set(s.data.cases.filter((c) => c.status !== "Yakunlandi" && c.status !== "Xavf tasdiqlanmadi").map((c) => c.competitionId));
      const targets = s.data.candidates.filter((c) => expiredComps.has(c.competitionId) && !openCaseComps.has(c.competitionId) && !c.anonymized && !c.appeals.some((a) => a.status === "Yuborildi" || a.status === "Ko‘rib chiqilmoqda"));
      const a = actor();
      const accessCut = Date.now() - s.retention.accessLogDays * 86400000;
      mutate((st) => appendAudit({
        ...st,
        accessLogs: st.accessLogs.filter((l) => new Date(l.ts).getTime() >= accessCut),
        data: { ...st.data, candidates: st.data.candidates.map((c) => (targets.some((t) => t.id === c.id) ? { ...c, fullName: "Anonimlashtirilgan", phone: "—", birthYear: 0, anonymized: true } : c)) },
      }, [{ ...a, ts: now(), action: "DATA_ANONYMIZED", newValue: `${targets.length} nomzod`, reason: `Saqlash muddati (${s.retention.personalDataDays} kun) o‘tgan, ochiq tekshiruv va apellyatsiyalar yo‘q` }]));
      return { ok: true, message: `${targets.length} nafar nomzodning shaxsiy ma'lumotlari anonimlashtirildi. Baholar va audit tarixi saqlanib qoldi.` };
    },
    viewPersonalData(candidateId) {
      const a = actor();
      const cand = stateRef.current.data.candidates.find((c) => c.id === candidateId);
      mutate((st) => appendAudit(st, [{ ...a, ts: now(), action: "PERSONAL_DATA_VIEWED", competitionId: cand?.competitionId, candidateId, reason: "Xizmat zaruriyati" }]));
    },
    upsertCompetition(c) {
      mutate((st) => {
        const exists = st.data.competitions.some((x) => x.id === c.id);
        const next = { ...st, data: { ...st.data, competitions: exists ? st.data.competitions.map((x) => (x.id === c.id ? c : x)) : [...st.data.competitions, c] } };
        if (exists) return next;
        const a = actor();
        return appendAudit(next, [
          { ...a, ts: now(), action: "COMPETITION_CREATED", competitionId: c.id, newValue: `${c.title} (simulyatsiya)` },
          { ...a, ts: now(), action: "CRITERIA_CONFIGURED", competitionId: c.id, field: "Vaznlar", newValue: `Test ${c.weights.test}% / Amaliy ${c.weights.practical}% / Suhbat ${c.weights.interview}%` },
        ]);
      });
    },
    upsertCandidates(cands) {
      mutate((st) => {
        const ids = new Set(cands.map((c) => c.id));
        const added = cands.filter((c) => !st.data.candidates.some((x) => x.id === c.id));
        const next = { ...st, data: { ...st.data, candidates: [...st.data.candidates.filter((c) => !ids.has(c.id)), ...cands] } };
        if (!added.length) return next;
        const a = actor();
        return appendAudit(next, added.map((c) => ({ ...a, ts: now(), action: "CANDIDATE_ADDED" as const, competitionId: c.competitionId, candidateId: c.id })));
      });
    },
    removeCandidate(id) {
      mutate((st) => ({ ...st, data: { ...st.data, candidates: st.data.candidates.filter((c) => c.id !== id) } }));
    },
    removeSimulation(competitionId) {
      mutate((st) => ({
        ...st,
        data: {
          ...st.data,
          competitions: st.data.competitions.filter((c) => c.id !== competitionId),
          candidates: st.data.candidates.filter((c) => c.competitionId !== competitionId),
          declarations: st.data.declarations.filter((d) => d.competitionId !== competitionId),
          cases: st.data.cases.filter((c) => c.competitionId !== competitionId),
        },
      }));
    },
    replaceDeclarations(competitionId, decls) {
      mutate((st) => ({ ...st, data: { ...st.data, declarations: [...st.data.declarations.filter((d) => d.competitionId !== competitionId), ...decls] } }));
    },
    reset() {
      const keep = stateRef.current.sessionUserId;
      if (liveRef.current) return; // the live database is never reset from the UI
      mutate(() => ({ ...initialState(), sessionUserId: keep }));
    },

    async register({ fullName, username, password }) {
      const name = fullName.trim().replace(/\s+/g, " ");
      const login = username.trim().toLowerCase();
      if (name.length < 5 || name.length > 80) return deny("F.I.Sh. 5–80 belgi bo‘lishi kerak.");
      if (!/^[a-z0-9_.-]{3,30}$/.test(login) && !/^[a-z0-9_.+-]{1,40}@[a-z0-9.-]+\.[a-z]{2,}$/.test(login)) return deny("Login 3–30 belgi (lotin harflari, raqamlar, _ . -) yoki e-mail.");
      if (password.length < 6 || password.length > 128) return deny("Parol kamida 6 belgi bo‘lishi kerak.");
      if (login === "superadmin" || stateRef.current.data.users.some((x) => x.username === login)) return deny("Bu login band.");
      const hash = await hashLocalPassword(login, password);
      const u: User = { id: `U-${Date.now().toString(36).toUpperCase()}`, username: login, fullName: name, role: "candidate", active: true, selfRegistered: true, localPasswordHash: hash };
      mutate((st) => appendAudit({ ...st, sessionUserId: u.id, data: { ...st.data, users: [...st.data.users, u] } }, [
        { ts: now(), actorId: u.id, actorName: u.fullName, role: "candidate", action: "USER_REGISTERED", newValue: login },
        { ts: now(), actorId: u.id, actorName: u.fullName, role: "candidate", action: "LOGIN", newValue: "local" },
      ]));
      if (liveRef.current) void (async () => {
        for (let i = 0; i < 20; i++) {
          await new Promise((r) => setTimeout(r, 700));
          const st = await serverLogin(login, password);
          if (st === 200) { void refetch(); return; }
          if (st !== 404 && st !== 0) return;
        }
      })();
      return { ok: true };
    },

    createCompetition(input) {
      if (!canDo("settings:manage")) return deny("Tanlovni faqat administrator e'lon qila oladi.");
      const title = input.title.trim();
      const position = input.position.trim();
      if (title.length < 5 || title.length > 160) return deny("Tanlov nomi 5–160 belgi bo‘lishi kerak.");
      if (position.length < 3 || position.length > 80) return deny("Lavozim 3–80 belgi bo‘lishi kerak.");
      if (!stateRef.current.data.organizations.some((o) => o.id === input.orgId)) return deny("Tashkilotni tanlang.");
      if (!Number.isInteger(input.vacancies) || input.vacancies < 1 || input.vacancies > 50) return deny("Bo‘sh o‘rinlar soni 1–50.");
      if (!Number.isFinite(input.testWeight) || input.testWeight < 10 || input.testWeight > 90) return deny("Test vazni 10–90% oralig‘ida bo‘lishi kerak.");
      const crit = input.interviewCriteria.filter((c) => c.name.trim());
      if (!crit.length || crit.reduce((a, c) => a + c.weight, 0) !== 100) return deny("Suhbat mezonlari vaznlari yig‘indisi 100% bo‘lishi kerak.");
      if (input.committee.length < 1 || new Set(input.committee).size !== input.committee.length) return deny("Komissiya a'zolarini tanlang (takrorlanmasin).");
      const n = stateRef.current.data.competitions.filter((c) => c.live).length + 1;
      const id = `L${String(n).padStart(2, "0")}`;
      const a = actor();
      const ts = now();
      const weights: Weights = { test: input.testWeight, practical: 0, interview: 100 - input.testWeight };
      const comp: Competition = {
        id, code: `HK-2026-${String(n).padStart(3, "0")}`, title, position, orgId: input.orgId, vacancies: input.vacancies,
        stage: "Ariza qabul qilish", createdAt: ts, createdBy: a.actorName, applicationsOpenedAt: ts, weights,
        interviewCriteria: crit.map((c) => ({ name: c.name.trim(), weight: c.weight })), committee: input.committee, finalized: false, overrides: [],
        live: true, testTimeLimitSec: Math.max(60, Math.min(3600, Math.round(input.testTimeLimitSec))),
      };
      mutate((st) => appendAudit({ ...st, data: { ...st.data, competitions: [...st.data.competitions, comp] } }, [
        { ...a, ts, action: "COMPETITION_CREATED", competitionId: id, newValue: `${title} — ${position}` },
        { ...a, ts, action: "CRITERIA_CONFIGURED", competitionId: id, field: "Vaznlar", newValue: `Test ${weights.test}% / Suhbat ${weights.interview}%; suhbat mezonlari: ${comp.interviewCriteria.map((c) => `${c.name} ${c.weight}%`).join(", ")}` },
      ]));
      return { ok: true, id, message: "Tanlov e'lon qilindi. Nomzodlar endi ariza topshira oladi." };
    },

    setCompetitionStage(competitionId, stage) {
      if (!canDo("settings:manage")) return deny();
      const comp = stateRef.current.data.competitions.find((c) => c.id === competitionId);
      if (!comp || !comp.live) return deny("Tanlov topilmadi.");
      if (comp.finalized) return deny("Tanlov yakunlangan.");
      if (comp.stage === stage) return { ok: true };
      const a = actor();
      mutate((st) => appendAudit({ ...st, data: { ...st.data, competitions: st.data.competitions.map((c) => (c.id === competitionId ? { ...c, stage } : c)) } }, [
        { ...a, ts: now(), action: "STAGE_CHANGED", competitionId, oldValue: comp.stage, newValue: stage },
      ]));
      return { ok: true };
    },

    applyToCompetition(competitionId, info) {
      if (!user || !canDo("own_application:view")) return deny("Ariza topshirish uchun nomzod sifatida kiring.");
      const s = stateRef.current;
      const comp = s.data.competitions.find((c) => c.id === competitionId);
      if (!comp || !comp.live) return deny("Tanlov topilmadi.");
      if (comp.finalized || !(comp.stage === "Ariza qabul qilish" || comp.stage === "Test")) return deny("Ushbu tanlovga arizalar qabuli yopilgan.");
      if (s.data.candidates.some((c) => c.competitionId === competitionId && (c.userId === user.id || c.id === user.candidateId))) return deny("Siz bu tanlovga allaqachon ariza topshirgansiz.");
      const year = Math.round(info.birthYear);
      if (!(year >= 1950 && year <= new Date().getFullYear() - 18)) return deny("Tug‘ilgan yilni to‘g‘ri kiriting (kamida 18 yosh).");
      const phone = info.phone.trim();
      if (!/^\+?[0-9 ()-]{7,20}$/.test(phone)) return deny("Telefon raqamini to‘g‘ri kiriting.");
      const maxNo = s.data.candidates.reduce((m, c) => Math.max(m, Number(c.id.replace(/\D/g, "")) || 0), 2000);
      const id = `HK-${Math.max(2001, maxNo + 1)}`;
      const cand: Candidate = { id, competitionId, fullName: user.fullName, birthYear: year, phone, test: null, practical: null, interviews: [], appeals: [], userId: user.id, appliedAt: now() };
      const a = actor();
      mutate((st) => appendAudit({ ...st, data: { ...st.data, candidates: [...st.data.candidates, cand] } }, [
        { ...a, ts: now(), action: "APPLICATION_SUBMITTED", competitionId, candidateId: id, newValue: comp.code },
      ]));
      return { ok: true, candidateId: id, message: "Ariza qabul qilindi. Endi testni topshirishingiz mumkin." };
    },

    startTest(candidateId) {
      const cand = stateRef.current.data.candidates.find((c) => c.id === candidateId && !!user && (c.userId === user.id || c.id === user.candidateId));
      if (!cand || !canDo("own_application:view")) return deny();
      const comp = stateRef.current.data.competitions.find((c) => c.id === cand.competitionId);
      if (!comp?.live) return deny("Bu tanlovda onlayn test nazarda tutilmagan.");
      if (comp.finalized || comp.stage === "Suhbat" || comp.stage === "Yakunlangan") return deny("Test bosqichi yakunlangan.");
      if (cand.testMeta) return cand.testMeta.finishedAt ? deny("Test faqat bir marta topshiriladi.") : { ok: true };
      const a = actor();
      const limit = comp.testTimeLimitSec ?? DEFAULT_TEST_TIME_LIMIT_SEC;
      mutate((st) => appendAudit({ ...st, data: { ...st.data, candidates: st.data.candidates.map((c) => (c.id === candidateId ? { ...c, testMeta: { startedAt: now(), timeLimitSec: limit, total: TEST_QUESTIONS.length } } : c)) } }, [
        { ...a, ts: now(), action: "TEST_STARTED", competitionId: comp.id, candidateId, newValue: `${TEST_QUESTIONS.length} savol, ${Math.round(limit / 60)} daqiqa` },
      ]));
      return { ok: true };
    },

    saveAssessment(name, input) {
      const clean = name.trim().replace(/\s+/g, " ");
      if (clean.length < 2 || clean.length > 80) return deny("Ismni kiriting (2–80 belgi).");
      if (input.essay.length > 5000 || input.interview.some((x) => x.length > 3000)) return deny("Matn juda uzun.");
      const id = `HB-${Date.now().toString(36).toUpperCase()}`;
      const a = actor();
      const ts = now();
      mutate((st) => appendAudit({ ...st, assessments: [{ id, name: clean, createdAt: ts, input }, ...st.assessments] }, [
        { ...a, ...(a.actorId === "anon" ? { actorName: clean, role: "candidate" as const } : {}), ts, action: "ASSESSMENT_SUBMITTED", field: id, newValue: clean },
      ]));
      return { ok: true, id };
    },

    allMethodologies: [DEFAULT_METHODOLOGY, ...state.methodologies],
    activeMethodology: [DEFAULT_METHODOLOGY, ...state.methodologies].find((m) => m.id === state.activeMethodologyId) ?? DEFAULT_METHODOLOGY,

    saveMethodology(m, reason) {
      if (!canDo("methods:manage")) return deny("Metodikani faqat administrator o‘zgartira oladi.");
      if (m.builtIn) return deny("O‘rnatilgan metodikani o‘zgartirib bo‘lmaydi — nusxa oling.");
      if (!m.title.ru.trim() && !m.title.uz.trim()) return deny("Nomini kiriting.");
      if (m.items.length < 3) return deny("Kamida 3 ta savol kerak.");
      if (reason.trim().length < 5) return deny("O‘zgartirish sababini yozing (kamida 5 belgi).");
      const ids = new Set<string>();
      for (const it of m.items) { if (ids.has(it.id)) return deny(`Takroriy savol ID: ${it.id}`); ids.add(it.id); }
      const ts = now();
      const exists = stateRef.current.methodologies.some((x) => x.id === m.id);
      const id = exists ? m.id : `M-${Date.now().toString(36).toUpperCase()}`;
      const saved = { ...m, id, builtIn: false, updatedAt: ts };
      const a = actor();
      mutate((st) => appendAudit({ ...st, methodologies: exists ? st.methodologies.map((x) => (x.id === id ? saved : x)) : [...st.methodologies, saved] }, [
        { ...a, ts, action: "METHOD_SAVED", field: m.title.ru || m.title.uz, newValue: `${m.items.length} savol, ${m.traits.length} shkala${st.activeMethodologyId === id ? " (FAOL)" : ""}`, reason },
      ]));
      return { ok: true, id };
    },
    deleteMethodology(id, reason) {
      if (!canDo("methods:manage")) return deny();
      const m = stateRef.current.methodologies.find((x) => x.id === id);
      if (!m) return deny("Metodika topilmadi.");
      if (stateRef.current.activeMethodologyId === id) return deny("Faol metodikani o‘chirib bo‘lmaydi.");
      if (reason.trim().length < 5) return deny("Sababini yozing.");
      const a = actor();
      mutate((st) => appendAudit({ ...st, methodologies: st.methodologies.filter((x) => x.id !== id) }, [{ ...a, ts: now(), action: "METHOD_DELETED", field: m.title.ru, reason }]));
      return { ok: true };
    },
    setActiveMethodology(id, reason) {
      if (!canDo("methods:manage")) return deny();
      const all = [DEFAULT_METHODOLOGY, ...stateRef.current.methodologies];
      const m = all.find((x) => x.id === id);
      if (!m) return deny("Metodika topilmadi.");
      if (reason.trim().length < 5) return deny("Sababini yozing.");
      const old = all.find((x) => x.id === stateRef.current.activeMethodologyId);
      const a = actor();
      mutate((st) => appendAudit({ ...st, activeMethodologyId: id }, [{ ...a, ts: now(), action: "METHOD_ACTIVATED", field: "Faol metodika", oldValue: old?.title.ru, newValue: m.title.ru, reason }]));
      return { ok: true };
    },
    ackAlert(id) {
      if (!canDo("observer:ack")) return deny("Signalni faqat mustaqil kuzatuvchi (auditor) tasdiqlay oladi.");
      const al = stateRef.current.observerAlerts.find((x) => x.id === id);
      if (!al || al.ackAt) return { ok: true };
      const a = actor();
      const ts = now();
      mutate((st) => appendAudit({ ...st, observerAlerts: st.observerAlerts.map((x) => (x.id === id ? { ...x, ackBy: a.actorName, ackAt: ts } : x)) }, [{ ...a, ts, action: "ALERT_ACKNOWLEDGED", field: id, newValue: al.action }]));
      return { ok: true };
    },

    myEvaluatorId: evaluatorOf(user) ?? null,
    superadmin,
    viewAs,
    setViewAs,
    createSealed({ titleRu, titleUz, questionIds, custom = [] }) {
      if (!canDo("settings:manage")) return deny("Tanlovni faqat administrator e'lon qiladi.");
      if (questionIds.length + custom.length < 3) return deny("Kamida 3 ta savol tanlang.");
      if (!titleRu.trim() && !titleUz.trim()) return deny("Lavozim nomini kiriting.");
      // Live site: the pool is the real committee accounts. The demo keeps its six fictional members.
      const members: Evaluator[] | undefined = live ? stateRef.current.data.users.filter((u) => u.role === "committee" && u.active).map((u) => ({
        id: u.evaluatorId ?? u.id, name: u.fullName, surname: u.fullName.split(" ")[1] ?? "", district: u.district ?? "", employer: u.employer ?? "",
      })) : undefined;
      if (members && !members.length) return deny("Avval Sozlamalarda kamida bitta komissiya a'zosi hisobini yarating.");
      const ts = now();
      const id = `HT-${Date.now().toString(36).toUpperCase()}`;
      // The key is random and stays secret until the draw; only its hash is published now.
      const seed = newSeed();
      const contest: SealedContest = {
        id, createdAt: ts, createdBy: user?.fullName ?? "admin", title: { ru: titleRu.trim() || titleUz, uz: titleUz.trim() || titleRu }, position: { ru: titleRu, uz: titleUz },
        questions: [...QUESTION_BANK.filter((q) => questionIds.includes(q.id)), ...custom], pool: (members ?? POOL).map((e) => e.id), committee: [], drawSeed: seed, drawCommit: commitSeed(seed), commitAt: ts,
        hh: [], candidates: [], seals: [], stage: "open", weights: { test: 40, interview: 60 }, ...(members ? { members } : {}),
      };
      const a = actor();
      mutate((st) => appendAudit({ ...st, sealed: contest }, [{ ...a, ts, action: "COMPETITION_CREATED", field: id, newValue: contest.title.ru, reason: `Qur'a kaliti muhri e'lon qilindi: ${contest.drawCommit}` }]));
      return { ok: true };
    },
    drawSealed() {
      if (!canDo("settings:manage")) return deny("Qur'ani faqat administrator boshlaydi.");
      const c = stateRef.current.sealed;
      if (!c.id) return deny("Avval tanlov e'lon qiling.");
      if (c.committee.length) return deny("Qur'a allaqachon o‘tkazilgan.");
      const ts = now();
      const committee = c.members ? drawCommittee(c.pool, c.drawSeed, Math.min(3, c.pool.length)) : drawCommittee(c.pool, c.drawSeed, 3, ["E01", "E02", "E03"]);
      const a = actor();
      mutate((st) => appendAudit({ ...st, sealed: { ...st.sealed, committee, drawAt: ts } }, [{ ...a, ts, action: "COMMITTEE_DRAWN", field: c.id, newValue: committee.join(", "), reason: `Kalit ochildi: ${c.drawSeed}; sha256 = ${c.drawCommit ?? "—"}` }]));
      return { ok: true };
    },
    importHh(n = 4) {
      if (!canDo("settings:manage")) return deny("Faqat administrator.");
      const c = stateRef.current.sealed;
      if (c.stage === "revealed") return deny("Tanlov yakunlangan.");
      const ts = now();
      const fresh = hhImport(c.id, c.hh?.length ?? 0, n, ts);
      const a = actor();
      mutate((st) => appendAudit({ ...st, sealed: { ...st.sealed, hh: [...(st.sealed.hh ?? []), ...fresh] } }, [
        { ...a, ts, action: "DATA_IMPORTED", field: `${c.id} · hh.uz`, newValue: `${fresh.length} ta ariza` },
        { actorId: "system", actorName: "HALOL KADRLAR (tizim)", role: "system" as const, ts, action: "INVITES_SENT", field: c.id, newValue: `${fresh.length} ta havola: ${fresh.map((x) => `${x.name} (${x.channel})`).join(", ")}`, reason: "Havolani HR emas, tizim yuboradi" },
      ]));
      return { ok: true, count: fresh.length };
    },
    registerSealed({ fullName, district, employer, contact }) {
      const c = stateRef.current.sealed;
      const name = fullName.trim().replace(/\s+/g, " ");
      if (name.split(" ").length < 2 || name.length > 80) return deny("Ism va familiyani kiriting.");
      if (!c.id) return deny("Hozircha ochiq tanlov yo‘q.");
      if (c.stage === "revealed") return deny("Tanlov yakunlangan.");
      if (live && !user) return deny("Avval tizimga kiring.");
      if (live && user && c.candidates.some((x) => x.userId === user.id)) return deny("Siz bu tanlovga allaqachon ariza bergansiz.");
      const code = newApplicationCode(c.id, c.candidates.map((x) => x.code));
      const ts = now();
      const ct = (contact ?? "").trim() || user?.phone || user?.email || "";
      if (ct && !/^\+?[0-9 ()-]{7,20}$/.test(ct) && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(ct)) return deny("Telefon yoki e-mailni to‘g‘ri kiriting.");
      const cand = { code, fullName: name, surname: name.split(" ")[1] ?? "", district: district.trim(), employer: employer.trim(), userId: user?.id, registeredAt: ts, ...(ct ? { contact: ct } : {}) };
      const a = actor();
      mutate((st) => appendAudit({ ...st, sealed: { ...st.sealed, candidates: [...st.sealed.candidates, cand] } }, [{ ...a, ...(a.actorId === "anon" ? { actorName: code, role: "candidate" as const } : {}), ts, action: "APPLICATION_SUBMITTED", field: c.id, newValue: code }]));
      return { ok: true, code };
    },
    submitSealedTest(code, correct, total, durationSec, meta) {
      const cand = stateRef.current.sealed.candidates.find((x) => x.code === code);
      if (!cand) return deny("Kod topilmadi.");
      if (cand.test) return deny("Test faqat bir marta topshiriladi.");
      const score = Math.round((100 * correct) / Math.max(1, total));
      const ts = now();
      const a = actor();
      mutate((st) => appendAudit({ ...st, sealed: { ...st.sealed, candidates: st.sealed.candidates.map((x) => (x.code === code ? { ...x, test: { score, correct, total, durationSec, at: ts, ...meta } } : x)) } }, [{ ...a, ...(a.actorId === "anon" ? { actorName: code, role: "candidate" as const } : {}), ts, action: "TEST_SUBMITTED", field: code, newValue: String(score), reason: `${correct}/${total}, ${durationSec} s (avtomatik)${meta ? `; sahifadan chiqish: ${meta.tabLeaves}; vaqt tugagan savollar: ${meta.timeouts}` : ""}` }]));
      return { ok: true, score };
    },
    sealInterview(code, answers, note) {
      const c = stateRef.current.sealed;
      const eid = evaluatorOf(user);
      if (!eid || !c.committee.includes(eid)) return deny("Siz ushbu tanlov komissiyasiga qur'a bilan tushmagansiz.");
      if (c.stage === "revealed") return deny("Natijalar e'lon qilingan.");
      if (isRecused(c, code, eid)) return deny("Tizim sizni bu kod bo‘yicha manfaatlar to‘qnashuvi sababli chetlatdi.");
      if (answers.length !== c.questions.length || answers.some((x) => !Number.isInteger(x) || x < 1 || x > 5)) return deny("Har bir savolga 1–5 ball qo‘ying.");
      if (c.seals.some((s) => s.code === code && s.evaluatorId === eid)) return deny("Ball allaqachon muhrlangan. O‘zgartirish faqat sabab bilan.");
      const why = (note ?? "").trim().slice(0, 600);
      if (why.length < 10) return deny("Bahoni qisqacha izohlang (kamida 10 belgi): nima uchun shu ball.");
      const ts = now();
      const a = actor();
      // The seal is built from the contest as it is when the change is applied (also after someone else saved first),
      // so parallel seals by different members never break the chain.
      const draft = { code, evaluatorId: eid, answers, ts, note: why };
      const preview = appendSeal(c, draft).seal;
      mutate((st) => {
        if (st.sealed.id !== c.id || st.sealed.seals.some((x) => x.code === code && x.evaluatorId === eid)) return st;
        const { contest, seal } = appendSeal(st.sealed, draft);
        return appendAudit({ ...st, sealed: contest }, [{ ...a, ts, action: "EVALUATION_SUBMITTED", field: `Suhbat ${code} (muhrlandi)`, newValue: `${answers.join("/")} · ${seal.hash.slice(0, 12)}`, reason: why }]);
      });
      return { ok: true, hash: preview.hash };
    },
    changeSeal(code, answers, reason) {
      const c = stateRef.current.sealed;
      const eid = evaluatorOf(user);
      if (!eid || !c.committee.includes(eid)) return deny();
      if (reason.trim().length < 10) return deny("Muhrlangan ballni o‘zgartirish uchun kamida 10 belgidan iborat sabab yozing.");
      const old = [...c.seals].reverse().find((s) => s.code === code && s.evaluatorId === eid);
      if (!old) return deny("Avval ballni muhrlang.");
      if (answers.join() === old.answers.join()) return deny("Ball o‘zgarmadi.");
      if (c.stage === "revealed") return deny("Natijalar e'lon qilingan: endi ballni o‘zgartirib bo‘lmaydi.");
      const sum = (x: number[]) => x.reduce((p, q) => p + q, 0);
      const toPct = (x: number[]) => Math.round((sum(x) / (x.length * 5)) * 100);
      const ts = now();
      const draft = { code, evaluatorId: eid, answers, ts, ...(old.note ? { note: old.note } : {}), change: { reason: reason.trim(), prevSealId: old.id, from: toPct(old.answers), to: toPct(answers) } };
      const preview = appendSeal(c, draft).seal;
      const a = actor();
      mutate((st) => {
        if (st.sealed.id !== c.id) return st;
        const { contest } = appendSeal(st.sealed, draft);
        return appendAudit({ ...st, sealed: contest }, [{ ...a, ts, action: "SCORE_MODIFIED", field: `Suhbat ${code} (muhrdan keyin)`, oldValue: `${toPct(old.answers)}`, newValue: `${toPct(answers)}`, reason: reason.trim() }]);
      });
      return { ok: true, hash: preview.hash };
    },
    declareConflict(code, reason) {
      const c = stateRef.current.sealed;
      const eid = evaluatorOf(user);
      if (!eid || !c.committee.includes(eid)) return deny("Siz ushbu tanlov komissiyasida emassiz.");
      if (!c.candidates.some((x) => x.code === code)) return deny("Kod topilmadi.");
      if (c.stage === "revealed") return deny("Natijalar e'lon qilingan.");
      if (c.seals.some((x) => x.code === code && x.evaluatorId === eid)) return deny("Siz bu kodni allaqachon baholagansiz. To‘qnashuvni kuzatuvchiga yozma xabar qiling.");
      const why = reason.trim().slice(0, 300);
      if (why.length < 5) return deny("Sababni qisqacha yozing (masalan: “qo‘shnim”, “sobiq hamkasbim”).");
      const ts = now();
      const a = actor();
      mutate((st) => (st.sealed.recusals ?? []).some((r) => r.code === code && r.evaluatorId === eid) ? st
        : appendAudit({ ...st, sealed: { ...st.sealed, recusals: [...(st.sealed.recusals ?? []), { code, evaluatorId: eid, reason: why, ts }] } }, [{ ...a, ts, action: "COI_DECLARED", field: `${c.id} · ${code}`, newValue: "O‘zini chetlatdi", reason: why }]));
      return { ok: true };
    },
    appealSealed(code, text) {
      const c = stateRef.current.sealed;
      const cand = c.candidates.find((x) => x.code === code);
      if (!cand) return deny("Ariza topilmadi.");
      if (live && (!user || cand.userId !== user.id)) return deny("Apellyatsiyani faqat ariza egasi beradi.");
      const body = text.trim().slice(0, 1000);
      if (body.length < 10) return deny("Apellyatsiya matnini yozing (kamida 10 belgi).");
      if ((c.appeals ?? []).filter((x) => x.code === code && x.status === "new").length) return deny("Sizning apellyatsiyangiz ko‘rib chiqilmoqda.");
      const ts = now();
      const id = `AP-${Date.now().toString(36).toUpperCase()}`;
      const a = actor();
      mutate((st) => appendAudit({ ...st, sealed: { ...st.sealed, appeals: [...(st.sealed.appeals ?? []), { id, code, text: body, ts, status: "new" }] } }, [{ ...a, actorName: "Nomzod", ts, action: "APPEAL_SUBMITTED", field: code, newValue: body.slice(0, 300), reason: id }]));
      return { ok: true };
    },
    answerSealedAppeal(id, answer) {
      if (!(role === "auditor" || superadmin)) return deny("Apellyatsiyaga mustaqil kuzatuvchi javob beradi.");
      const ap = (stateRef.current.sealed.appeals ?? []).find((x) => x.id === id);
      if (!ap) return deny("Apellyatsiya topilmadi.");
      const body = answer.trim().slice(0, 1000);
      if (body.length < 10) return deny("Javobni yozing (kamida 10 belgi).");
      const ts = now();
      const a = actor();
      mutate((st) => appendAudit({ ...st, sealed: { ...st.sealed, appeals: (st.sealed.appeals ?? []).map((x) => (x.id === id ? { ...x, status: "answered" as const, answer: body, answeredBy: a.actorName, answeredAt: ts } : x)) } }, [{ ...a, ts, action: "APPEAL_UPDATED", field: `${ap.code} · ${id}`, newValue: "Javob berildi", reason: body.slice(0, 300) }]));
      return { ok: true };
    },
    scheduleInterview(code, atIso, link) {
      const c = stateRef.current.sealed;
      const eid = evaluatorOf(user);
      if (!(canDo("settings:manage") || (eid && c.committee.includes(eid)))) return deny("Vaqtni komissiya a'zosi yoki administrator belgilaydi.");
      const cand = c.candidates.find((x) => x.code === code);
      if (!cand) return deny("Kod topilmadi.");
      if (c.stage === "revealed") return deny("Tanlov yakunlangan.");
      const at = new Date(atIso);
      if (Number.isNaN(at.getTime())) return deny("Sana va vaqtni tanlang.");
      if (at.getTime() < Date.now() - 5 * 60000) return deny("O‘tib ketgan vaqtni tanlab bo‘lmaydi.");
      const own = (link ?? "").trim();
      if (own && !/^https:\/\/\S+$/.test(own)) return deny("Havola https:// bilan boshlanishi kerak.");
      const ts = now();
      const meet = own || cand.interview?.link || newMeetingLink(c.id);
      const a = actor();
      mutate((st) => appendAudit({ ...st, sealed: { ...st.sealed, candidates: st.sealed.candidates.map((x) => (x.code === code ? { ...x, interview: { at: at.toISOString(), link: meet, by: a.actorName, setAt: ts } } : x)) } }, [
        { ...a, ts, action: "INTERVIEW_SCHEDULED", field: `${c.id} · ${code}`, oldValue: cand.interview?.at, newValue: at.toISOString() },
      ]));
      return { ok: true, message: "Suhbat vaqti belgilandi." };
    },
    updateProfile({ fullName, phone, email }) {
      if (!user) return deny("Avval tizimga kiring.");
      const name = fullName.trim().replace(/\s+/g, " ");
      const ph = phone.trim();
      const em = email.trim().toLowerCase();
      if (name.length < 5 || name.length > 80) return deny("F.I.Sh. 5–80 belgi bo‘lishi kerak.");
      if (ph && !/^\+?[0-9 ()-]{7,20}$/.test(ph)) return deny("Telefon raqamini to‘g‘ri kiriting.");
      if (em && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) return deny("E-mailni to‘g‘ri kiriting.");
      const contact = ph || em || undefined;
      const changed = [name !== user.fullName && "F.I.Sh.", ph !== (user.phone ?? "") && "telefon", em !== (user.email ?? "") && "e-mail"].filter(Boolean).join(", ");
      if (!changed) return { ok: true, message: "O‘zgarish yo‘q." };
      const a = actor();
      const uid = user.id;
      mutate((st) => appendAudit({
        ...st,
        data: {
          ...st.data,
          users: st.data.users.map((u) => (u.id === uid ? { ...u, fullName: name, phone: ph || undefined, email: em || undefined } : u)),
          candidates: st.data.candidates.map((c) => (c.userId === uid ? { ...c, fullName: name, phone: ph || c.phone } : c)),
        },
        // the candidate's applications in the sealed contest follow the profile (name stays hidden from the committee)
        sealed: { ...st.sealed, candidates: st.sealed.candidates.map((c) => (c.userId === uid ? { ...c, fullName: name, surname: name.split(" ")[1] ?? "", ...(contact ? { contact } : {}) } : c)) },
      }, [{ ...a, actorName: name, ts: now(), action: "PROFILE_UPDATED", field: user.username, newValue: changed }]));
      return { ok: true, message: "Saqlandi." };
    },
    async changePassword(oldPassword, newPassword) {
      if (!user) return deny("Avval tizimga kiring.");
      if (!user.selfRegistered) return deny("Demo hisoblarning paroli o‘zgartirilmaydi.");
      if (newPassword.length < 6 || newPassword.length > 128) return deny("Yangi parol kamida 6 belgi bo‘lishi kerak.");
      if (liveRef.current ? (await serverLogin(user.username, oldPassword, true)) !== 200 : user.localPasswordHash !== (await hashLocalPassword(user.username, oldPassword))) return deny("Joriy parol noto‘g‘ri.");
      const hash = await hashLocalPassword(user.username, newPassword);
      const a = actor();
      const uid = user.id;
      mutate((st) => appendAudit({ ...st, data: { ...st.data, users: st.data.users.map((u) => (u.id === uid ? { ...u, localPasswordHash: hash } : u)) } }, [{ ...a, ts: now(), action: "PROFILE_UPDATED", field: user.username, newValue: "parol" }]));
      return { ok: true, message: "Parol o‘zgartirildi." };
    },
    markInviteSent(code, via) {
      if (!canDo("settings:manage")) return deny("Faqat administrator.");
      const c = stateRef.current.sealed;
      const cand = c.candidates.find((x) => x.code === code);
      if (!cand?.interview) return deny("Avval suhbat vaqtini belgilang.");
      const ts = now();
      const a = actor();
      mutate((st) => appendAudit({ ...st, sealed: { ...st.sealed, candidates: st.sealed.candidates.map((x) => (x.code === code && x.interview ? { ...x, interview: { ...x.interview, sentAt: ts, sentVia: via } } : x)) } }, [
        { ...a, ts, action: "INVITES_SENT", field: `${c.id} · ${code}`, newValue: `Suhbatga taklif (${via})` },
      ]));
      return { ok: true };
    },
    revealSealed() {
      if (!canDo("settings:manage")) return deny("Ismlarni faqat administrator ochadi.");
      const c = stateRef.current.sealed;
      const missing = c.candidates.filter((cand) => c.committee.filter((e) => !isRecused(c, cand.code, e)).some((e) => !c.seals.some((s) => s.code === cand.code && s.evaluatorId === e)));
      if (!c.committee.length) return deny("Avval qur'a o‘tkazing: komissiya hali tuzilmagan.");
      if (!c.candidates.length || c.candidates.some((cand) => !c.seals.some((s) => s.code === cand.code))) return deny("Ismlarni ochib bo‘lmaydi: hali hech kim baholanmagan.");
      if (missing.length) return deny(`Hali muhrlanmagan baholar bor: ${missing.map((m) => m.code).join(", ")}`);
      const ts = now();
      const a = actor();
      mutate((st) => appendAudit({ ...st, sealed: { ...st.sealed, stage: "revealed", revealedAt: ts } }, [{ ...a, ts, action: "EVALUATIONS_FINALIZED", field: c.id, newValue: "Ismlar ochildi", reason: `Zanjir izi: ${c.seals[c.seals.length - 1]?.hash.slice(0, 16) ?? "—"}` }]));
      return { ok: true };
    },
    resetSealed() { if (!liveRef.current) mutate((st) => ({ ...st, sealed: demoContest() })); },
    live,
    async createUser({ role: newRole, fullName, login, password, district, employer, phone, email }) {
      if (!canDo("settings:manage")) return deny();
      if (newRole === "admin" && !superadmin) return deny("Administratorni faqat superadministrator yaratadi.");
      const name = fullName.trim().replace(/\s+/g, " ");
      const lg = login.trim().toLowerCase();
      if (name.length < 5 || name.length > 80) return deny("F.I.Sh. 5–80 belgi bo‘lishi kerak.");
      if (!/^[a-z0-9_.-]{3,30}$/.test(lg) && !/^[a-z0-9_.+-]{1,40}@[a-z0-9.-]+\.[a-z]{2,}$/.test(lg)) return deny("Login 3–30 belgi (lotin harflari, raqamlar, _ . -) yoki e-mail.");
      if (password.length < 6 || password.length > 128) return deny("Parol kamida 6 belgi bo‘lishi kerak.");
      if (lg === "superadmin" || stateRef.current.data.users.some((x) => x.username === lg)) return deny("Bu login band.");
      const hash = await hashLocalPassword(lg, password);
      const id = `U-${Date.now().toString(36).toUpperCase()}${Math.floor(Math.random() * 1296).toString(36).toUpperCase()}`;
      const u: User = {
        id, username: lg, fullName: name, role: newRole, active: true, selfRegistered: true, localPasswordHash: hash,
        ...(newRole === "committee" ? { evaluatorId: id, district: district?.trim() || undefined, employer: employer?.trim() || undefined } : {}),
        ...(phone?.trim() ? { phone: phone.trim() } : {}), ...(email?.trim() ? { email: email.trim().toLowerCase() } : {}),
      };
      const a = actor();
      mutate((st) => appendAudit({ ...st, data: { ...st.data, users: [...st.data.users, u] } }, [{ ...a, ts: now(), action: "ROLE_CHANGED", field: name, oldValue: "—", newValue: newRole, reason: `Yangi hisob: ${lg}` }]));
      return { ok: true, message: "Hisob yaratildi." };
    },
    async resetUserPassword(userId, password) {
      if (!canDo("settings:manage")) return deny();
      const u = stateRef.current.data.users.find((x) => x.id === userId);
      if (!u || u.id === SUPERADMIN_ID) return deny();
      if (u.role === "admin" && !superadmin) return deny("Administrator parolini faqat superadministrator o‘zgartiradi.");
      if (password.length < 6 || password.length > 128) return deny("Parol kamida 6 belgi bo‘lishi kerak.");
      const hash = await hashLocalPassword(u.username, password);
      const a = actor();
      mutate((st) => appendAudit({ ...st, data: { ...st.data, users: st.data.users.map((x) => (x.id === userId ? { ...x, selfRegistered: true, localPasswordHash: hash } : x)) } }, [{ ...a, ts: now(), action: "PROFILE_UPDATED", field: u.username, newValue: "parol (administrator)" }]));
      return { ok: true, message: "Yangi parol o‘rnatildi." };
    },

    importCompetition(draft) {
      if (!canDo("cases:manage") && !canDo("settings:manage")) return deny();
      if (!draft.rows.length) return deny("Kamida bitta nomzod qatori kerak.");
      if (draft.rows.length > 200) return deny("200 tadan ko‘p qator bo‘lmasin.");
      const n = stateRef.current.data.competitions.filter((c) => c.source === "argos").length + 1;
      const id = `A${String(n).padStart(2, "0")}`;
      const a = actor();
      const ts = now();
      const { comp, candidates, declarations } = buildImported(draft, id, n, ts, a.actorName);
      mutate((st) => appendAudit({ ...st, data: { ...st.data, competitions: [...st.data.competitions, comp], candidates: [...st.data.candidates, ...candidates], declarations: [...st.data.declarations, ...declarations] } }, [
        { ...a, ts, action: "DATA_IMPORTED", competitionId: id, newValue: `${comp.title}: ${candidates.length} nomzod`, reason: "ARGOS eksporti (demo)" },
        ...candidates.map((c) => ({ ...a, ts, action: "DATA_IMPORTED" as const, competitionId: id, candidateId: c.id, newValue: `test ${c.test}; suhbat ${c.interviews.map((i) => i.score).join("/")}` })),
      ]));
      return { ok: true, id };
    },

    submitTest(candidateId, answers, tabSwitches, timedOut) {
      const cand = stateRef.current.data.candidates.find((c) => c.id === candidateId && !!user && (c.userId === user.id || c.id === user.candidateId));
      if (!cand || !canDo("own_application:view")) return deny();
      const m = cand.testMeta;
      if (!m) return deny("Test boshlanmagan.");
      if (m.finishedAt) return deny("Test allaqachon topshirilgan.");
      const finished = new Date();
      const durationSec = Math.min(m.timeLimitSec, Math.max(1, Math.round((finished.getTime() - new Date(m.startedAt).getTime()) / 1000)));
      const { correct, total, score } = scoreTest(answers);
      const a = actor();
      const meta = { ...m, finishedAt: finished.toISOString(), durationSec, answers, correct, total, tabSwitches: Math.max(0, Math.round(tabSwitches)), timedOut };
      mutate((st) => appendAudit({ ...st, data: { ...st.data, candidates: st.data.candidates.map((c) => (c.id === candidateId ? { ...c, test: score, testMeta: meta } : c)) } }, [
        { ...a, ts: meta.finishedAt, action: "TEST_SUBMITTED", competitionId: cand.competitionId, candidateId, field: "Yozma test", newValue: String(score), reason: `${correct}/${total} to‘g‘ri; ${durationSec} soniya; oynadan chiqish: ${meta.tabSwitches}${timedOut ? "; vaqt tugadi" : ""}` },
      ]));
      return { ok: true, score, message: `Test topshirildi: ${score} ball.` };
    },
  };

  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}

export function useStore() {
  const s = useContext(Ctx);
  if (!s) throw new Error("StoreProvider missing");
  return s;
}
