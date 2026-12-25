# CodeRev — Implementation Plan (Phases 1–11)

**Branch Strategy:** All development and migrations run on feature/development branches and a Neon development branch (`staging`), never directly on `main` or Production without explicit approval.

---

## Dependency Graph

1. **Theme Preview Approval (Immediate):** Complete semantic `Classic` / `Amber` theme rollout across remaining pages once preview screenshots are approved.
2. **Phase 1 (Auth & OTP Hardening)** + **Phase 2 (Execution Reliability & Security Docs)** → **P0 Foundation**
3. **Phase 3 (Mistake Diagnosis)** → feeds **Phase 4 (Revision Deck & Spaced Repetition)**
4. **Phase 5 (Routes, Privacy & Service Limits)** + **Phase 6 (Dashboard & Submission UX)** → depends on Phases 1–4
5. **Phase 7 (Visualizers & Onboarding)** + **Phase 8 (Mobile & Accessibility)** → P1 Experience
6. **Phase 9 (Shareable Reports & Topic SEO)** + **Phase 10 (Communities, Weekly Challenges, Content, Referrals)** → P2 Growth
7. **Phase 11 (Performance, Observability & Full Regression)** → Final verification & documentation deliverables

---

## Phase Breakdown, Affected Files & Acceptance Criteria

### Phase 1: Authentication & Account Reliability (P0)
- **Changes:**
  - Add `attempts Int @default(0)` to `EmailVerification` (Prisma migration on Neon `staging`) and enforce max 5 wrong OTP attempts before invalidating the challenge.
  - Upgrade `GET /api/dashboard/stats` and `GET /api/revision` to `requireUser` for `tokenVersion` checks.
  - Document Resend verified domain setup (`RESEND_FROM_EMAIL`) for enabling `NEXT_PUBLIC_ENABLE_EMAIL_OTP=true`.
- **Affected Files:** `prisma/schema.prisma`, `prisma/migrations/*`, `app/api/auth/verify-code/route.ts`, `app/api/auth/reset-password/route.ts`, `app/api/dashboard/stats/route.ts`, `app/api/revision/route.ts`.
- **Tests:** Integration tests for OTP expiry, 5-attempt lockout, single-use replay rejection, and non-enumeration responses.

### Phase 2: Code Execution Reliability & Sandbox Security (P0)
- **Changes:**
  - Standardize internal/API verdict mapping (`ACCEPTED`, `WRONG_ANSWER`, `COMPILATION_ERROR`, `RUNTIME_ERROR`, `TIME_LIMIT_EXCEEDED`, `MEMORY_LIMIT_EXCEEDED`, `INTERNAL_ERROR`) while keeping UI labels clear.
  - Author `docs/EXECUTION_SECURITY.md` detailing OnlineCompiler.io / Piston trust boundaries, CPU/memory/timeout limits, and operational risks.
- **Affected Files:** `lib/types.ts`, `lib/piston.ts`, `app/api/execute/route.ts`, `app/api/submissions/route.ts`, `docs/EXECUTION_SECURITY.md`.
- **Tests:** 5-language regression suite (`python`, `cpp`, `javascript`, `java`, `go`) including CE, RE, WA, and TLE cases.

### Phase 3: Evidence-Based Mistake Diagnosis (P0)
- **Changes:**
  - Extend `lib/revisionLearning.ts` and `POST /api/submissions` to produce structured diagnoses (`category`, `confidence: 'CONFIRMED' | 'LIKELY' | 'INSUFFICIENT_EVIDENCE'`, `explanation`, `evidence`, `suspectedLocation`, `suggestedConcept`, `recommendedProblem`).
  - Add optional schema-validated AI enrichment with deterministic fallback when AI is unavailable.
- **Affected Files:** `lib/revisionLearning.ts`, `app/api/submissions/route.ts`, `prisma/schema.prisma` (`SubmissionDiagnosis` or structured fields).
- **Tests:** Unit tests with known buggy submissions across all 4 categories (`EDGE_CASE`, `COMPLEXITY`, `WRONG_PATTERN`, `IMPLEMENTATION`).

### Phase 4: Revision Deck & Spaced Repetition (P0)
- **Changes:**
  - Support `AGAIN`, `HARD`, `GOOD`, `EASY` review ratings, personal `notes` editing (`PATCH /api/revision`), `RevisionReview` history, and snapshot fields (`problemTitle`, `problemSlug`) so deleted problems preserve card history.
  - Expose `dueToday`, `overdue`, `upcoming`, `mastered`, and `reviewStreak` stats.
- **Affected Files:** `prisma/schema.prisma`, `lib/revisionSchedule.ts`, `app/api/revision/route.ts`, `app/revision/page.tsx`.
- **Tests:** Spaced-repetition persistence, note editing, user isolation, and due-date calculation tests.

### Phase 5: Routes, Runtime Reliability, Privacy & Limits (P0)
- **Changes:**
  - Audit all routes for 404/error/empty states and align `app/privacy/page.tsx` and `app/terms/page.tsx` with actual execution/AI/quota/retention behavior.
- **Affected Files:** `app/privacy/page.tsx`, `app/terms/page.tsx`, `app/not-found.tsx`.

### Phase 6: Personalized Dashboard & Submission Result UX (P1)
- **Changes:**
  - Elevate Mistake Analysis panel in `components/editor/EditorWorkspace.tsx` (status, pass/fail counts, category, confidence, evidence, how to improve, next actions).
  - Enhance `app/dashboard/page.tsx` with `Continue Learning`, 12-topic weakness analysis, overdue/upcoming revision counts, and real improvement analytics.

### Phase 7: Algorithm Visualizers & Guided Onboarding (P1)
- **Changes:**
  - Audit visualizers for pseudocode, complexity, common mistakes, and practice links; add unit tests for DP, binary search, graph traversal, sorting, and sliding window transitions.
  - Add optional skippable onboarding flow (`UserPreference` model) for goal, primary language, and daily target.

### Phase 8: Mobile Responsiveness & Accessibility (P1)
- **Changes:**
  - Audit all key pages at `320px`, `375px`, `390px`, `430px`, `768px`, `1024px`, `1280px`, `1440px` and verify WCAG AA contrast, keyboard navigation, and reduced-motion compliance.

### Phase 9: Shareable Progress Reports & Topic SEO (P2)
- **Changes:**
  - Add opt-in revocable `ShareableReport` links (`/share/[token]`) with zero private PII/code exposure.
  - Add indexable `/topics/[slug]` pages (`binary-search`, `sliding-window`, `dynamic-programming`, `graphs`, `trees`, `two-pointers`, `arrays`) with canonical URLs, breadcrumbs, FAQs, and `sitemap.xml` entries.

### Phase 10: Communities, Weekly Challenges, Content & Referrals (P2)
- **Changes:**
  - Lightweight university/study communities, timezone-aware weekly challenges, public `/learn/[slug]` DSA guides, and abuse-guarded referral codes.

### Phase 11: Performance, Observability & Final Deliverables (P2)
- **Changes:**
  - Author `docs/PRODUCTION_CHECKLIST.md`, `docs/TESTING_REPORT.md`, `docs/ENVIRONMENT_VARIABLES.md`, and `docs/DEPLOYMENT_GUIDE.md`.
  - Run full unit, integration, security, and Playwright E2E regression suites (`SCENARIO A–E`).

---

## Risks & Mitigations
- **Resend Domain Verification:** External OTP emails remain gated behind `NEXT_PUBLIC_ENABLE_EMAIL_OTP=false` until a custom domain is verified in Resend.
- **Neon Production Safety:** All Prisma migrations must target the Neon development branch (`staging`) first and never run against `main` without approval.
- **AI Key Availability:** Local dev/test environments without `GEMINI_API_KEY` must gracefully fall back to deterministic evidence-based diagnoses without fabricating AI output.
