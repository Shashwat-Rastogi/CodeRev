# CodeRev — Phase 0 Product & Technical Audit

**Audit Date:** 2026-12-25  
**Repository:** `Shashwat-Rastogi/CodeRev`  
**Production URL:** https://coderev-ten.vercel.app  
**Stack:** Next.js 16.5.3 (App Router), React 18.3.1, TypeScript, Tailwind CSS 3.4, Prisma 5.22, PostgreSQL (Neon), Upstash Redis, Sentry (`@sentry/nextjs`), Monaco Editor, Recharts, Capacitor 8 (out of scope for web launch).

---

## 1. Executive Summary & Core Loop Assessment

CodeRev's core differentiation is: **"Your mistakes are your next curriculum."**  
(`Problem → Submission → Diagnosis → Revision Card → Scheduled Review → Retry → Improvement Analytics`)

The repository already has a working Next.js App Router codebase, PostgreSQL schema with 4 Prisma migrations, 623 seeded problems, 5-language execution via OnlineCompiler.io (Judge0-compatible) with Piston fallback, spaced-repetition `RevisionCard` persistence, GitHub/Google OAuth + email/password auth, Upstash Redis rate limiting & daily quotas, Sentry error monitoring, Playwright E2E tests, and a dual-theme prototype (`Classic` + `Amber`) on branch `feat/theme-switcher`.

However, several **P0/P1/P2 gaps** remain between the current state and the full Master Product Transformation target:

| Feature | Current status | Problems | Priority |
|---|---|---|---|
| Signup/login | Verified | Email/password login, GitHub OAuth, Google OAuth, `tokenVersion` revocation, and account deletion work (`test-auth-and-admin`, `signup.spec.ts`). `NEXT_PUBLIC_ENABLE_EMAIL_OTP` is currently disabled in production because Resend lacks a verified custom domain. | P0 |
| OTP | Partial | `EmailVerification` stores HMAC-SHA256 hashed 6-digit OTPs with expiry (`send-code`, `verify-code`, `reset-password`). However, OTP brute-force **per-code attempt counters** are not tracked on the `EmailVerification` row (relies on IP/email rate limits), and Resend sandbox (`onboarding@resend.dev`) cannot send to arbitrary external user emails without a verified domain. | P0 |
| Code execution | Verified | 5-language execution (`python`, `cpp`, `javascript`, `java`, `go`) via Judge0-compatible OnlineCompiler.io + Piston fallback passes (`test-code-execution-complete` 7/7, `test-contest-submission` 8/8). Status strings (`Accepted`, `Wrong Answer`, `TLE`, `MLE`, `Compilation Error`, `Runtime Error`) are human-readable rather than standardized enum constants (`ACCEPTED`, `WRONG_ANSWER`, etc.), and `docs/EXECUTION_SECURITY.md` does not yet exist. | P0 |
| Mistake diagnosis | Partial | `lib/revisionLearning.ts` classifies failures deterministically into 4 categories (`Edge Case`, `Complexity`, `Wrong Pattern`, `Implementation`) and extracts stuck-point heuristics (off-by-one, formatting). It does **not** yet include confidence levels (`Confirmed` / `Likely` / `Insufficient evidence`), suspected code line/location, schema-validated AI diagnosis fallback, or a dedicated Submission Diagnosis UI breakdown. | P0 |
| Revision system | Verified | `RevisionCard` persists failure snapshots (`lastFailedInput`, `lastExpectedOutput`, `lastActualOutput`, `lastError`), `failureCount`, and SM-2-style spaced-repetition intervals (`HARD`/`GOOD`/`EASY` + auto-advancement on `Accepted`). Missing: `Again` rating option, personal user notes editing, deleted-problem snapshot preservation (`onDelete: Cascade` currently deletes cards if a problem is deleted), and `Overdue` / `Upcoming` / `Review Streak` buckets. | P0 |
| Dashboard | Partial | Displays `Your Weak Spots`, `Mistake Breakdown`, `What to Solve Next`, solved summary cards, teaching style selector, weekly insights, and Recharts topic/rating charts. Missing: `Continue Learning` (last unfinished problem), full 12-topic weakness analysis, `Overdue` / `Upcoming` / `Completed` revision counts, and guided onboarding for new users. | P1 |
| Visualizer | Partial | 75 visualizers exist with Play/Pause/Step/Reset/Speed controls and AI tutor commentary. However, structured educational sections (pseudocode, common mistakes, direct practice problem link) and unit tests for core algorithm state transitions are incomplete across all visualizers. | P1 |
| SEO | Partial | `robots.txt`, dynamic `sitemap.xml`, Open Graph metadata, and `app/not-found.tsx` are present. Missing: dedicated indexable DSA topic landing pages (`/topics/binary-search`, `/topics/sliding-window`, `/topics/dynamic-programming`, etc.) with structured breadcrumbs, FAQs, and canonical tags. | P2 |

---

## 2. Detailed Technical Audit by Layer

### 2.1 Architecture & Routing
- **Frontend:** Next.js 16 App Router (`app/`), client components using Tailwind CSS and Framer Motion (`MotionConfig reducedMotion="user"`).
- **Theme System (`feat/theme-switcher` branch):** Uncommitted dual-theme (`Classic` + `Amber`) implementation is active on Landing, Problem Editor, Dashboard, Navbar, and Footer; remaining secondary pages (`/problems`, `/revision`, `/contests`, `/company`, `/leaderboard`, `/mock-interview`, `/visualizer`, `/login`, `/register`, `/admin`) still need semantic theme token adoption once the preview is approved.
- **Error Boundaries & 404:** `app/error.tsx`, `app/global-error.tsx`, and `app/not-found.tsx` exist.

### 2.2 Authentication, Sessions & Access Control
- **Implemented:** PBKDF2-SHA512 password hashing (`210,000` iterations), JWT in `HttpOnly` `SameSite=Lax` cookie (`codeforge_session`), `User.tokenVersion` checked by `requireUser` and `requireAdmin`, server-side `app/admin/layout.tsx`, and transactional `DELETE /api/auth/account`.
- **Gaps:**
  1. `EmailVerification` lacks a `failedAttempts` column / max-attempt lock per OTP challenge.
  2. Resend custom domain is not configured, keeping `NEXT_PUBLIC_ENABLE_EMAIL_OTP=false` in Production.
  3. `GET /api/dashboard/stats` and `GET /api/revision` still use `getSessionFromRequest` / `verifyToken` rather than `requireUser` for `tokenVersion` checks.

### 2.3 Database & Migrations (`prisma/schema.prisma`)
- **Existing Migrations:** `00000000000000_init`, `20261225000000_add_github_id`, `20261225010000_enable_row_level_security`, `20261225020000_add_user_token_version`.
- **Gaps:**
  - `RevisionCard.problem` uses `onDelete: Cascade` and has no `notes` or `confidence` fields, nor a `RevisionReview` history table.
  - No `UserOnboarding` / `UserPreference` model, `WeeklyChallenge` model, `ShareableReport` model, `Community` model, or `Referral` model yet.

### 2.4 Code Execution & Sandbox Security
- **Provider:** OnlineCompiler.io Judge0-compatible API (`JUDGE0_API_URL` + `JUDGE0_API_KEY`) with Piston fallback (`lib/piston.ts`).
- **Gaps:** No `docs/EXECUTION_SECURITY.md` documenting provider isolation guarantees, CPU/memory/process/network limits, and threat model; execution status codes are not standardized to `ACCEPTED` / `WRONG_ANSWER` / `TIME_LIMIT_EXCEEDED` / etc. across API & UI.

### 2.5 Testing & Observability
- **Existing Coverage:** `test-batch1-security.ts` (9/9), `test-batch2-core-loop.ts` (4/4), `test:room-integrity` (3/3), `test-public-boundaries.ts` (16/16), `test-auth-and-admin.ts` (18/18), `test-contest-submission.ts` (8/8), `test-code-execution-complete.ts` (7/7), `test:e2e` (6/6), `test:shared-surface`, `test:ui-content`, `test:revision-learning`.
- **Gaps:** Missing unit tests for algorithm visualizer transitions, mistake-diagnosis evidence/confidence, OTP attempt lockouts, and P2 growth features; `docs/TESTING_REPORT.md` and `docs/PRODUCTION_CHECKLIST.md` are not yet created.

### 2.6 Blockers Summary
1. **P0 — OTP Attempt Lockout & Resend Domain:** Per-OTP attempt limit in DB + verified Resend sender domain for live email OTP in Production.
2. **P0 — Evidence-Based Diagnosis & Confidence Levels:** Structured diagnosis output (category, confidence, evidence, suspected location, concept, next problem) + fallback when AI keys are absent (`GEMINI_API_KEY` / `FREEMODEL_API_KEY`).
3. **P0 — Execution Security Documentation & Status Standardization:** `docs/EXECUTION_SECURITY.md` + consistent execution verdict constants.
4. **P0 — Revision Card Resilience:** `Again` rating, personal notes, `onDelete: SetNull` / denormalized problem snapshot so deleted problems do not wipe revision history.
5. **UI Theme Completion:** Finish applying semantic theme tokens (`Classic` / `Amber`) to the remaining pages after Preview approval.
