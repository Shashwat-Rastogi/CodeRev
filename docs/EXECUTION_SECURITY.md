# CodeRev — Execution Security & Sandbox Architecture

**Last Updated:** 2026-12-25  
**Supported Languages:** Python (`python`), C++ (`cpp`), JavaScript (`javascript`), Java (`java`), Go (`go`)

---

## 1. Execution Architecture

CodeRev **never** executes untrusted user code inside the Next.js server process or serverless function runtime.

1. Client submits `{ code, language, problemId }` (or `customInput`) to `POST /api/execute` or `POST /api/submissions` (or `POST /api/contests/[id]/submit`).
2. Server validates payload size (`code <= 100 KB`, `customInput <= 10 KB`), language allowlist (`isSupportedLanguage`), IP/user rate limits, and daily execution quotas (`lib/quota.ts`).
3. Server sends one program with every test to the configured remote sandbox provider (`lib/judge/run.ts`, `lib/piston.ts`). Programs that read stdin themselves and custom input still use one run per input:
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

- **CPU Time Limit:** one `cpu_time_limit` for all tests of a submission, by language: 5 s for C++ and Go, 8 s for Java and JavaScript, 10 s for Python (`lib/judge/run.ts`). `problem.timeLimit` is display-only.
- **Memory Limit:** 500 MB for a submission with all its tests. Other runs use 256 MB.
- **Long Answers:** an answer over 4,000 bytes is compared by its length and CRC-32, so all answers fit into the output cap.
- **Large Inputs:** stored as a recipe such as `nums = @ints(100000,1,9,7)` and built on the server (`lib/judge/largeInput.ts`).
- **Output Cap:** `stdout` / `stderr` / `compile_output` truncated safely (`<= 64 KB` per stream) and `max_file_size` bounded (`1024 KB`).
- **Request Timeout:** every provider HTTP call ends after the time limit of the run plus 10 s (at least 12 s).
- **Abuse Quotas:** `POST /api/execute` enforces `300/day` (signed-in) and `50/day` (guest) via `lib/quota.ts` in addition to per-minute Upstash Redis rate limits (`lib/rateLimit.ts`).

---

## 4. Known Limitations & Operational Risks

1. **Managed Multi-Tenant Sandbox:** Isolation (namespaces, cgroups, seccomp, network egress blocking, temp file cleanup) is enforced by OnlineCompiler.io / Piston rather than a CodeRev-managed VM. If a dedicated VPC-isolated Judge0 cluster is required for enterprise compliance, self-hosting Judge0 CE behind private networking is recommended.
2. **Ephemeral Cleanup:** Provider containers clean up `/tmp` artifacts after each run; CodeRev stores only the submission source, verdict, runtime, memory, and compact failure snapshot in PostgreSQL.
3. **Provider Outages:** Both `JUDGE0_API_URL` and `PISTON_API_URL` outages are logged cleanly via `lib/logger.ts` and surfaced as `503` / `INTERNAL_ERROR` without corrupting submission history.
