# CodeRev — Contest & Battle Room Validation Report

**Verified By:** `npx tsx scripts/test-contest-submission.ts` (8/8), `npm run test:room-integrity` (3/3), `tests/e2e/contest.spec.ts`, `tests/e2e/battle-room.spec.ts`

- **Server-Authoritative Scoring:** `POST /api/contests/[id]/submit` runs the server judge against persisted contest problems and awards points from `ContestProblem.points` with duplicate-solve rejection.
- **Battle Room Scoring (`POST /api/rooms/[code]`):** Ignores client `pointsToAdd`, verifies a persisted `Accepted` judge submission for the room/problem/participant, and computes points server-side (`EASY: 100`, `MEDIUM: 150`, `HARD: 200`, `+50` speed bonus within half duration) with `409` replay protection.
- **Access Control:** Anonymous room reads/joins return `401`; `User.tokenVersion` validated via `requireUser`.
