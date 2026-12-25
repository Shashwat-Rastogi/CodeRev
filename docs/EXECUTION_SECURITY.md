# CodeRev — Execution Security & Sandbox Architecture

**Last Updated:** 2026-12-25  
**Supported Languages:** Python (`python`), C++ (`cpp`), JavaScript (`javascript`), Java (`java`), Go (`go`)

---

## 1. Execution Architecture

CodeRev **never** executes untrusted user code inside the Next.js server process or serverless function runtime.

1. Client submits `{ code, language, problemId }` (or `customInput`) to `POST /api/execute` or `POST /api/submissions` (or `POST /api/contests/[id]/submit`).
2. Server validates payload size (`code <= 100 KB`, `customInput <= 10 KB`), language allowlist (`isSupportedLanguage`), IP/user rate limits, and daily execution quotas (`lib/quota.ts`).
3. Server forwards each test case to the configured remote sandbox provider (`lib/piston.ts`):
   - **Primary:** OnlineCompiler.io Judge0-compatible endpoint (`JUDGE0_API_URL` + `JUDGE0_API_KEY` header) with `?wait=true`.
   - **Fallback:** Configured Piston endpoint (`PISTON_API_URL`) if Judge0 is unavailable or rate-limited.
   - **AI Execution Fallback:** Never returns fake `Accepted` verdicts; only returns `Execution Provider Unavailable` or `Runtime Error` if all sandboxes fail.

---

## 2. Trust Boundaries

| Boundary | Enforcement |
|---|---|
| Client → API | `code` treated as untrusted text; never `eval()`'d or `spawn()`'d on the Next.js host. |
| API → Hidden Test Cases | `GET /api/problems/[id]` strips `isSample: false` test cases. Hidden test inputs/outputs are fetched server-side inside `POST /api/submissions` and `POST /api/contests/[id]/submit` only; failed hidden test cases are redacted from submission responses. |
| API → Remote Sandbox | Authenticated via `JUDGE0_API_KEY` on the server; key is never sent to browsers or `NEXT_PUBLIC_*` env vars. |
| Sandbox → Host Secrets | Remote sandbox runs in isolated third-party containers with no access to Vercel env vars, Neon `DATABASE_URL`, `JWT_SECRET`, or Upstash tokens. |

---

## 3. Resource Limits & Constraints

- **CPU Time Limit:** `cpu_time_limit` derived from `problem.timeLimit` (default `1.0s`, clamped `0.5s–5.0s`), plus `wall_time_limit` (`timeLimit * 3`, capped at `15s`).
- **Memory Limit:** `memory_limit` in KB derived from `problem.memoryLimit` (default `256 MB`, clamped `64 MB–512 MB`).
- **Output Cap:** `stdout` / `stderr` / `compile_output` truncated safely (`<= 64 KB` per stream) and `max_file_size` bounded (`1024 KB`).
- **Request Timeout:** `AbortSignal.timeout(15_000)` on every provider HTTP call.
- **Abuse Quotas:** `POST /api/execute` enforces `300/day` (signed-in) and `50/day` (guest) via `lib/quota.ts` in addition to per-minute Upstash Redis rate limits (`lib/rateLimit.ts`).

---

## 4. Known Limitations & Operational Risks

1. **Managed Multi-Tenant Sandbox:** Isolation (namespaces, cgroups, seccomp, network egress blocking, temp file cleanup) is enforced by OnlineCompiler.io / Piston rather than a CodeRev-managed VM. If a dedicated VPC-isolated Judge0 cluster is required for enterprise compliance, self-hosting Judge0 CE behind private networking is recommended.
2. **Ephemeral Cleanup:** Provider containers clean up `/tmp` artifacts after each run; CodeRev stores only the submission source, verdict, runtime, memory, and compact failure snapshot in PostgreSQL.
3. **Provider Outages:** Both `JUDGE0_API_URL` and `PISTON_API_URL` outages are logged cleanly via `lib/logger.ts` and surfaced as `503` / `INTERNAL_ERROR` without corrupting submission history.
