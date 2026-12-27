# CodeRev — Production Checklist & Status

**Status Legend:** `VERIFIED` | `IMPLEMENTED_NOT_VERIFIED` | `BLOCKED` | `NOT_IMPLEMENTED`

| Item | Status | Notes |
|---|---|---|
| GitHub OAuth & Email/Password Auth | `VERIFIED` | Tested via `test-auth-and-admin`, `test-phase1-auth`, and `signup.spec.ts`. |
| Token Revocation (`tokenVersion`) & Account Deletion | `VERIFIED` | Tested via `test-batch1-security`, `test-phase1-auth`, and `verify-hints-delete.ts`. |
| Email OTP (Live Production Delivery) | `BLOCKED` | Backend OTP hashing/expiry/single-shot verified (`test-phase1-auth`); live external emails blocked until a verified Resend custom domain is added and `NEXT_PUBLIC_ENABLE_EMAIL_OTP=true`. |
| 5-Language Code Execution (`python`, `cpp`, `javascript`, `java`, `go`) | `VERIFIED` | `test-code-execution-complete.ts` passed `7/7` against OnlineCompiler.io. |
| Sandbox Security Architecture Docs | `VERIFIED` | Documented in `docs/EXECUTION_SECURITY.md`. |
| Mistake Diagnosis (4 Categories + Confidence + Evidence) | `VERIFIED` | Tested via `test:revision-learning` and `test-batch2-core-loop.ts`. |
| Revision Deck & Spaced Repetition (`AGAIN`/`HARD`/`GOOD`/`EASY` + Notes) | `VERIFIED` | Migration `20261225030000_add_revision_notes` applied to local Postgres & Neon `staging`; tested via `test-batch2-core-loop.ts`. |
| Server-Side Admin Guard & Battle Room Judge Scoring | `VERIFIED` | Tested via `test-batch1-security.ts` (9/9) and `test:room-integrity` (3/3). |
| Upstash Redis Rate Limits & Daily Quotas | `VERIFIED` | Tested via `test-rate-limits-redis.ts` and `test-batch1-security.ts`. |
| Algorithm Visualizers (75 Lessons / 806 Steps, 10 Lab Algorithms) | `VERIFIED` | `verify:visualizers` checks every answer against an independent solver; `test:visualizer-layout` draws every step. |
| Dual Theme System (`Classic` & `Amber`) | `VERIFIED` | Verified on Landing, Problem Editor, and Dashboard (`capture-theme-previews.js`); secondary routes still use default surface tokens pending rollout approval. |
| Public Topic SEO Pages (`/topics/[slug]` + Sitemap) | `IMPLEMENTED_NOT_VERIFIED` | Created `lib/topics.ts`, `app/topics/[slug]/page.tsx`, and updated `app/sitemap.ts`; pending final build + Preview verification in this run. |
| Guided Onboarding Flow & Shareable Progress Reports (`/share/[token]`) | `NOT_IMPLEMENTED` | Scoped in `docs/IMPLEMENTATION_PLAN.md` Phases 7 & 9; deferred to avoid unrequested schema/scope bloat before core Preview verification. |
| University Communities, Weekly Challenges & Referrals | `NOT_IMPLEMENTED` | Scoped in `docs/IMPLEMENTATION_PLAN.md` Phase 10 for post-launch P2 iteration. |
