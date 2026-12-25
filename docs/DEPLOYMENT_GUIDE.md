# CodeRev — Deployment Guide

## 1. Database Migrations (Neon PostgreSQL)
1. Always test schema migrations on the **Neon development branch (`staging`)** first:
   ```bash
   DATABASE_URL="<neon-staging-direct-url>" npx prisma migrate deploy
   ```
2. Verify all tables and `_prisma_migrations` entries, then run integration tests before promoting to Production.
3. Only when ready for Production release, run `prisma migrate deploy` against Neon `main`.

## 2. Vercel Preview Deployment
1. Push your feature branch to GitHub.
2. Deploy a Preview build:
   ```bash
   vercel deploy --yes
   ```
3. Smoke-test `/api/health`, `/api/problems?limit=1`, and `/topics/binary-search` on the Preview URL.

## 3. Production Promotion
1. Merge the verified feature branch into `main`.
2. Ensure Neon `main` has all migrations applied (`npx prisma migrate deploy`).
3. Deploy Production (`vercel deploy --prod --yes`) and verify `https://coderev-ten.vercel.app/api/health` returns `{"status":"ok",...}`.

## 4. Local Windows Build Note
Use `npx next build --webpack` locally on Windows to avoid Turbopack `@prisma/client` symlink issues.
