export type Role = "candidate" | "committee" | "auditor" | "admin";

export type Stage = "Ariza qabul qilish" | "Test" | "Amaliy topshiriq" | "Suhbat" | "Yakunlangan";

export interface Organization {
  id: string;
  name: string;
  type: string;
  region: string;
}

export interface Evaluator {
  id: string;
  fullName: string;
  orgId: string;
  position: string;
}

export interface InterviewCriterion {
  name: string;
  weight: number;
}

export interface Weights {
  test: number;
  practical: number;
  interview: number;
}

export interface RankingOverride {
  candidateId: string;
  fromRank: number;
  toRank: number;
  by: string;
  reason?: string;
  ts: string;
}

export interface Competition {
  id: string;
  code: string;
  title: string;
  orgId: string;
  position: string;
  vacancies: number;
  stage: Stage;
  createdAt: string;
  createdBy: string;
  applicationsOpenedAt: string;
  weights: Weights;
  interviewCriteria: InterviewCriterion[];
  committee: string[];
  finalized: boolean;
  finalizedAt?: string;
  overrides: RankingOverride[];
  simulated?: boolean;
  /** Created live through the UI (admin "Yangi tanlov"): candidates apply and take the built-in test. */
  live?: boolean;
  testTimeLimitSec?: number;
  /** Data imported from an external recruitment system (e.g. ARGOS vacancy portal export, demo). */
  source?: "argos";
}

export interface Interview {
  evaluatorId: string;
  score: number;
  criteriaScores?: number[];
  comment: string;
  submittedAt: string;
}

export type AppealStatus = "Yuborildi" | "Ko‘rib chiqilmoqda" | "Qanoatlantirildi" | "Rad etildi";

export interface Appeal {
  id: string;
  submittedAt: string;
  text: string;
  status: AppealStatus;
  response?: string;
}

export interface Candidate {
  id: string;
  competitionId: string;
  fullName: string;
  birthYear: number;
  phone: string;
  test: number | null;
  practical: number | null;
  interviews: Interview[];
  appeals: Appeal[];
  anonymized?: boolean;
  /** Owner account for applications submitted through the UI. */
  userId?: string;
  appliedAt?: string;
  testMeta?: TestMeta;
}

export interface TestMeta {
  startedAt: string;
  finishedAt?: string;
  durationSec?: number;
  timeLimitSec: number;
  answers?: (number | null)[];
  correct?: number;
  total: number;
  tabSwitches?: number;
  timedOut?: boolean;
}

export interface COIDeclaration {
  id: string;
  evaluatorId: string;
  competitionId: string;
  candidateId?: string;
  relation: string;
  description: string;
  declaredAt: string;
  recused: boolean;
  source: "self" | "registry";
}

export type AuditAction =
  | "COMPETITION_CREATED"
  | "CRITERIA_CONFIGURED"
  | "CRITERIA_MODIFIED"
  | "CANDIDATE_ADDED"
  | "EVALUATION_SUBMITTED"
  | "SCORE_MODIFIED"
  | "EVALUATIONS_FINALIZED"
  | "RANKING_OVERRIDE"
  | "COI_DECLARED"
  | "CASE_CREATED"
  | "CASE_STATUS_CHANGED"
  | "CASE_NOTE_ADDED"
  | "EXPLANATION_REQUESTED"
  | "APPEAL_SUBMITTED"
  | "APPEAL_UPDATED"
  | "ROLE_CHANGED"
  | "TEMPLATE_UPDATED"
  | "RULES_UPDATED"
  | "DATA_ANONYMIZED"
  | "PERSONAL_DATA_VIEWED"
  | "LOGIN"
  | "USER_REGISTERED"
  | "APPLICATION_SUBMITTED"
  | "TEST_STARTED"
  | "TEST_SUBMITTED"
  | "STAGE_CHANGED"
  | "DATA_IMPORTED"
  | "ASSESSMENT_SUBMITTED"
  | "METHOD_SAVED"
  | "METHOD_ACTIVATED"
  | "METHOD_DELETED"
  | "MANUAL_EDIT_BLOCKED"
  | "ALERT_ACKNOWLEDGED"
  | "COMMITTEE_DRAWN"
  | "INVITES_SENT"
  | "INTERVIEW_SCHEDULED"
  | "PROFILE_UPDATED";

export interface AuditEntry {
  id: string;
  seq: number;
  ts: string;
  actorId: string;
  actorName: string;
  role: Role | "system";
  action: AuditAction;
  competitionId?: string;
  candidateId?: string;
  caseId?: string;
  field?: string;
  oldValue?: string;
  newValue?: string;
  reason?: string;
  approvedBy?: string;
  afterFinalization?: boolean;
  prevHash: string;
  hash: string;
}

export interface AccessLog {
  id: string;
  ts: string;
  userId: string;
  role: Role;
  resource: string;
  allowed: boolean;
}

export type CaseStatus =
  | "Yangi"
  | "Tekshirilmoqda"
  | "Izoh so‘ralgan"
  | "Xavf tasdiqlanmadi"
  | "Qo‘shimcha tekshiruvga yuborildi"
  | "Yakunlandi";

export const CASE_STATUSES: CaseStatus[] = [
  "Yangi",
  "Tekshirilmoqda",
  "Izoh so‘ralgan",
  "Xavf tasdiqlanmadi",
  "Qo‘shimcha tekshiruvga yuborildi",
  "Yakunlandi",
];

export interface CaseNote {
  id: string;
  ts: string;
  author: string;
  text: string;
  kind: "note" | "explanation_request" | "status" | "outcome";
}

export interface InvestigationCase {
  id: string;
  alertKey: string;
  competitionId: string;
  createdAt: string;
  category: string;
  assignedAuditor: string;
  status: CaseStatus;
  notes: CaseNote[];
  outcome?: string;
}

export interface User {
  id: string;
  username: string;
  fullName: string;
  role: Role;
  orgId?: string;
  candidateId?: string;
  evaluatorId?: string;
  active: boolean;
  /** Self-registered demo accounts live only in this browser; SHA-256 of the password. */
  selfRegistered?: boolean;
  localPasswordHash?: string;
  /** contact details the user keeps in their own profile */
  phone?: string;
  email?: string;
  /** committee accounts: used by the automatic conflict-of-interest check */
  district?: string;
  employer?: string;
}
