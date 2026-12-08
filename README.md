# Open Road — Reentry Support Platform

A serverless web app connecting formerly incarcerated people with holistic support: **jobs, housing, mental health, legal aid, and community**, plus an AI assistant grounded in a local knowledge base (RAG).

Built with **Next.js 16 (React 19 + TypeScript)**, serverless API routes, **Neon Postgres** (with pgvector) and **Neon Auth**, and **OpenAI** for the assistant (Anthropic and Gemini as optional fallbacks).

---

## What's included

| Area | Status |
|------|--------|
| Landing page + jobs, housing, legal, mental health, community pages | ✅ |
| Neon Auth (email/password) + protected routes | ✅ |
| Jobs / Housing / Legal: searchable, database-backed | ✅ |
| Community forum with replies (sign-in required to post) | ✅ |
| Mental health resources + crisis banners | ✅ |
| AI assistant: RAG over a knowledge base + OpenAI moderation | ✅ |
| Resident dashboard, saved jobs and application tracker | ✅ |
| Legal case tracker and reentry tools (budget, sentence, readiness) | ✅ |
| Provider portal (`/admin`): create/edit/delete jobs, housing, legal | ✅ |
| Role-based access + per-IP rate limits | ✅ |
| API gateway with scoped keys (`/gateway`, see GATEWAY.md) | ✅ |

---

## Launch status (checked Dec 1, 2026)

| Check | Result |
|-------|--------|
| `npm ci` + `npm audit --audit-level=high` | ✅ 0 vulnerabilities |
| `npm run typecheck` | ✅ 0 errors |
| `npm test` (Vitest + `node --test`) | ✅ 35 tests: validation, reentry tools, real RBAC + rate limiter, job-route role checks, gateway admin token |
| `npm run build` | ✅ 26 pages + API routes |
| Production server smoke test (`.next/standalone/server.js`) | ✅ pages 200, `/dashboard` + `/admin` redirect to `/login`, writes 401 when signed out, assistant/chat return 429 after their hourly limit, security headers present |
| GitHub Actions | ❌ Not running: every job is rejected because the GitHub account is locked over billing. Workflows are fine; fix billing and they run. |
| Deployment | ❌ **Not deployed.** No Vercel project and no Render service is connected to this repo. |

| Database migrations (Dec 8 sweep) | ✅ Both migrations apply to Postgres 16 + pgvector through the local Neon proxy, re-runs say "Already applied", resource seed loads |
| Docker Compose (Dec 8 sweep) | ✅ Fixed: the image couldn't run `scripts/migrate-neon.mjs` (driver missing from the standalone output), so the container crash-looped. Local stack serves 200 on pages and `/api/health`, `/api/jobs`, `/api/housing`, `/api/community` with real rows |
| AI fallback (Dec 8 sweep) | ✅ `/api/assistant` answers in `static` mode without `OPENAI_API_KEY` and returns 429 after 30/hour. `/api/chat` without a key answers "temporarily unavailable" |
| Backups and restore | ❌ Not verified. Neon has point-in-time restore; test a branch restore before launch |

What can't be proven here, because it needs real credentials: sign-in through Neon Auth and live AI replies. Those need the environment variables below and a migrated Neon database.

### To launch

1. Fix GitHub billing so CI runs again.
2. Create the host project (Vercel: import this repo; or Docker: `docker build` + `docker run -p 3002:3002`).
3. Set `DATABASE_URL`, `NEON_AUTH_BASE_URL`, `NEON_AUTH_COOKIE_SECRET`, `OPENAI_API_KEY` and `GATEWAY_ADMIN_TOKEN` in the host.
4. Run `npm run db:migrate` (and the seed scripts) against the Neon database.
5. Make the first admin by setting `profiles.role = 'admin'` for your account.
6. Check `GET /api/health` returns `ok`.

`vercel.json` deploys only this app. It used to also build `defunct_apps/fifth-felony-master_main`, which never received traffic and failed every Vercel deploy (`ENOENT ... middleware.js.nft.json`), so no production deploy had ever succeeded.

---

## 1. Prerequisites

- Node 22 (CI uses 22; Node 20+ works)
- A [Neon](https://neon.tech) project with Neon Auth enabled
- An [OpenAI API key](https://platform.openai.com)

## 2. Configure environment

```bash
cp .env.example .env.local
```

`.env.example` lists every variable the code reads, which ones are required, and what happens when one is missing.

## 3. Set up the database

With `DATABASE_URL` set in `.env.local`:

```bash
npm run db:migrate          # applies neon/migrations/*.sql in order, tracked in app_migrations
npm run db:seed:resources   # sample jobs, housing, and legal resources
npm run db:seed             # AI knowledge base for RAG (needs OPENAI_API_KEY)
```

## 4. Run locally

```bash
npm install
npm run dev                 # http://localhost:3002
```

### With Docker, no Neon account

`docker-compose.local.yml` adds Postgres (with pgvector) behind a local Neon
HTTP/WebSocket proxy. The app container applies migrations on start.

```bash
docker compose -f docker-compose.yml -f docker-compose.local.yml up --build
docker compose -f docker-compose.yml -f docker-compose.local.yml run --rm app node scripts/seed-resources-neon.mjs
docker compose -f docker-compose.yml -f docker-compose.local.yml down -v
```

Against your real Neon database: `DATABASE_URL=postgres://... docker compose up --build`.
Neon Auth variables are optional; without them sign-in is off and public pages work.
`NEON_LOCAL_PROXY` (set only by the local file) points the Neon driver at the proxy; never set it in production.
Behind antivirus or a TLS-intercepting proxy: `docker build --secret id=ca,src=/path/to/ca.crt .`

Verify before shipping:

```bash
npm run typecheck && npm test && npm run build
```

## 5. Deploy

- **Vercel:** import the repo, add the environment variables under **Project → Settings → Environment Variables**, deploy.
- **Docker:** `docker build -t fifth-felony . && docker run -p 3002:3002 --env-file .env.local fifth-felony`. The image runs the standalone server (`node server.js`).

---

## Architecture (MVC)

The codebase follows a Model–View–Controller separation. In the Next.js App
Router, routing and rendering belong to `app/`, so views are the pages and
components; models and controllers are explicit layers underneath.

```
src/
├─ types/                 # Shared domain types + Result<T>
├─ models/                # MODEL — data access (CRUD) per resource
│  ├─ job.model.ts
│  ├─ housing.model.ts
│  ├─ legal.model.ts
│  ├─ community.model.ts
│  └─ application.model.ts
├─ controllers/           # CONTROLLER — validation, auth, business logic
│  ├─ job.controller.ts
│  ├─ housing.controller.ts
│  ├─ legal.controller.ts
│  ├─ community.controller.ts
│  ├─ application.controller.ts
│  └─ chat.controller.ts  # RAG pipeline + moderation guardrails
├─ app/                   # VIEW (routes/pages) + thin API routes
│  ├─ api/                #   routes only parse req → call controller → respond
│  │  ├─ jobs/route.ts          (GET list, POST create)
│  │  ├─ jobs/[id]/route.ts     (GET, PATCH, DELETE)
│  │  └─ …same shape for housing, legal, community, applications, chat
│  ├─ jobs/ housing/ legal/ …   # page views
│  └─ layout.tsx, page.tsx, globals.css
├─ components/            # VIEW — reusable UI
└─ lib/                   # Neon, Neon Auth, AI gateway, RBAC, rate limiting (infrastructure)
```

**Request flow:** `page/route (view)` → `controller (logic)` → `model (data)` → Neon Postgres.
Controllers return a `Result<T>` (`{ ok, data }` or `{ ok, error, status }`),
so routes never need their own try/catch and error handling stays consistent.

### REST API (full CRUD)

| Resource | Collection | Item |
|----------|-----------|------|
| Jobs | `GET /api/jobs` · `POST /api/jobs` | `GET/PATCH/DELETE /api/jobs/[id]` |
| Housing | `GET /api/housing` · `POST /api/housing` | `GET/PATCH/DELETE /api/housing/[id]` |
| Legal | `GET /api/legal` · `POST /api/legal` | `GET/PATCH/DELETE /api/legal/[id]` |
| Community | `GET /api/community` · `POST /api/community` | `PATCH/DELETE /api/community/[id]` |
| Applications | `GET /api/applications` · `POST /api/applications` | `PATCH/DELETE /api/applications/[id]` |
| Chat (AI) | `POST /api/chat` | — |

Writes to public resource tables (jobs/housing/legal) need a `moderator`, `provider`,
`admin` or `super_admin` role, checked on the server by `requireRole()` in
`src/lib/rbac.ts`. Community posts, applications and legal cases are scoped to
the signed-in user in their SQL queries.

---

## Original architecture notes

- **Modular monolith** — one Next.js app, internally separated by domain
  (matches the guide's "scale when you need to" recommendation). API routes can
  later be peeled into dedicated services.
- **Security** — role checks on every resource write, owner-scoped SQL for
  user data, per-IP rate limits on the assistant, chat and replies, and CSP /
  HSTS / frame-deny headers from `middleware.ts`. Database and auth secrets are
  server-only.
- **AI guardrails** — every user message passes OpenAI moderation before the
  LLM; the system prompt enforces no legal/medical advice and surfaces the 988
  crisis line. Answers are grounded in retrieved knowledge docs to reduce
  hallucination.

## Provider portal & roles

`/admin` is a tabbed portal to create, edit, and delete jobs, housing, and
legal resources. Middleware sends signed-out visitors to `/login`; the page
shows the portal to `provider`, `moderator`, `admin` and `super_admin` roles,
and the APIs enforce the same rule on every write.

## Next steps (roadmap)

- Real-time community updates
- External job-board API integration (e.g. Honest Jobs)
- SMS reminders via Twilio; Stripe for employer subscriptions
