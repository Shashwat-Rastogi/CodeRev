# CodeRev — Engineering Decisions Log

1. **Deterministic Visualizer Engine Separate from UI (`lib/visualizers/engine.ts`):**
   - *Decision:* Keep pure TypeScript step generators separate from React rendering components so every intermediate state is unit-tested against reference algorithms and never fabricated in UI code.
2. **Evidence-First Intelligence (`lib/intelligence.ts` + `lib/revisionLearning.ts`):**
   - *Decision:* Primary mistake classification, confidence (`HIGH`/`MEDIUM`/`LOW`), topic proficiency, and repeated-mistake detection run deterministically on persisted DB records (`Submission`, `RevisionCard`, `Problem`) without requiring live AI keys. AI models are strictly secondary explainers behind schema validation.
3. **Preserving Existing Schema & Non-Destructive Migrations:**
   - *Decision:* Compute topic proficiency, repeated-mistake insights, daily learning plans, and problem recommendations dynamically from persisted `Submission`, `RevisionCard`, `Problem`, and `UserProgress` tables inside transactions/queries where possible, avoiding unnecessary breaking schema changes while adding migrations only on local Postgres and Neon `staging`.
4. **Opt-In Growth Features:**
   - *Decision:* Shareable progress reports use signed/scoped opt-in tokens or explicit user consent without exposing private notes, submitted code, or email addresses.
