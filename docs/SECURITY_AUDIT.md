# CodeRev — Security Audit Report

**Verified By:** `npx tsx scripts/test-batch1-security.ts` (9/9), `npx tsx scripts/test-phase1-auth.ts`, `npx tsx scripts/test-auth-and-admin.ts` (18/18), `npx tsx scripts/test-public-boundaries.ts` (16/16), `npm audit`

1. **Admin RBAC:** Server-side `app/admin/layout.tsx` + `requireAdmin()` on all `/api/admin/**` routes check live `role === 'ADMIN'` and `tokenVersion`.
2. **Auth & Session Revocation:** `User.tokenVersion` checked via `requireUser()` across mutations and private reads; incremented on password reset; account deletion clears rooms/cards/submissions/ratings and invalidates sessions.
3. **AI & Execution Quotas:** All AI routes require authentication (`401`) and `dailyQuotaResponse(req, 'ai', 100)`; `/api/execute` enforces `300/day` (user) and `50/day` (guest) via Upstash Redis + memory fallback.
4. **Injection & Headers:** Prompt-injection isolation (`tutor` & `visualizer`), escaped regex in `judge`, `Content-Security-Policy` (`worker-src 'self' blob:`), `X-Frame-Options: SAMEORIGIN`, `HSTS`, `X-Content-Type-Options: nosniff`.
5. **Secrets & Dependencies:** `0` real secrets in git history or `.next/static` client bundles; `0` critical/high vulnerabilities in `npm audit --omit=dev` (5 moderate via `@sentry/nextjs` bundler plugins).
