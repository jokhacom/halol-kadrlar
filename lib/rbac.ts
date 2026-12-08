import type { Role } from "./types";

export type Permission =
  | "dashboard:view" | "competitions:view" | "competitions:view_all" | "candidates:view" | "candidates:pii"
  | "risk:view" | "risk:configure" | "cases:view" | "cases:manage" | "audit:view" | "audit:view_all"
  | "access_logs:view" | "reports:view" | "settings:manage" | "evaluate" | "coi:declare"
  | "own_application:view" | "appeal:submit" | "appeal:review" | "simulator:use" | "assessments:view"
  | "methods:manage" | "observer:view" | "observer:ack" | "sealed:view" | "profile:edit";

export const ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  candidate: ["profile:edit", "own_application:view", "appeal:submit", "simulator:use", "sealed:view"],
  committee: ["profile:edit", "assessments:view", "competitions:view", "evaluate", "coi:declare", "audit:view", "simulator:use", "sealed:view"],
  auditor: [
    "assessments:view", "dashboard:view", "competitions:view", "competitions:view_all", "candidates:view", "risk:view", "cases:view",
    "cases:manage", "audit:view", "audit:view_all", "reports:view", "simulator:use", "observer:view", "observer:ack", "sealed:view", "profile:edit",
  ],
  admin: [
    "assessments:view", "dashboard:view", "competitions:view", "competitions:view_all", "candidates:view", "candidates:pii", "risk:view",
    "risk:configure", "cases:view", "audit:view", "audit:view_all", "access_logs:view", "reports:view",
    "settings:manage", "appeal:review", "simulator:use", "methods:manage", "observer:view", "sealed:view", "profile:edit",
  ],
};

export const ROLE_LABEL: Record<Role, string> = {
  candidate: "Nomzod",
  committee: "Tanlov komissiyasi",
  auditor: "Auditor",
  admin: "Administrator",
};

export const can = (role: Role | undefined | null, p: Permission) => !!role && ROLE_PERMISSIONS[role].includes(p);

export const ROUTE_PERMISSION: Record<string, Permission> = {
  "/dashboard": "dashboard:view",
  "/tanlovlar": "competitions:view",
  "/nomzodlar": "candidates:view",
  "/xavf-tahlili": "risk:view",
  "/tekshiruv": "cases:view",
  "/simulyator": "simulator:use",
  "/shaffoflik": "audit:view",
  "/hisobotlar": "reports:view",
  "/sozlamalar": "settings:manage",
  "/baholash": "evaluate",
  "/mening-arizalarim": "own_application:view",
  "/test": "own_application:view",
  "/baholar": "assessments:view",
  "/konstruktor": "methods:manage",
  "/kuzatuv": "observer:view",
  "/tanlov": "sealed:view",
  "/profil": "profile:edit",
};

export function homeFor(role: Role): string {
  return { candidate: "/tanlov?s=2", committee: "/tanlov?s=3", auditor: "/tanlov?s=5", admin: "/tanlov?s=1" }[role];
}

/** Data minimisation: pseudonymise a name for roles that don't need identity. */
export function maskName(name: string): string {
  return name.split(" ").map((p) => (p ? p[0] + "•".repeat(Math.max(2, p.length - 1)) : p)).join(" ");
}
