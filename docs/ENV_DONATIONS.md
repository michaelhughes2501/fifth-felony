# Env, auth, donations — Fifth Felony (Open Road)

## Env names the server reads (canonical first, aliases accepted)
- `DATABASE_URL` (pooled; aliases `FIFTH_FELONY_DATABASE_URL`,
  `DATABASE_URL_UNPOOLED` fallback). One Neon DB for this app: pooled for
  runtime, unpooled for migrations.
- `NEON_AUTH_BASE_URL` (alias `FIFTH_FELONY_NEON_AUTH_BASE_URL`) +
  `NEON_AUTH_COOKIE_SECRET` 32+ chars (aliases
  `FIFTH_FELONY_NEON_AUTH_COOKIE_SECRET`, `SESSION_SECRET`).
- Optional AI: `OPENAI_API_KEY` (assistant only; missing key no longer
  crashes env validation), `ANTHROPIC_API_KEY`, `GEMINI_API_KEY`.
- Donations link-out: `DONATE_URL` / `STRIPE_DONATION_LINK` /
  `PAYPAL_DONATE_URL` (empty = `/donate` coming soon, fixes the old 404).

`/api/health` queries the DB and reports `auth`/`donations` configured-or-not
by name only. Rate limiting and error handling live in the API routes/proxy;
verify limits after any host change.

## Secret scan (2026-12-25)
`.env.example` / `.env.local.example` values are placeholders. Legacy
"Supabase" naming is a facade over Neon Auth (`src/lib/supabase-server.ts`);
no `SUPABASE_*` env is read.

## Donations / payments readiness

- Link-out only: no payment SDK is bundled, so no new Data-safety SDK row is
  added. When a real provider link is set, the provider (Stripe/PayPal)
  collects payment details on its own page; update the privacy policy and
  Play Data safety "financial info" answers at that time to disclose that
  donations are processed by that provider.
- Until then the donate page shows an honest coming-soon/disabled state and
  collects nothing. No tax-deductible claim may be made until nonprofit
  registration and IRS 501(c)(3) approval are actually granted; placeholder
  org/EIN/Stripe/PayPal values are not real and must never go live.
- Go-live (owner): create the real Stripe Payment Link or PayPal donate link
  under the real entity, set the env name below on the host, redeploy, and
  test with a real small donation + refund.

## Play reviewer / demo account (owner creates it — no fake prod user ships)

1. In the production app, sign up yourself with a dedicated reviewer email
   you control (e.g. a plus-address on your own inbox) and a strong unique
   password stored in your password manager. Never commit it, never put it
   in `.env.example`, and never reuse a personal password.
2. Complete any age/terms gate and add only harmless sample profile data.
3. Put that email + password ONLY in Play Console > App access (reviewer
   credentials), and note the exact sign-in steps there.
4. Account deletion: the in-app delete path and the public `/delete-account`
   page must both work for that account; test deletion on a throwaway
   account you create the same way, not on the reviewer account itself.
5. Rotate the reviewer password after review if it was shared anywhere else.
   Demo/seed data must never be seeded into production (dev-only fallbacks
   stay off when `NODE_ENV=production`).
