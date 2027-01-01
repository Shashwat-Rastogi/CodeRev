# AlgoLamp

AlgoLamp is a full-stack coding practice workspace for learning data
structures and algorithms, running code, preparing for technical interviews,
and competing with friends. It combines a curated problem catalog, visual
algorithm walkthroughs, guided feedback, spaced revision, contests, and
private battle rooms in one focused developer workspace.

## Features

- Curated DSA problem catalog with search, difficulty, topic, and company filters.
- Monaco-based editor with five supported execution languages.
- Sample execution, custom input runs, persisted submissions, and verdict history.
- Guided code review, progressive hints, problem tutoring, recommendations, and weekly progress reports.
- Animated visualizers with synchronized commentary for 75 algorithm scenarios.
- Pattern drill that hides the title, tags, and difficulty and asks which technique fits.
- "Break My Code" random testing that finds an input where a solution and a brute force disagree.
- "Defend Your Code": one small thing in an accepted solution is changed, and its author finds an input that breaks it.
- "My Mistakes": repeated mistakes, found by comparing failed code with the code that later passed.
- "Catch the Bug": programs that pass their example but hold one wrong line, in Python and C++.
- "First Wrong Step": the exact line where a failing Python solution first goes wrong.
- Autosaved drafts, reusable past submissions, and a full export of submitted code.
- Focus mode that hides difficulty and topic tags while practicing.
- Company preparation banks and system-design interview practice.
- Rated contests, private battle rooms, on-demand formats, and leaderboards.
- Spaced-repetition revision cards created from solved problems and failed attempts.
- Email verification registration, password sign-in, password reset, and optional Google sign-in.
- Admin tools for managing problems, users, and platform statistics.

## Tech Stack

- **Frontend:** Next.js App Router, React, TypeScript, Tailwind CSS, Framer Motion, Recharts, Monaco Editor.
- **Backend:** Next.js route handlers, Prisma, PostgreSQL, signed HTTP-only sessions.
- **Execution:** Judge0-compatible service with an optional Piston fallback.
- **Guidance provider:** FreeModel-compatible chat completion service with ordered key failover and deterministic fallbacks.
- **Deployment:** Vercel-compatible Next.js deployment.

## Folder Structure

```text
app/                 Pages and route handlers
components/          Reusable interface and feature components
context/             Authentication context
hooks/               Client-side feature hooks
lib/                 Authentication, database, execution, provider, and domain utilities
prisma/              Schema, seed scripts, and canonical problem data
public/               Static visualizer metadata and public assets
scripts/              Verification, data maintenance, and operational scripts
```

## Installation

```bash
git clone <repository-url>
cd coderev
npm install
cp .env.example .env.local
```

Fill in the environment values below, then create or update the database:

```bash
npx prisma generate
npx prisma migrate deploy
npm run prisma:seed      # empty databases only
npm run dev
```

The local application runs at `http://localhost:3000`.

Code runs on the Judge0 endpoint in `JUDGE0_API_URL`. To work without it, start
the bundled development judge and point the application at it. It needs
Python, Node.js, a JDK, Go and g++ on your machine. It has no sandbox, listens on
localhost only, and must never be deployed.

```bash
npm run judge:local
JUDGE0_API_URL="http://127.0.0.1:2358/submissions?wait=true" npm run dev
```

## Environment Variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | Yes | PostgreSQL connection string. |
| `PRISMA_CONNECTION_LIMIT` | Recommended | Connection limit for serverless database clients. |
| `JWT_SECRET` | Yes | Secret used to sign session cookies and verification-code digests. |
| `APP_URL` | Production | Canonical application origin used by OAuth redirects. |
| `FREEMODEL_API_KEY` | Optional | Primary provider key. |
| `FREEMODEL_API_KEY_2` | Optional | First provider backup key. |
| `FREEMODEL_API_KEY_3` | Optional | Second provider backup key. |
| `FREEMODEL_BASE_URL` | Optional | Provider API base URL. |
| `RESEND_API_KEY` | Production | Transactional email delivery key. |
| `RESEND_FROM_EMAIL` | Production | Verified sender address for verification emails. |
| `GOOGLE_CLIENT_ID` | Optional | Google sign-in client identifier. |
| `GOOGLE_CLIENT_SECRET` | Optional | Google sign-in client secret. |
| `GOOGLE_REDIRECT_URI` | Optional | Google callback URL. |

Email OTP verification uses Resend from server-side route handlers. For
production, create a Resend API key, verify your sending domain in Resend, and
set `RESEND_FROM_EMAIL` to that verified sender. Check the configuration with:

```bash
npm run verify:email
VERIFY_EMAIL_TO=you@example.com npm run verify:email
```

Never commit `.env`, `.env.local`, provider keys, database credentials, or OAuth
secrets. Use platform-managed secrets in deployed environments.

## Usage

1. Browse a problem or select a company preparation track.
2. Read the statement, write code in the editor, and run samples or custom input.
3. Submit a solution to record the verdict and update progress.
4. Use walkthroughs, hints, reviews, and the tutor to investigate difficult steps.
5. Revisit generated revision cards and join contests or private rooms for timed practice.

## Development

```bash
npm run dev
npm run lint
npx tsc --noEmit
npm run build
npm run verify:quality
npm run test:health
npm run test:account-regressions
npm run test:judge-harness           # needs an execution endpoint
npm run verify:catalog-judging       # grades reference solutions, needs an execution endpoint
npx tsx scripts/test-public-boundaries.ts
```

`npm run verify:quality` runs linting, type checking, the production build,
dependency auditing, catalog coverage checks, visualizer stress checks,
provider boundary checks, resilience checks, and rate-limit checks.

## Deployment

See [DEPLOYMENT_RUNBOOK.md](DEPLOYMENT_RUNBOOK.md) for Vercel environment
configuration, database rollout, health verification, smoke tests, and rollback
guidance. Configure all production secrets in the deployment platform before
running a migration or exposing the application publicly.

## Performance

The application uses database-side counts for dashboard and leaderboard paths,
bounded catalog queries, abortable client requests, provider deadlines, ordered
provider failover, deterministic fallbacks, and route-level rate limits. A
shared rate-limit store and production-sized load test are still recommended
before multi-instance public traffic.

## Architecture Overview

The browser renders App Router pages and feature components. Client actions call
typed route handlers, which validate input, enforce session and rate-limit
boundaries, query Prisma, and call execution or guidance providers when needed.
Submission outcomes update progress and revision records. Visualizer metadata
and problem data are served from bounded catalog queries, while PostgreSQL is
the source of truth for users, submissions, contests, rooms, ratings, and
revision state.

## Contributing

Keep changes focused, preserve existing route contracts, add a regression test
for behavior changes, and run `npm run verify:quality` before opening a pull
request. Do not add credentials or generated artifacts to the repository.

## License

No license has been selected yet. Add a `LICENSE` file before publishing this
repository as an open-source project.

The editorials in `prisma/seedData` come from
[doocs/leetcode](https://github.com/doocs/leetcode) under
[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), with changes, and
stay under that licence whatever licence the code gets. The site credits them on
`/credits` and under each editorial. To import them again, run
`npx tsx scripts/catalog/restore-editorials.ts <clone of doocs/leetcode>`. Our own
corrections are in `scripts/catalog/editorials` and win over the import.

## Question text

Question text is being rewritten in our own words, with our own examples. The
rewrites live in `scripts/catalog/rewrites`. After editing them, run
`npm run catalog:rewrite`, then `npm run catalog:sync -- --apply --statements`
against the database.
