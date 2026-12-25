# CodeRev — Intelligence Model Specification

## 1. Mistake Classification (`lib/intelligence.ts`)
- **Primary Categories:** `EDGE_CASE`, `COMPLEXITY`, `WRONG_PATTERN`, `IMPLEMENTATION`.
- **Non-Diagnosable States:** `COMPILATION_ERROR` (classified as syntax/implementation fix), `INSUFFICIENT_EVIDENCE`, `EXECUTION_PROVIDER_FAILURE`.
- **Confidence Calibration:** `HIGH` (deterministic compiler/TLE/MLE/stacktrace/boundary match), `MEDIUM` (partial pass or off-by-one/default return heuristic), `LOW` (insufficient execution output).

## 2. Topic Proficiency Scoring (`computeTopicProficiency`)
Configurable weights (`DEFAULT_PROFICIENCY_WEIGHTS`):
- `20%` First-attempt success rate
- `15%` Overall accepted accuracy
- `20%` Difficulty-adjusted success (`Easy: 0.6`, `Medium: 1.0`, `Hard: 1.3`)
- `20%` Independent retry success
- `15%` Recent performance ratio
- `10%` Revision performance ratio

Sample-size shrinkage `min(1, attempted / 5)` prevents small sample sizes (1-2 submissions) from inflating scores.

## 3. Reversible Mastery Criteria
A topic is marked `mastered` only when:
- `accepted >= 3`
- At least 2 difficulty tiers solved
- `score >= 70`
- `overdueRevisionCount === 0` (reverts automatically if new overdue failures appear).
