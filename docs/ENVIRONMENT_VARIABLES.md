# CodeRev — Environment Variables Reference

| Variable | Required in Prod | Scope | Purpose |
|---|---|---|---|
| `DATABASE_URL` | Yes | Server | PostgreSQL connection string (Neon pooled endpoint for serverless runtime). |
| `JWT_SECRET` | Yes (>= 32 chars) | Server | Signs session JWTs (`codeforge_session`) and HMAC-hashes OTP codes. |
| `APP_URL` | Yes | Server | Canonical server origin URL for OAuth callbacks and startup validation. |
| `NEXT_PUBLIC_APP_URL` | Recommended | Client/Server | Public canonical URL for metadata, `sitemap.xml`, and `robots.txt`. |
| `JUDGE0_API_URL` | Yes (or `PISTON_API_URL`) | Server | Judge0-compatible code execution endpoint. For OnlineCompiler.io: `https://api.onlinecompiler.io/api/judge0`. |
| `JUDGE0_API_KEY` | Yes (when Judge0 requires auth) | Server | API key, sent from the server only: `Authorization` for OnlineCompiler.io, `X-RapidAPI-Key` for RapidAPI, otherwise `X-Auth-Token`. |
| `PISTON_API_URL` | Optional fallback | Server | Secondary Piston execution endpoint. |
| `UPSTASH_REDIS_REST_URL` | Yes | Server | Upstash Redis REST URL for shared rate limiting and daily quotas. |
| `UPSTASH_REDIS_REST_TOKEN` | Yes | Server | Upstash Redis REST token. |
| `GITHUB_CLIENT_ID` | Recommended | Server | GitHub OAuth app client ID. |
| `GITHUB_CLIENT_SECRET` | Recommended | Server | GitHub OAuth app client secret. |
| `GOOGLE_CLIENT_ID` | Optional | Server | Google OAuth client ID. |
| `GOOGLE_CLIENT_SECRET` | Optional | Server | Google OAuth client secret. |
| `NEXT_PUBLIC_ENABLE_EMAIL_OTP` | Optional (`false` by default in prod) | Client/Server | Enables email OTP signup/login/reset routes when `true`. |
| `RESEND_API_KEY` | Required when OTP enabled | Server | Resend API key for transactional OTP emails. |
| `RESEND_FROM_EMAIL` | Required when OTP enabled | Server | Verified custom domain sender address in Resend (e.g. `AlgoLamp <noreply@yourdomain.com>`). |
| `GEMINI_API_KEY` / `GEMINI_API_KEY_2` | Recommended | Server | Gemini API keys for hints, reviews, tutor, and interview coach. |
| `FREEMODEL_API_KEY` | Optional | Server | Fallback OpenAI-compatible AI key. |
| `SENTRY_DSN` / `NEXT_PUBLIC_SENTRY_DSN` | Recommended | Server/Client | Sentry error monitoring DSN. |
| `SENTRY_AUTH_TOKEN` / `SENTRY_ORG` / `SENTRY_PROJECT` | Optional (build) | CI/Build | Source-map upload during Vercel builds. |
