# Production readiness checklist

Each item has three parts:

- **Check**: what to look at or run. Commands assume a Unix-like shell from the project root;
  exclude `node_modules`, `.next`, `dist`, `build`, `.venv` and similar from greps.
- **Status**: how to choose Done / Partial / Not done / N/A.
- **Fix**: the cheapest reasonable fix. Tools named are examples, not endorsements.

Groups: [1 Code and delivery](#1-code-and-delivery) · [2 Access and accounts](#2-access-and-accounts) ·
[3 Data and money](#3-data-and-money) · [4 Observability](#4-observability) ·
[5 User experience](#5-user-experience) · [6 Domain, email and discoverability](#6-domain-email-and-discoverability) ·
[7 Legal and privacy](#7-legal-and-privacy) · [8 AI and LLM features](#8-ai-and-llm-features)

---

## 1. Code and delivery

### 1.1 Secrets kept out of the repo
- **Check**:
  - `git ls-files | grep -iE '(^|/)\.env($|\.)|\.pem$|\.key$|credentials|service-account|secrets?\.(json|ya?ml)'` (anything other than `.env.example` / `.env.sample` is a problem).
  - `.gitignore` covers `.env*` (with an exception for the example file).
  - Search the working tree for key shapes: `git grep -nE '(sk-[A-Za-z0-9_-]{20,}|sk_live_[A-Za-z0-9]{20,}|rk_live_|AKIA[0-9A-Z]{16}|AIza[0-9A-Za-z_-]{35}|ghp_[A-Za-z0-9]{36}|xox[baprs]-|-----BEGIN [A-Z ]*PRIVATE KEY-----|eyJhbGciOi[A-Za-z0-9_-]{20,})'`.
  - Search history, not just the current tree: `git log -p --all -S 'sk-' -- . ':!*.lock' | head -100`, and repeat for other prefixes found above; `git log --all --diff-filter=A --name-only --format= | grep -iE '\.env($|\.)|\.pem$|\.key$'`.
  - Client-exposed env vars: grep for `NEXT_PUBLIC_`, `VITE_`, `PUBLIC_`, `EXPO_PUBLIC_`, `REACT_APP_` and confirm none hold a secret (service-role keys, private API keys).
  - If available, run a scanner locally: `npx gitleaks detect` or `trufflehog git file://. --only-verified`.
- **Status**: Done if no secrets in tree or history, `.env*` ignored, and no secret in a public env var. Not done if any secret is in the tree, history, or a client bundle. Partial if `.gitignore` is right but a secret sits in history.
- **Fix**: move values to the host's env settings, add `.env*` and `!.env.example` to `.gitignore`, keep an `.env.example` with names only. Then treat any committed secret as leaked (1.2).

### 1.2 Leaked keys rotated
- **Check**: for every secret found in 1.1 (tree, history, client bundle, or pasted in an issue/log), ask whether it has been revoked and replaced. Check the commit date versus the provider's key creation date if the user can see it.
- **Status**: N/A if 1.1 found nothing. Done if every exposed key was rotated after exposure. Not done otherwise (always "Before launch").
- **Fix**: rotate in the provider console first, update env vars, redeploy, then optionally clean history with `git filter-repo` (ask first; it rewrites history). Removing from history without rotating does not help.

### 1.3 Dependency audit
- **Check**: `npm audit --omit=dev` / `pnpm audit --prod` / `yarn npm audit`; `pip-audit`; `govulncheck ./...`; `bundle audit`. Also look for `.github/dependabot.yml` or `renovate.json`, and a committed lockfile.
- **Status**: Done if no high/critical in production deps (or each is assessed as unreachable) and updates are automated. Partial if clean but no automation, or only low/moderate issues. Not done if high/critical issues are reachable or there is no lockfile.
- **Fix**: `npm audit fix` (review the diff), upgrade the flagged packages, commit the lockfile, add Dependabot or Renovate (free on GitHub).

### 1.4 CI/CD pipeline
- **Check**: `.github/workflows/*.yml`, `.gitlab-ci.yml`, `.circleci/`, `bitbucket-pipelines.yml`, `azure-pipelines.yml`; host git integration (`vercel.json`, `netlify.toml`, Render/Fly/Cloudflare config). Read the workflows: do they install, lint, type-check, test and build on pull requests? Does a deploy happen only from the main branch?
- **Status**: Done if every PR/push runs at least build + tests and deploys are automatic from a protected branch. Partial if deploys are automatic but nothing is checked first, or checks exist but do not block. Not done if deploys are manual from a laptop with no checks.
- **Fix**: one GitHub Actions workflow running `npm ci && npm run lint && npm run typecheck && npm test && npm run build` on `pull_request` and `push` to main; turn on branch protection requiring it.

### 1.5 Unit tests
- **Check**: test config and files (`vitest.config.*`, `jest.config.*`, `pytest.ini`, `**/*.test.*`, `**/*.spec.*`, `tests/`, `__tests__/`); a `test` script in `package.json`. Run the test command and record the result. Note which logic is covered (pricing, auth checks, data transforms).
- **Status**: Done if tests run green and cover the core business logic. Partial if a few tests exist or some fail. Not done if none.
- **Fix**: start with tests for money, permissions and data-changing functions; Vitest or pytest are quick to add.

### 1.6 Smoke tests
- **Check**: an end-to-end or post-deploy check that loads key pages and hits a health endpoint: Playwright/Cypress specs, a `smoke` script, a CI step that `curl`s the deployed URL, or a `/api/health` route.
- **Status**: Done if something automatically verifies the deployed app boots and the main flow works after each deploy. Partial if it exists but is run by hand. Not done if none.
- **Fix**: a single Playwright test that opens the home page, signs in with a test account and loads the main screen, run against the preview URL in CI; plus a `/api/health` route that checks the DB connection.

### 1.7 Regression tests
- **Check**: tests that pin behaviour of past bugs (look in git log for "fix" commits and whether a test came with them: `git log --oneline -i --grep=fix | head -20`, then `git show --stat <sha>`), and an E2E suite covering the main user journeys.
- **Status**: Done if the main journeys (sign up, core action, payment if any) have E2E coverage that runs in CI. Partial if some journeys are covered or the suite is not in CI. Not done if none.
- **Fix**: add an E2E test per main journey, and a test with each bug fix from now on.

### 1.8 Staging environment
- **Check**: separate env configs (`.env.staging`, host preview deployments, a `staging` branch or workflow), a separate database/project for non-production, separate third-party keys (test mode for payments).
- **Status**: Done if changes can be tried on a production-like environment with its own data and keys. Partial if preview deploys exist but share the production database or live payment keys. Not done if all testing happens on production.
- **Fix**: use the host's preview deployments with a separate database branch/project and test-mode keys.

### 1.9 Rollback plan
- **Check**: can the previous version be restored quickly? Host instant rollback (Vercel/Netlify/Render/Fly keep prior deploys), tagged releases, Docker image tags, and how DB migrations are handled (`migrations/` with down scripts, or expand-then-contract practice). Look for a `RUNBOOK.md`/`docs/` note.
- **Status**: Done if there is a known, tried way to roll back code, and migrations are backward compatible or reversible. Partial if the host supports rollback but nobody has tried it or migrations are destructive. Not done if a rollback would mean rebuilding by hand.
- **Fix**: write three lines in the README on how to roll back on the host; practise once on a preview; avoid destructive migrations in the same deploy as the code that needs them.

### 1.10 README
- **Check**: `README.md` exists and covers what the app is, how to run it locally, the env vars (or a pointer to `.env.example`), how to test, how to deploy and roll back.
- **Status**: Done if a new developer could run and deploy from it. Partial if it is the framework's default README or misses setup/deploy. Not done if missing.
- **Fix**: replace the template README with those five sections.

---

## 2. Access and accounts

### 2.1 Auth on every endpoint
- **Check**: list every server entry point and confirm each one checks the caller:
  - Next.js: `app/**/route.{ts,js}`, `pages/api/**`, files with `"use server"` (server actions), `middleware.ts` matcher.
  - Others: Express/Fastify/Hono routers, `api/` and `functions/` folders (Netlify, Vercel, Firebase), Supabase Edge Functions (`supabase/functions/`), Django/Flask views.
  - For each handler, find the session/user check (`auth()`, `getServerSession`, `getUser`, `currentUser`, `verifyIdToken`, `@login_required`, JWT verify). Check that it also checks **ownership** (the record belongs to that user), not just "logged in".
  - Databases reachable from the browser: Supabase tables need RLS enabled with policies (`grep -rn "enable row level security" supabase/migrations`); Firebase needs `firestore.rules`/`storage.rules` that are not `allow read, write: if true`.
  - Webhooks must verify signatures (Stripe `constructEvent`, Razorpay signature check, etc.).
  - Admin routes must check role, not only login.
- **Status**: Done if every non-public handler authenticates and authorises, RLS/rules are on, and webhooks verify signatures. Partial if most are covered but one or more are not. Not done if any handler that reads or writes user data is open. N/A only for fully static sites with no server code or database.
- **Fix**: a shared `requireUser()` helper used at the top of every handler; enable RLS on every table; add signature verification to webhooks. List the specific open routes in the report.

### 2.2 Rate limiting
- **Check**: grep for `ratelimit`, `rate-limit`, `@upstash/ratelimit`, `express-rate-limit`, `slowapi`, `django-ratelimit`, host/WAF rules (Cloudflare, Vercel Firewall), and provider-level limits on auth (Supabase/Firebase/Clerk have some built in). Focus on login, signup, password reset, OTP, contact forms, and any route that costs money (LLM calls, SMS, email).
- **Status**: Done if sensitive and costly routes are limited per IP and/or user. Partial if only auth is covered by the provider, or limits exist but not on costly routes. Not done if none.
- **Fix**: a per-IP + per-user limiter on costly routes (Upstash Ratelimit free tier, or an in-memory/DB counter for a single instance); a CAPTCHA (Cloudflare Turnstile is free) on public forms.

### 2.3 Password reset
- **Check**: a forgot-password page and flow (provider's reset method or custom token with expiry); tokens are single-use, expire, and the response does not reveal whether the email exists.
- **Status**: N/A if login is passwordless only (magic link, OTP, OAuth/social only) or there are no accounts. Done if the flow works end to end. Partial if it exists but tokens never expire, leak account existence, or the email template is the provider default with a broken redirect URL. Not done if users with passwords cannot reset.
- **Fix**: use the auth provider's built-in reset with the production site URL set as redirect.

### 2.4 Email verification
- **Check**: sign-up requires confirming the email (provider setting like Supabase "Confirm email", Firebase `sendEmailVerification`, custom token), and unverified users cannot do things that matter (send emails, invite, pay out).
- **Status**: N/A if there are no email accounts (OAuth only, or no accounts). Done if verification is required. Partial if sent but not enforced. Not done if not sent.
- **Fix**: turn on the provider's confirm-email setting and gate sensitive actions on the verified flag.

### 2.5 Account and data deletion
- **Check**: a way for users to delete their account (settings page, API route, or documented support process), and that it removes or anonymises their rows, files in storage, and records in third parties (payments customer, email list, analytics). Check foreign keys for `ON DELETE CASCADE` or explicit cleanup.
- **Status**: N/A if there are no user accounts and no personal data stored. Done if self-serve or a documented process deletes data everywhere. Partial if the auth user is deleted but data or files remain. Not done if there is no way. (App stores require in-app deletion for apps with accounts; many privacy laws require deletion on request.)
- **Fix**: a "Delete account" action that calls one server function to delete storage objects, rows, then the auth user; list third parties to clean in the privacy policy.

---

## 3. Data and money

### 3.1 Database backups
- **Check**: what the database is and its plan. Managed providers differ: some free tiers have no point-in-time recovery or no downloadable backups. Look for backup scripts (`pg_dump` in a workflow or cron), `supabase/` config, host backup settings. Usually needs the user to confirm in the console.
- **Status**: N/A if the app stores no data of its own. Done if automatic backups run, are kept off the primary, and the retention is known. Partial if relying on a provider's backups without knowing retention or with none on the current plan. Not done if none. Unverified if it lives only in a console you cannot see.
- **Fix**: a nightly GitHub Action running `pg_dump` (or the provider CLI) to encrypted storage, or upgrading to a plan with daily backups/PITR.

### 3.2 Restore tested
- **Check**: has anyone restored a backup into a fresh database and checked the app works against it? Look for a restore script or runbook; ask the user.
- **Status**: N/A when 3.1 is N/A. Done if a restore was tried and documented. Partial if a script exists but was never run. Not done otherwise. (A backup never restored is an untested assumption.)
- **Fix**: restore the latest backup into a scratch database once, time it, write the steps in the README.

### 3.3 Spend caps and billing alerts
- **Check**: list every paid or metered service from the code and env vars (cloud host, database, LLM APIs, email/SMS, maps, storage, CDN). For each: is there a hard cap or budget alert? Look for usage limits in code (max tokens, max requests per user). Usually needs the user to confirm.
- **Status**: Done if every metered service has a cap or alert, and costly endpoints are rate limited (2.2). Partial if some do. Not done if none, especially for LLM, SMS, or serverless with auto-scaling. Unverified if only visible in consoles.
- **Fix**: set monthly budgets/alerts in each console (most have them free: cloud budgets, OpenAI/Anthropic usage limits, Vercel spend management); add per-user quotas in code for LLM calls.

### 3.4 Concurrency, double submits and idempotency
- **Check**: anything two people (or two tabs, retries, or a webhook plus a browser callback) can do at the same time. Find each:
  - **Limited things**: stock, seats, booking slots, coupon uses, account balances, unique usernames. Is the check-and-take atomic in the database (a conditional `UPDATE ... WHERE stock >= n`, `SELECT ... FOR UPDATE` in a transaction, a `UNIQUE` constraint, a single SQL function), or is it "read, check in app code, then write" (a race)? `grep -rnE "stock|quantity|capacity|seats|slots|balance|uses" src app lib supabase prisma db | head`
  - **Payments**: the success callback and the provider webhook usually both arrive. Does marking an order paid happen once (an update guarded by the current status, or a unique payment id), and do side effects (emails, stock, fulfilment) run only on that first transition? Are webhook events de-duplicated by event id (unique column or processed-events table)?
  - **Double clicks and retries**: submit buttons disabled while pending; create endpoints that accept an idempotency key or are naturally idempotent; client retries that can't create two orders.
  - **Holds and timeouts**: if items are reserved during payment, what happens when payment arrives after the hold expired, or two holds overlap?
  - **Jobs**: crons and queues that could run twice at once (overlapping schedules, retries) and need a lock or idempotent work.
  - **Tests**: is there a test that fires concurrent requests (e.g. 20 parallel bookings for 1 slot) and asserts exactly one wins?
- **Status**: N/A if the app has no limited resources, payments or shared writes. Done if every limited resource is taken atomically in the database, payment state changes once with side effects tied to that change, webhooks are de-duplicated, and there's at least one concurrency test. Partial if some are atomic but others read-check-write in app code, or nothing is tested. Not done if stock/bookings/payments are checked in app code only, or webhooks can double-process.
- **Fix**: move the check-and-take into one SQL statement or function (conditional update, row lock, or unique constraint); guard state changes with `WHERE status = 'pending'` and act only when a row was updated; store webhook event ids with a unique constraint; disable buttons while pending and add an idempotency key to create endpoints; write one parallel-requests test per limited resource.

### 3.5 Test data kept apart from real data
- **Check**: whether test activity can end up next to real data. Common cases: preview or local environments pointing at the production database; payment providers in test mode writing orders to the same tables; team members' test accounts in the production user list; seed or demo data loaded into production.
  - Shared database? Compare database env vars across environments (`.env*`, host env settings): same project/URL for preview and production means shared.
  - Is each record marked? Look for a column like `test`, `livemode`, `is_test`, `environment` on orders/payments, and how it's set. It must be set on the server from something the client can't fake (the payment provider's key mode, e.g. `sk_test_` / `rzp_test_` prefixes or the provider's `livemode` field), never from a request parameter.
  - Test users: a way to flag staff/test accounts (`is_test`, a role, an email allow-list) if their activity would skew numbers.
  - Where real-only views matter: revenue reports and exports, analytics and dashboards, admin order queues (staff shouldn't pack test orders), capacity counts (delivery slots, stock reservations), customer emails and notifications, accounting/tax exports.
- **Status**: N/A if every non-production environment has its own database and payment keys, and nobody tests in production. Done if test records and test users are flagged server-side and excluded (or clearly labelled) everywhere real numbers or real work come from. Partial if a flag exists but some reports, queues, emails or capacity counts still include test data, or old test rows were never marked. Not done if test and real data are mixed with no way to tell them apart.
- **Fix**: either separate the environments (own database and test keys for preview/local), or add a server-set `test` flag (from the payment key mode, or a test-account list), back-fill existing test rows, filter it out of reports, exports, queues and capacity counts, and prefix notifications from test records with `[TEST]`.

---

## 4. Observability

### 4.1 Error tracking
- **Check**: an error tracking SDK initialised on server and client (`@sentry/*`, `sentry.*.config.*`, `instrumentation.ts`, Bugsnag, Rollbar, Honeybadger, PostHog error tracking, Highlight). Check that source maps are uploaded and the DSN is set in production env.
- **Status**: Done if both client and server errors are captured in production. Partial if only one side or only `console.error`. Not done if none.
- **Fix**: add one error tracker on its free tier using the framework's official wizard (for example `npx @sentry/wizard@latest -i nextjs`).

### 4.2 Logging
- **Check**, in four parts:
  1. **Coverage of the paths that matter.** List the critical flows (sign-up and sign-in, checkout and payment, payment webhooks and callbacks, refunds, bookings, emails/SMS, background jobs and crons, admin changes to money or stock). Open each handler and confirm it logs the outcome (success with ids, and every failure). Routes that touch money or third parties and log nothing are the main finding.
     - Handlers with no logging at all: `for f in $(grep -rlE "export (async )?function (GET|POST|PUT|PATCH|DELETE)" app src/app 2>/dev/null); do grep -qE "console\.|log(ger)?\." "$f" || echo "$f"; done`
     - Silently swallowed errors: `grep -rnE "catch *(\([^)]*\))? *\{ *\}" src app lib` and `catch` blocks that only `return`; database calls whose `error` is never read (Supabase/Prisma result destructured without `error`).
     - Signature or auth failures on webhooks that return 401 without a log line (attacks and misconfigured secrets both look like this).
  2. **Structure.** One line per event, machine-readable (JSON or key=value), with an event name and ids (order, payment, user id, request id), so a payment can be followed end to end. pino, winston, structlog or a small `log.info(event, data)` helper are all fine.
  3. **No sensitive data.** No passwords, tokens, API keys, full card data, OTPs; keep personal data (names, phones, addresses, emails) out of logs unless there is a reason and a retention limit. `grep -rnE "console\.(log|info|error)\(.*(password|token|secret|authorization|otp|card)" src app lib`
  4. **Retention.** Where logs end up and for how long. Many hosts keep runtime logs only briefly on free plans (minutes to a day). Logs that vanish before anyone looks don't count.
- **Status**: Done if every critical flow logs its outcome and failures, structured, without sensitive data, kept somewhere searchable for at least several days. Partial if logging exists but critical paths (payments, webhooks, jobs) are missing, errors are swallowed, or logs only live in the host's short live tail. Not done if the app logs nothing meaningful.
- **Fix**: add a tiny structured logger and log the start, success and every failure of each critical flow with ids only; read and log `error` from every database call; send logs to the error tracker's log product or a free log drain (Axiom, Better Stack, Grafana Loki); scrub sensitive fields.

### 4.3 Alerting
- **Check**: something notifies a human (email, Slack, SMS) when errors spike, the site is down, a job fails, or spend jumps. Look at error tracker alert rules, uptime monitor contacts, CI failure notifications, cron failure handling.
- **Status**: Done if errors and downtime page someone who will see it. Partial if alerts go to an unwatched inbox or only cover one of those. Not done if nobody is told.
- **Fix**: error-rate and new-issue alerts in the error tracker, uptime alerts to a phone, budget alerts (3.3) to the same place.

### 4.4 Uptime monitoring
- **Check**: an external check hitting the site and a health endpoint every few minutes (UptimeRobot, Better Stack, Checkly, Cronitor, Grafana synthetic monitoring, a GitHub Action on a schedule). Look for a `/api/health` or `/healthz` route.
- **Status**: Done if an external monitor checks the production URL and alerts. Partial if it only checks the home page of a static CDN while the API/DB is unchecked. Not done if none. Unverified if configured outside the repo.
- **Fix**: add a health route that touches the DB; point a free uptime monitor at it at 5-minute intervals.

### 4.5 Performance monitoring
- **Check**: real-user metrics (Vercel Speed Insights, Cloudflare Web Analytics, `web-vitals` package reporting to analytics, Sentry performance/tracing, OpenTelemetry), and slow-query visibility on the database. Run Lighthouse on key pages locally if a URL is available: `npx lighthouse <url> --only-categories=performance --quiet --chrome-flags="--headless"`.
- **Status**: Done if Core Web Vitals and slow server/DB calls are tracked in production. Partial if only one-off Lighthouse runs. Not done if nothing.
- **Fix**: enable the host's speed insights or report `web-vitals` to analytics; turn on tracing sample rate in the error tracker; check the DB provider's slow query view.

### 4.6 Analytics
- **Check**: a product/web analytics script or SDK (Plausible, Umami, PostHog, GA4, Vercel Analytics, Cloudflare Web Analytics), whether key events are tracked (sign-up, activation, purchase), and whether it respects cookie consent (7.2).
- **Status**: Done if page views and the main conversion events are tracked. Partial if only page views. Not done if none. (It is a product question, never "Before launch" unless the user says launch success depends on it.)
- **Fix**: a privacy-friendly cookieless analytics tool plus three custom events for the main funnel.

---

## 5. User experience

### 5.1 Real 404, 500, empty and loading states
- **Check**:
  - 404: `app/not-found.tsx`, `pages/404.*`, `404.html`, framework equivalents; and that unknown IDs in dynamic routes call `notFound()` / return 404 instead of crashing.
  - 500: `app/error.tsx` and `app/global-error.tsx`, `pages/_error.*` / `pages/500.*`, React error boundaries, server error handlers that do not leak stack traces.
  - Loading: `loading.tsx`, skeletons/spinners, disabled buttons while submitting.
  - Empty: lists and dashboards render a helpful message when there is no data (grep for `.length === 0` or "No ... yet" text near list components).
  - If a URL is available, `curl -s -o /dev/null -w "%{http_code}" <url>/this-does-not-exist` should return 404, not 200 or 500.
- **Status**: Done if all four exist on the main screens and unknown URLs return 404. Partial if some are framework defaults or missing on key screens. Not done if errors show a blank page or stack trace.
- **Fix**: add branded not-found and error pages, a loading state per data-fetching page, and an empty state per list.

### 5.2 Works on multiple devices and browsers
- **Check**: viewport meta tag; responsive CSS (Tailwind breakpoints, media queries); no fixed widths on main containers (`grep -rnE "w-\[[0-9]{4}px\]|width:\s*[0-9]{4}px"`); touch targets; any Playwright projects for mobile/WebKit. If a browser tool is available, load key pages at about 375px, 768px and 1280px wide.
- **Status**: Done if key flows were checked on a phone, a tablet width and desktop, and in Safari/WebKit as well as Chromium. Partial if desktop only or one browser. Not done if layouts break on mobile.
- **Fix**: test main flows at three widths; add a Playwright WebKit + mobile project to CI.

### 5.3 Works on slow networks
- **Check**: page weight and JS size (run the build and read the output sizes, e.g. Next.js build route table; or Lighthouse with throttling); loading states (5.1); request timeouts and retries on fetches; whether a form double-submits when slow (button disabled while pending); large unoptimised assets in `public/`.
- **Status**: Done if main pages are usable on a throttled "Slow 4G" profile and forms handle slow responses. Partial if heavy pages or no pending states. Not done if the app hangs or double-submits.
- **Fix**: test in DevTools with network throttling; code-split heavy components; disable submit while pending; compress assets (5.5).

### 5.4 Accessibility
- **Check**: `lang` on `<html>`; images have `alt`; inputs have labels; buttons are `<button>` not clickable `div`s (`grep -rn "<div[^>]*onClick"`); visible focus styles (no blanket `outline: none`); colour contrast; keyboard navigation through the main flow; an a11y lint rule (`eslint-plugin-jsx-a11y`). If a URL is available: `npx @axe-core/cli <url>` or Lighthouse accessibility category.
- **Status**: Done if automated checks pass with no serious issues and the main flow works by keyboard. Partial if a few serious issues. Not done if forms are unlabelled or the flow is mouse-only.
- **Fix**: fix axe "serious/critical" findings first; add `eslint-plugin-jsx-a11y`.

### 5.5 Image optimisation
- **Check**: framework image component use (`next/image`, `astro:assets`, `@nuxt/image`) versus raw `<img>`; large files: `find public static assets -type f \( -iname '*.png' -o -iname '*.jpg' -o -iname '*.jpeg' -o -iname '*.gif' \) -size +300k 2>/dev/null`; modern formats (WebP/AVIF); `width`/`height` set; `loading="lazy"` below the fold; user uploads resized on upload or by a CDN.
- **Status**: Done if images are served sized and compressed in modern formats. Partial if the component is used but source files are huge or uploads are not resized. Not done if multi-MB images ship to users.
- **Fix**: use the framework image component; compress source files (Squoosh, `sharp`); resize uploads.

### 5.6 Caching
- **Check**: static assets have long-lived `Cache-Control` with hashed filenames (usually framework default); HTML/API caching set deliberately (`headers()` in `next.config.*`, `revalidate`, `Cache-Control` in handlers, CDN rules in `vercel.json`/`netlify.toml`/`_headers`); expensive queries or LLM results cached where safe; no private data cached publicly (watch for `public` cache headers on per-user responses). With a URL: `curl -sI <url>/ | grep -i cache-control`.
- **Status**: Done if static assets are cached long, dynamic pages have intentional rules, and per-user data is never publicly cached. Partial if defaults only. Not done if user-specific responses are publicly cacheable (that one is "Before launch").
- **Fix**: set `private, no-store` on per-user responses; use ISR/revalidate or CDN caching for public pages.

---

## 6. Domain, email and discoverability

### 6.1 Custom domain and SSL
- **Check**: production URL in config/env (`NEXT_PUBLIC_SITE_URL`, `metadataBase`, `site` in Astro config, CNAME file); with a URL: `curl -sI http://<domain>` redirects to `https://`; `curl -sI https://<domain>` succeeds; `www` and apex both resolve to one canonical host; HSTS header present. Cert details: `openssl s_client -connect <domain>:443 -servername <domain> </dev/null 2>/dev/null | openssl x509 -noout -dates -issuer`.
- **Status**: Done if the app is on its own domain, HTTPS only, one canonical host, and certs auto-renew (most hosts do). Partial if HTTP does not redirect or both www and apex serve separately. Not done if it only lives on a `*.vercel.app`-style subdomain (fine for a beta; say so).
- **Fix**: add the domain in the host, set DNS, redirect the non-canonical host, enable HSTS.

### 6.2 Email authentication (SPF, DKIM, DMARC)
- **Check**: does the app send email from its own domain (auth emails, receipts, notifications)? Find the sending provider and from-address in code/env. Then: `dig +short TXT <domain>` (SPF `v=spf1 ...` including the provider), `dig +short TXT _dmarc.<domain>` (`v=DMARC1; p=...`), and DKIM selector records from the provider's docs (`dig +short TXT <selector>._domainkey.<domain>`). On Windows use `nslookup -type=TXT <name>`.
- **Status**: N/A if the app sends no email, or only from the provider's own domain (then note that deliverability and branding suffer; auth providers' default senders are often heavily rate limited). Done if SPF, DKIM and DMARC are all present and the provider shows the domain verified. Partial if one or two are missing or DMARC is missing. Not done if none.
- **Fix**: verify the domain in the email provider, add the records it gives you, start DMARC at `p=none` with a report address, then tighten.

### 6.3 SEO and answer-engine basics (sitemap, robots.txt, structured data)
- **Check**:
  - Sitemap: `app/sitemap.ts`, `public/sitemap.xml`, `next-sitemap.config.js`, `@astrojs/sitemap`; with a URL: `curl -s <url>/sitemap.xml | head`.
  - Robots: `app/robots.ts`, `public/robots.txt`; it should allow public pages, reference the sitemap, and not `Disallow: /` in production. Staging/previews should be `noindex`.
  - Per-page metadata: unique `<title>` and meta description (`export const metadata`, `generateMetadata`, `<Head>`), canonical URLs.
  - Structured data: `application/ld+json` scripts (Organization, Product, Article, FAQ, BreadcrumbList as fits the site).
  - Content is server-rendered for public pages (view-source shows the text, not an empty `<div id="root">`).
  - Answer engines (AI search): clear, factual page text that answers the questions users ask, an about page, and optionally an `llms.txt`.
- **Status**: N/A for apps entirely behind login (then only check that the login/marketing page has a title, description and `noindex` where it should). Done if sitemap, robots, unique metadata and relevant structured data exist and public content is server-rendered. Partial if some are missing. Not done if none or `Disallow: /` / `noindex` in production.
- **Fix**: add `sitemap` and `robots` routes, per-page metadata, one JSON-LD block per page type; submit the sitemap in Google Search Console and Bing Webmaster Tools. (For a full audit use the `seo-audit` skill.)

### 6.4 OG images and favicon
- **Check**: `app/favicon.ico`, `app/icon.*`, `app/apple-icon.*`, `public/favicon.*`, `<link rel="icon">`, web manifest; Open Graph and Twitter tags (`openGraph` in metadata, `og:image`, `opengraph-image.*`, `twitter-image.*`); `metadataBase` or absolute image URLs. With a URL: `curl -s <url> | grep -iE 'og:|twitter:|rel="icon"'`.
- **Status**: N/A for internal tools nobody shares links to. Done if a custom favicon and an OG image (1200x630) with title/description exist for the home page and main shareable pages. Partial if the framework's default favicon or OG image is relative/broken. Not done if missing.
- **Fix**: add a favicon set and a default `opengraph-image`; generate per-page OG images where pages get shared.

---

## 7. Legal and privacy

### 7.1 Privacy policy and terms
- **Check**: pages or routes for privacy and terms (`grep -rliE "privacy|terms" app pages src/routes public`), linked from the footer and the sign-up form; the privacy policy names the data collected, the third parties (analytics, payments, email, LLM providers) and how to request deletion; it matches what the code actually collects.
- **Status**: N/A only if the app collects no personal data at all (no accounts, forms, analytics, or cookies beyond strictly necessary) and sells nothing; still recommend a short privacy note. Done if both exist, are linked, and match the code's data use. Partial if a generic template does not match (e.g. omits the LLM provider receiving user content). Not done if missing while collecting personal data or taking payments.
- **Fix**: write both pages for the actual data flows found in this audit; link them in the footer and at sign-up. Suggest legal review for regulated data (health, finance, children).

### 7.2 Cookie consent
- **Check**: what sets cookies or similar storage: analytics, ad pixels, session replay, chat widgets, embedded videos, A/B tools (grep for `gtag`, `googletagmanager`, `fbq`, `hotjar`, `clarity`, `posthog`, `mixpanel`, `intercom`, `crisp`, `youtube.com/embed`). Then look for a consent banner/CMP and whether non-essential scripts wait for consent.
- **Status**: N/A if only strictly necessary cookies are used (auth session, CSRF, load balancing, cart) and analytics is cookieless. Done if non-essential scripts load only after opt-in where required (EU/UK users) and users can change their choice. Partial if a banner exists but scripts load before consent. Not done if tracking cookies are set with no consent for EU/UK traffic.
- **Fix**: switch to cookieless analytics to remove the need, or add a consent manager that blocks scripts until opt-in.

---

## 8. AI and LLM features

All four items are **N/A when the app makes no model calls** (the LLM grep in the workflow finds nothing and no AI SaaS is called from the server). Say so once and skip them.

### 8.1 Evals
- **Check**: a set of saved inputs with expected outputs or grading rules for each prompt/agent (`evals/`, `*.eval.*`, promptfoo `promptfooconfig.yaml`, Braintrust, LangSmith, OpenAI evals, pytest files that call the model), and whether they run before prompt or model changes ship.
- **Status**: Done if each user-facing AI feature has an eval set that is run on changes. Partial if a few examples are checked by hand. Not done if prompts change with no checks.
- **Fix**: collect 20-50 real or realistic inputs per feature with pass criteria; run them with a small script or promptfoo in CI on prompt changes.

### 8.2 Prompt injection tests
- **Check**: where untrusted text (user input, uploaded files, web pages, emails, tool results) reaches a prompt; what the model can do with it (tools, DB writes, emails, browsing, revealing system prompt or other users' data). Look for separation of instructions and data, output validation, allowlisted tools, per-user data scoping in retrieval, and tests that feed hostile inputs ("ignore previous instructions...", instructions hidden in documents).
- **Status**: Done if injection cases are in the eval set and the model cannot take harmful actions or read other users' data even when injected. Partial if some guards but no tests, or tools without confirmation. Not done if user text is concatenated into a prompt that controls tools or data access with no guard.
- **Fix**: least-privilege tools; scope retrieval by user ID server-side; validate model output with a schema before acting; require confirmation for side effects; add injection cases to evals.

### 8.3 Model API fallback
- **Check**: what happens when the model API errors, times out, or rate limits: try/catch around calls, timeouts set, retries with backoff on 429/5xx (SDK `maxRetries`), a fallback model or provider (AI SDK/LiteLLM/OpenRouter routing), and a user-facing message instead of a crash. Streaming handlers should handle mid-stream failure.
- **Status**: Done if calls have timeouts, bounded retries, a graceful user message, and (for core features) a fallback model. Partial if errors are caught but there is no fallback or timeout. Not done if a provider outage breaks the page or leaks raw errors.
- **Fix**: wrap calls in a helper with timeout + retry + fallback model and a friendly error state.

### 8.4 Token limit and context overflow handling
- **Check**: limits on input size (max characters/tokens on user input and uploads), conversation history trimming or summarising, chunking of long documents, `max_tokens` set on outputs, handling of the provider's context-length error and of truncated outputs (`finish_reason`/`stop_reason` of length/max_tokens), and per-user usage caps (ties to 3.3).
- **Status**: Done if inputs are bounded, history is trimmed, outputs have `max_tokens`, and overflow/truncation errors are handled. Partial if some of these. Not done if a long paste or long chat can error out or run up cost unbounded.
- **Fix**: cap input length in the UI and server, keep the last N turns plus a summary, set `max_tokens`, catch the context-length error and tell the user.
