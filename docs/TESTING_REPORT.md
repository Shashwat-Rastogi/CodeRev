# CodeRev — Testing Report

**Environment:** Windows 11, Node.js, local Docker PostgreSQL (`coderev-postgres`), Neon `staging` branch (`br-raspy-bread-bmkvhuvh`), Upstash Redis, OnlineCompiler.io Judge0 API.

| Suite / Command | Result | Scope Covered |
|---|---|---|
| `npx tsc --noEmit` | Passed | Full TypeScript typecheck across `app/`, `components/`, `lib/`, `scripts/`. |
| `npm run lint` | Passed | ESLint across repository (`0` errors, `0` warnings). |
| `npx next build --webpack` | Passed | Production Next.js build and static/dynamic route compilation. |
| `npx tsx scripts/test-batch1-security.ts` | 9/9 Passed | `/admin` server guard, 401 on 8 AI routes, daily quotas, rate-limit IP isolation, `tokenVersion` revocation, guest isolation, server-computed room scoring, prompt-injection isolation, regex escaping. |
| `npx tsx scripts/test-phase1-auth.ts` | Passed | OTP expiry, single-shot invalidation, reset-password replay rejection, non-enumeration on `RESET_PASSWORD`, `tokenVersion` check on `GET /api/dashboard/stats` & `GET /api/revision`. |
| `npx tsx scripts/test-batch2-core-loop.ts` | Passed | Mistake classification, confidence levels, `AGAIN` reset, personal notes `PATCH /api/revision`, dashboard weak spots & Solve Next, hints `mistakeContext`. |
| `npm run test:revision-learning` | Passed | 5 failure classes, snapshot preservation, quality guards, interval math. |
| `npm run test:room-integrity` | 3/3 Passed | Client point claim rejection, persisted acceptance check, replay rejection (`409`). |
| `npx tsx scripts/test-auth-and-admin.ts` | 18/18 Passed | Admin stats, problem CRUD, user role management. |
| `npx tsx scripts/test-public-boundaries.ts` | 16/16 Passed | Public leaderboard PII exclusion, pagination, anonymous room rejection. |
| `npx tsx scripts/test-contest-submission.ts` | 8/8 Passed | Contest judge, server score, duplicate solve rejection, hidden test redaction. |
| `npx tsx scripts/test-code-execution-complete.ts` | 7/7 Passed | Python, C++, JavaScript, Java, Go execution + Runtime Error + Compilation Error. |
| `npm run verify:visualizers` & `npm run test:visualizer-layout` | Passed | 75 lessons and 10 lab algorithms match independent solvers; 806 steps draw cleanly. |
| `npm run test:shared-surface` & `test:ui-content` | Passed | 34 shared UI surface files, zero forbidden gradients/jargon/emoji. |
| `npm run test:e2e` | 6/6 Passed | Playwright E2E: `battle-room`, `contest`, `signup`, `solve-submit`, `ui-legal-seo` (mobile `375x812`). |
