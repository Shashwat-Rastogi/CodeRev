# CodeRev — Security Audit Report

**Verified By:** `npm run test:security`, `npx tsx scripts/test-batch1-security.ts` (9/9), `npx tsx scripts/test-phase1-auth.ts`, `npx tsx scripts/test-auth-and-admin.ts` (18/18), `npx tsx scripts/test-public-boundaries.ts` (16/16), `npm audit`

1. **Admin RBAC:** Server-side `app/admin/layout.tsx` + `requireAdmin()` on all `/api/admin/**` routes check live `role === 'ADMIN'` and `tokenVersion`.
2. **Auth & Session Revocation:** `User.tokenVersion` checked via `requireUser()` across mutations and private reads; incremented on password reset; account deletion clears rooms/cards/submissions/ratings and invalidates sessions.
3. **AI & Execution Quotas:** All AI routes require authentication (`401`) and `dailyQuotaResponse(req, 'ai', 100)`; `/api/execute` enforces `300/day` (user) and `50/day` (guest) via Upstash Redis + memory fallback.
4. **Injection & Headers:** Prompt-injection isolation (`tutor` & `visualizer`), escaped regex in `judge`, `Content-Security-Policy` (`worker-src 'self' blob:`), `X-Frame-Options: SAMEORIGIN`, `HSTS`, `X-Content-Type-Options: nosniff`.
5. **Secrets & Dependencies:** no secrets in the current files or the `.next/static` client bundles; `0` critical/high vulnerabilities in `npm audit` (moderate ones come through build tooling only).
6. **Server CPU:** The code parser, input conversion, output comparison and email check run in linear time. `npm run test:security` feeds them hostile input with a time limit.
7. **Cross-site Requests:** `proxy.ts` refuses writes to `/api` that come from another site; `Cross-Origin-Opener-Policy` and `form-action 'self'` are set in `next.config.js`.
8. **Sign-in:** A login code allows one guess; login takes the same time for known and unknown emails; `next` links stay on this site; the first Google or GitHub link to an existing password account asks for that password, or a new one that replaces it (`lib/oauthAccount.ts`).
9. **Battles:** Problems in a battle room are hidden from everyone until the host starts it.
