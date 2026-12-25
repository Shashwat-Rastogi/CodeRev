# CodeRev — Revision Deck Validation Report

**Verified By:** `npm run test:revision-learning`, `npx tsx scripts/test-batch2-core-loop.ts`, `npx tsx scripts/test-phase1-auth.ts`

- **Card Persistence & Migration:** `RevisionCard` (with `20261225030000_add_revision_notes`) stores failure snapshots (`lastFailedInput`, `lastExpectedOutput`, `lastActualOutput`, `lastError`), `mistakeCategory`, `notes`, `interval`, `repetitions`, `dueDate`, and `lastReviewedAt`.
- **Spaced Repetition Outcomes:** Supports `AGAIN` (resets `repetitions = 0`, `interval = 1`), `HARD` (`1` day), `GOOD` (`2x`), and `EASY` (`3.5x`), plus automatic interval advancement when an `Accepted` submission is recorded.
- **User Isolation & Notes Editing:** `GET`, `POST`, and `PATCH /api/revision` enforce `requireUser` and verify `card.userId === auth.user.id`.
