# CodeRev — Analytics Validation Report

**Endpoint:** `GET /api/dashboard/stats`  
**Verified By:** `npx tsx scripts/test-batch2-core-loop.ts` & `npx tsx scripts/test-phase1-auth.ts`

- **Persisted Data Only:** Solved counts, accuracy, rating history, activity matrix, weak spots, mistake breakdown, `revisionSummary` (`dueToday`, `overdue`, `upcoming`, `completed`, `mastered`), and `dailyPlan` are derived strictly from PostgreSQL `Submission`, `RevisionCard`, `UserProgress`, and `UserRating` records.
- **No Guest Leakage / Revoked Token Safety:** Uses `requireUser(req)` so unauthenticated or `tokenVersion`-revoked requests receive safe empty defaults (`Guest`, `0` counts).
- **Topic Proficiency Model:** Implemented in `lib/intelligence.ts` (`computeTopicProficiency`) with sample-size shrinkage and reversible mastery.
