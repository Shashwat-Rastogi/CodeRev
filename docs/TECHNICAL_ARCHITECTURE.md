# CodeRev — Technical Architecture

## 1. System Overview
CodeRev is a full-stack Next.js 16 (App Router) + TypeScript application backed by PostgreSQL (Neon serverless/Docker) via Prisma 5, Upstash Redis for distributed rate limiting and daily quotas, OnlineCompiler.io (Judge0-compatible) + Piston for isolated code execution, Gemini / OpenAI-compatible AI providers with deterministic fallbacks, and Sentry for error/performance telemetry.

## 2. Core Modules
- **App Router (`app/`):** Server and client pages sharing a semantic CSS variable theme system (`Classic` and `Amber`, default `Amber`) via `app/globals.css` and `context/ThemeContext.tsx`.
- **Auth & Security (`lib/auth.ts`, `lib/rateLimit.ts`, `lib/quota.ts`, `app/admin/layout.tsx`):** PBKDF2-SHA512 passwords, HMAC-SHA256 OTPs, JWT cookie sessions (`codeforge_session`) with `User.tokenVersion` DB revocation, and server-side RBAC.
- **Execution (`lib/piston.ts`, `app/api/execute`, `app/api/submissions`, `app/api/contests/[id]/submit`):** 5-language remote sandboxed execution (`python`, `cpp`, `javascript`, `java`, `go`) with hidden test-case isolation.
- **Intelligence & Learning (`lib/revisionLearning.ts`, `lib/revisionSchedule.ts`, `lib/intelligence.ts`):** Deterministic mistake classification (`EDGE_CASE`, `COMPLEXITY`, `WRONG_PATTERN`, `IMPLEMENTATION`), confidence calibration, topic proficiency scoring, repeated-mistake detection, and SM-2-inspired spaced repetition.
- **Visualizers (`lib/visualizers/engine.ts`, `components/problems/ProblemVisualizer.tsx`, `components/problems/VisualizerScene.tsx`):** Deterministic step-state engines separated from React rendering, supporting Learn Mode and Practice Mode.
