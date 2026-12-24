---
name: production-readiness
description: Audits a web app's codebase against a pre-launch production-readiness checklist (CI/CD, tests, secrets, auth on every endpoint, rate limiting, concurrency and idempotency, test vs live data, backups and restore, rollback, monitoring, error tracking, logging coverage, SEO, email auth, legal pages, accessibility, AI/LLM safeguards and more) and returns a prioritised Done / Partial / Not done / Not applicable report with evidence. Use when the user asks whether an app is ready to launch or ship, wants a pre-launch or go-live checklist, a production-readiness review, or a "what am I missing before launch" check, especially for apps built quickly or with AI assistance.
---

# Production readiness audit

Audit the app in the current project against the checklist in
[references/checklist.md](references/checklist.md) and produce a prioritised report.
The goal is a short, honest list of what is missing before real users arrive, backed by evidence.

## Ground rules

- **Verify, never assume.** Every status must come from something you read or ran: a file, a
  grep, a command's output, a config value. If you could not check an item, say "Unverified"
  and what would settle it. Do not mark something Done because it is "probably" handled by the
  framework or host.
- **Ask before anything that touches production, billing, or sends data to an outside
  service.** That includes running a load test, hitting a live API with test traffic, changing
  DNS, rotating keys, enabling paid plans, submitting URLs to third-party scanners, or running
  `git filter-repo`. Read-only local checks (reading files, `git log`, `npm audit`, building
  locally) are fine without asking.
- **Dashboards you cannot see are Unverified, not Not done.** Backups, billing alerts, uptime
  monitors and similar often live in a provider console. Ask the user to confirm, or mark the
  item Partial/Unverified with "confirm in <provider> console".
- **Be stack-aware.** Detect the framework, host, database, auth provider and whether the app
  calls an LLM before judging anything. Many items change meaning by stack (for example a
  static site has no API auth to check).
- Do not fix things unless the user asks. Offer the fix list; if asked, start with the
  "Before launch" items.

## Workflow

1. **Map the project** (quick, read-only):
   - Stack: `package.json` / `requirements.txt` / `pyproject.toml` / `go.mod` / `Gemfile`,
     framework config (`next.config.*`, `vite.config.*`, `astro.config.*`, `nuxt.config.*`,
     `remix.config.*`, `svelte.config.*`, `manage.py`, ...).
   - Host and infra: `vercel.json`, `netlify.toml`, `fly.toml`, `render.yaml`, `Dockerfile`,
     `wrangler.toml`, `amplify.yml`, `.github/workflows/`, `supabase/`, `prisma/`, `drizzle/`.
   - Auth: look for Supabase/Firebase/Clerk/Auth.js/Lucia/Cognito/custom session code.
   - LLM use: `grep -rniE "openai|anthropic|@ai-sdk|generativeai|genai|mistral|cohere|ollama|groq|bedrock|langchain|llamaindex" --include=*.{ts,tsx,js,jsx,py,go} .` (excluding `node_modules`).
   - Payments, email, file uploads, cron jobs: grep for `stripe`, `razorpay`, `resend`,
     `sendgrid`, `nodemailer`, `upload`, `multer`, `cron`.
2. **Ask at most three short questions** only where the code cannot answer, for example:
   "Is there a production URL I can check?", "Which host and database do you use in
   production?", "Do you have billing alerts set on your providers?" Proceed with what you
   have if the user does not know.
3. **Walk the checklist** in `references/checklist.md`. For each item run the listed checks,
   then pick a status using its decision rules.
4. **Prioritise** each item that is Not done or Partial:
   - **Before launch**: risk of data loss, leaked secrets, unauthorised access, runaway bills,
     legal exposure, or the site being broken for users (e.g. secrets in repo, unauthenticated
     API routes, no backups, no spend cap on a paid AI API, no privacy policy when collecting
     personal data, stock or payments that can be double-taken under concurrency, payment
     webhooks with no logging, test orders mixed into real orders with no way to tell them apart).
   - **Soon** (first weeks after launch): things that make problems invisible or slow to fix
     (error tracking, alerting, uptime checks, staging, rollback practice, rate limiting on
     non-sensitive routes, logging gaps outside the money paths, flagging test users).
   - **Later**: polish and growth (structured data, OG images, analytics depth, caching tune-ups).
5. **Write the report** in the format below.

## Report format

```markdown
# Production readiness: <app name> (<date>)

Stack: <framework> on <host>, <database>, <auth>, LLM: <yes: provider | no>
Checked: <what you could inspect> · Not checked: <consoles/dashboards you could not see>

## Not done
### Before launch
- **<Item>**: <one-line reason>. Evidence: `<file path or command>`. Fix: <cheapest concrete fix>.
### Soon
- ...
### Later
- ...

## Partial
- **<Item>**: <what exists and what is missing>. Evidence: `<...>`. Fix: <...>.

## Done
- **<Item>**: <one line>. Evidence: `<...>`.

## Not applicable
- **<Item>**: <why it does not apply>.

## Unverified
- **<Item>**: <what to check and where>.

## Next three steps
1. ...
```

Keep each line to one sentence. Evidence must be a real path, line, URL, or command you ran,
not a guess. Leave out the Unverified section if it is empty.

## Status meanings

- **Done**: present and working for production, with evidence.
- **Partial**: present but incomplete (e.g. tests exist but CI never runs them; backups exist
  but a restore has never been tried; auth on most API routes but not all).
- **Not done**: absent, or present in a form that does not protect anything.
- **Not applicable**: the item cannot apply to this app (see each item's N/A rule). Say why.
- **Unverified**: you could not see it (provider console, production-only setting). Say where
  the user can confirm it.

The tools named in the checklist are examples of free or cheap options, not endorsements.
Prefer what the project already uses.
