# Security Policy

## Supported versions

Only the latest commit on `master` is supported. Fixes are not backported.

## Reporting a vulnerability

Please report privately through GitHub: open the repository's **Security** tab
and choose **Report a vulnerability**. Do not open a public issue for security
problems.

Include what you found, how to reproduce it, and the impact you expect. You
should get a first reply within 7 days. If the report is confirmed, a fix is
prioritised by severity and you will be told when it ships.

## How the app protects users

- **Authentication:** Neon Auth. Session cookies are signed with
  `NEON_AUTH_COOKIE_SECRET` (32+ characters); the browser talks to auth only
  through this app's `/api/auth` proxy.
- **Authorisation:** writes to jobs, housing and legal resources require a
  moderator-level role, checked on the server (`src/lib/rbac.ts`). Community
  posts, applications and legal cases are scoped to their owner in SQL.
- **Input validation:** every API body and id is validated with Zod
  (`src/lib/request-validation.ts`); unknown fields are rejected.
- **Rate limiting:** per-IP limits on the assistant, chat, community replies
  and case writes (`src/lib/rate-limit.ts`). The store is in memory per
  instance; use a shared store such as Redis for multi-instance deployments.
- **Headers:** CSP, HSTS, `X-Frame-Options: DENY`, `nosniff`, a strict
  referrer policy and a restrictive permissions policy (`middleware.ts`).
- **AI safety:** user messages pass OpenAI moderation before generation, and
  the system prompt points people in crisis to 988.
- **Gateway:** admin routes need `GATEWAY_ADMIN_TOKEN` in production and are
  disabled without it; API keys are stored only as SHA-256 hashes.
- **Secrets:** database, auth and AI keys are server-only and never use the
  `NEXT_PUBLIC_` prefix. `.env*.local` and `data/` are git-ignored.

## Known limits

- Criminal-history details are sensitive: never expose them in public API
  responses.
- Moderation fails open when OpenAI is unreachable, so the assistant keeps
  answering during an outage.
