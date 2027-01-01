# Production Deployment Runbook

This project runs as a Next.js App Router application on Vercel with a
managed PostgreSQL database. The repository does not contain a production
deployment token, database credentials, or provider secrets, so this runbook
documents the operator-controlled steps without claiming that a deployment
has occurred.

## 1. Prepare Production Services

Create these services before deploying:

- A pooled PostgreSQL database with automated backups and a separate staging
  database.
- A transactional email sender/domain for OTP delivery.
- FreeModel credentials, preferably with backup keys configured.
- A Judge0 execution endpoint or an approved execution provider.
- Shared rate-limit storage such as Redis or Upstash before public traffic.

Use a separate database for preview/staging deployments. Never point preview
builds at the production database.

## 2. Configure Vercel Environment Variables

Set these variables for **Production**, and set staging equivalents for
Preview/Development:

```text
DATABASE_URL=postgresql://...pooled...
JWT_SECRET=<long-random-secret>
APP_URL=https://<production-domain>
NEXT_PUBLIC_APP_URL=https://<production-domain>
FREEMODEL_API_KEY=<primary-key>
FREEMODEL_API_KEY_2=<backup-key>
FREEMODEL_API_KEY_3=<optional-third-key>
FREEMODEL_BASE_URL=https://api.freemodel.dev/v1
RESEND_API_KEY=<sender-key>
RESEND_FROM_EMAIL=AlgoLamp <auth@yourdomain.com>
SENTRY_DSN=<server-and-edge-sentry-dsn>
NEXT_PUBLIC_SENTRY_DSN=<client-sentry-dsn>
SENTRY_AUTH_TOKEN=<optional-build-sourcemap-token>
SENTRY_ORG=<optional-sentry-org>
SENTRY_PROJECT=<optional-sentry-project>
GOOGLE_CLIENT_ID=<optional-client-id>
GOOGLE_CLIENT_SECRET=<optional-client-secret>
GOOGLE_REDIRECT_URI=https://<production-domain>/api/auth/google/callback
```

### Observability & Error Monitoring

- **Structured JSON Logging (`lib/logger.ts`)**: Core API routes and `instrumentation.ts` emit single-line JSON `{ timestamp, level, event, ... }` logs with recursive redaction for sensitive keys (`password`, `passwordHash`, `token`, `secret`, `authorization`, `cookie`, `apiKey`, `code`, `database_url`, `dsn`) and string truncation. Inspect Vercel Runtime Logs using JSON field filters on `event` and `level`.
- **Sentry (`@sentry/nextjs`)**: Configure `SENTRY_DSN` and `NEXT_PUBLIC_SENTRY_DSN` in Vercel **Preview** and **Production** to enable client, server, edge, and `onRequestError` error reporting (`tracesSampleRate: 0.1`, `sendDefaultPii: false`). When `SENTRY_DSN` / `NEXT_PUBLIC_SENTRY_DSN` are unset, Sentry initialization safely no-ops. Set `SENTRY_AUTH_TOKEN`, `SENTRY_ORG`, and `SENTRY_PROJECT` only if you want source maps uploaded during builds; builds succeed without them.

Email OTP requires a Resend API key and a sender address on a Resend-verified
domain. Do not use `onboarding@resend.dev` or `auth@yourdomain.com` in
production. Before promoting, validate the secret shape and send a real
operator-owned smoke email:

```bash
npm run verify:email
VERIFY_EMAIL_TO=operator@example.com npm run verify:email
```

For the linked Vercel project, add the two production secrets with:

```bash
vercel env add RESEND_API_KEY production
vercel env add RESEND_FROM_EMAIL production
vercel env ls production
```

The `vercel env ls production` output must include both `RESEND_API_KEY` and
`RESEND_FROM_EMAIL` before deploying or redeploying production.

Generate a session secret outside the repository, for example:

```bash
openssl rand -base64 48
```

Rotate any credential that has appeared in local files, screenshots, logs, or
chat history. Do not commit `.env`, `.env.local`, or generated provider keys.

## 3. Apply the Database Schema Safely

Reviewed migrations live in `prisma/migrations`. Do not use `prisma db push`
or `npm run prisma:seed` against an existing production database: seeding
erases submissions, progress and ratings, and refuses to run once accounts
exist.

1. Back up production and restore a copy into staging.
2. Run `npx prisma migrate status` against the existing database. If it was
   created with `db push`, mark each migration it already contains with
   `npx prisma migrate resolve --applied <name>`.
3. Apply pending migrations to staging first with `npx prisma migrate deploy`.
4. Run the catalog, company-tag, and forensic checks against staging.
5. Resolve the baseline as applied only after the existing production schema
   is confirmed to match; then use reviewed migrations for every later change.
6. Run `npx prisma generate` during the build and keep the runtime connection
   URL pooled with a low `PRISMA_CONNECTION_LIMIT`.

The new `ContestParticipant` uniqueness invariant and the targeted indexes are
not proven in production until this migration rollout is completed.

## 3.05 Update the Problem Catalog

Starter templates and test cases live in the database, so deploying new code
does not change them. After a release that touches
`prisma/seedData/leetcode400.json`:

```bash
npm run catalog:sync                          # report only, writes nothing
npm run catalog:sync -- --apply --statements  # saves current rows to backups/, then updates
```

The command prints the database host first. It keeps problem ids and never
touches accounts, submissions, progress or contests. It replaces test cases
that were edited in the admin panel, so check the reported number of hidden
tests before applying.

## 3.1 Automated Database Backups & Restore Verification

1. **GitHub Repository Secret**: Add `DATABASE_BACKUP_URL` (direct/unpooled
   PostgreSQL connection string) under **Settings -> Secrets and variables ->
   Actions**. Never use a PgBouncer/pooled transaction URL for `pg_dump`.
   Also add `BACKUP_ENCRYPTION_PASSPHRASE` (20 characters or more) and keep a
   copy in a password manager. The repository is public, so its artifacts are
   downloadable by others, and the workflow refuses to run unencrypted.
2. **Scheduled & Manual Workflow (`.github/workflows/db-backup.yml`)**: Runs
   daily at `03:00 UTC` and supports `workflow_dispatch`. It runs PostgreSQL 18
   `pg_dump --format=custom --no-owner --no-acl`, verifies the archive table of
   contents via `pg_restore --list`, encrypts the dump with AES-256, and uploads
   `coderev-backup.dump.enc` with 30-day retention. When the database server is
   upgraded, raise `POSTGRES_IMAGE` in the workflow to match.
3. **Operator Script (`scripts/backup-db.sh`)**: Run locally or from an
   operator host (loads `.env.local`/`.env` automatically if
   `DATABASE_BACKUP_URL`/`DATABASE_URL` are unset) without mutating any
   database:

   ```bash
   bash scripts/backup-db.sh
   ```

4. **Artifact & Staging Restore Verification**: Download an artifact from
   GitHub Actions (`coderev-db-backup-<run_id>`), decrypt it, inspect the
   TOC, and test-restore into a dedicated **staging** database (never
   production):

   ```bash
   export BACKUP_ENCRYPTION_PASSPHRASE=...
   openssl enc -d -aes-256-cbc -pbkdf2 -iter 600000 -pass env:BACKUP_ENCRYPTION_PASSPHRASE \
     -in coderev-backup.dump.enc -out coderev-backup.dump
   pg_restore --list coderev-backup.dump
   pg_restore --clean --if-exists --no-owner --no-acl --dbname="$STAGING_DATABASE_URL" coderev-backup.dump
   ```

## 4. Deploy

From an authenticated operator machine:

```bash
npm ci
npm run verify:quality
npx prisma migrate deploy
npx prisma generate
vercel link
vercel deploy --prod
```

The GitHub Actions quality gate at `.github/workflows/quality.yml` runs on
pushes and pull requests. A green local build is necessary but does not prove
that Vercel secrets, database connectivity, email delivery, or provider
quotas are configured.

## 5. Verify the Deployment

Replace the host with the production domain:

```bash
curl -i https://<production-domain>/api/health
curl -i https://<production-domain>/api/problems?page=1\&limit=3
curl -i https://<production-domain>/api/company
```

`/api/health` must return HTTP `200`, `status: "ok"`, database status `"ok"`,
and email verification status `"configured"` in production. It deliberately
disables caching and never returns connection strings, provider keys, sender
addresses, or provider error details.

Then manually verify register OTP, login OTP, password reset OTP, Google OAuth
(if enabled), code execution, a deterministic fallback, contest
registration/submission, and room join/leave in staging before production.

## 6. Rollback

If the health probe or smoke tests fail:

1. Stop promotion and inspect Vercel function logs without exposing secrets.
2. Roll back to the previous Vercel deployment.
3. Do not roll back application code across an already-applied destructive
   database migration; use a forward-compatible database fix.
4. Re-run `/api/health` and the smoke checklist before reopening traffic.

## Current Readiness Boundary

The application build and deterministic quality gate pass locally. Production
readiness is still conditional on secret rotation, migration/baseline rollout,
shared rate limits, backups, provider quotas, email sender verification, and
browser-level accessibility verification.
