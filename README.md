# HALOL KADRLAR

**adolatli tanlov, shaffof baholash va korrupsiya xavfini erta aniqlash.**

AI-assisted (rule-based, explainable) anti-corruption monitoring platform for public-sector recruitment. Student innovation prototype.

> Demo ma'lumotlar — haqiqiy davlat statistikasi emas. All people and organizations are fictional. The prototype is not certified and is not connected to any government system. Risk thresholds are prototype values, not official regulatory standards.

## Run

```bash
npm install
npm run build && npm start        # server mode: http://localhost:3000 (API + server-side auth/RBAC)
npm run dev                       # development
npm test                          # risk engine + demo data + audit-chain tests
npm run preview:build             # single-file demo build -> dist-preview/index.html (hash routing, no server)
npm run export                    # static Next.js export (demo mode, no API) -> out/
```

Demo accounts (password `Demo2026!`): `auditor`, `komissiya`, `nomzod`, `admin`.

## What's inside

| Area | Where |
|---|---|
| Risk engine (5 configurable rules R1–R5, 0–100 score, confidence, limitations, recommendation) | `lib/risk.ts` |
| Scoring & ranking | `lib/scoring.ts` |
| Fictional dataset: 8 orgs, 25 competitions, 200 candidates, 15 evaluators, 20 alerts, 8 cases | `lib/data.ts` |
| Hash-chained append-only audit log + verification | `lib/data.ts` (`chainAudit`, `verifyChain`) |
| RBAC permission matrix (shared by UI and API) | `lib/rbac.ts` |
| Client state (demo mode, localStorage) | `lib/store.tsx` |
| Server: scrypt passwords, HMAC-signed httpOnly session, login rate limit, access logs | `lib/server/*` |
| API routes (Zod-validated, permission-checked) | `app/api/**` |
| PostgreSQL schema (Prisma) | `prisma/schema.prisma` |
| Pages | `components/pages/*` (Next routes in `app/(app)/*`) |
| i18n: Uzbek Latin (default), Uzbek Cyrillic (auto-transliteration), Russian | `lib/i18n.tsx` |

### Modes
* **Server mode** (`npm start`): login is verified by `/api/auth/login`; API routes enforce RBAC on the server. UI data is kept in the browser for the demo; the API serves the same seeded dataset from an in-memory store.
* **Demo mode** (static preview): everything runs in the browser with clearly labeled demo data.
* **PostgreSQL**: `prisma/schema.prisma` mirrors all entities. Set `DATABASE_URL`, run `npx prisma db push`, and replace `lib/server/db.ts` with a Prisma repository. (Not wired in this prototype.)

### Principles
Risk scores are never proof of corruption; the system never accuses, rejects or disqualifies anyone automatically. Conflicts of interest are detected only from declarations or authorized registries, never inferred from surnames, ethnicity or appearance. No machine-learning model is claimed.
