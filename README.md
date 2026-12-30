# skills

Agent skills for coding agents (Claude Code, Codex, Cursor, OpenCode and others that read the
[Agent Skills](https://agentskills.io) `SKILL.md` format).

| Skill | What it does |
| --- | --- |
| [`production-readiness`](skills/production-readiness/SKILL.md) | Audits a web app against a pre-launch checklist: CI/CD, tests, secrets, auth on every endpoint, rate limiting, concurrency and idempotency, test vs live data, backups and restore, rollback, monitoring, logging coverage, SEO, email auth, legal pages, accessibility, AI/LLM safeguards and more. Reports each item as Done / Partial / Not done / Not applicable, with evidence and a prioritised fix list. |
| [`seo-audit`](skills/seo-audit/SKILL.md) | Performance-first SEO audit: a 0-20 scorecard over 10 areas, Core Web Vitals measured through the PageSpeed Insights website (or local Lighthouse for non-public sites), a performance optimisation plan, an AI-search spot-check, and a trend dashboard built from each run's history. |
| [`job-application`](skills/job-application/SKILL.md) | Runs a job-search and application drill for one candidate in any field. Rules and facts come from a profile file with placeholders (`profile.example.md`): target roles, locations, experience, pay floor, platforms. It filters each job, tailors the resume and cover letter, fills forms through browser automation, never handles passwords, codes or CAPTCHAs, and logs every job in a local SQLite log that blocks duplicates. Ends each run with the candidate's action list. |

Ask your agent things like "is this app ready to launch?", "run an SEO audit on
https://example.com" or "apply to data analyst jobs posted this week" and the matching skill loads.

## Install

### With the `skills` CLI

```bash
npx skills add Sharath1036/skills                            # pick skills and agents interactively
npx skills add Sharath1036/skills --skill seo-audit          # one skill
npx skills add Sharath1036/skills --skill production-readiness -a claude-code
npx skills add Sharath1036/skills -g                         # user-wide instead of this project
```

### With npm

No install needed; run it straight from GitHub:

```bash
npx github:Sharath1036/skills list                         # what's in here
npx github:Sharath1036/skills add                          # all skills into .claude/skills (Claude Code)
npx github:Sharath1036/skills add seo-audit --agent agents # one skill into .agents/skills (Codex, Cursor, ...)
npx github:Sharath1036/skills add --agent all --global     # both folders, in your home directory
```

Or install the command once: `npm install -g github:Sharath1036/skills`, then
`sharath-skills add seo-audit`. Add `--force` to update skills already installed, or
`--dir <path>` for any other skills folder.

### As a Claude Code plugin

```
/plugin marketplace add Sharath1036/skills
/plugin install production-readiness@sharath-skills
/plugin install seo-audit@sharath-skills
/plugin install job-application@sharath-skills
```

Or from a shell: `claude plugin marketplace add Sharath1036/skills`, then
`claude plugin install seo-audit@sharath-skills`. Plugin skills are namespaced, e.g.
`/seo-audit:seo-audit`.

### Manually

Copy a skill folder (the whole folder, not just `SKILL.md`) into your agent's skills directory:

| Agent | Project | User-wide |
| --- | --- | --- |
| Claude Code | `.claude/skills/<skill>/` | `~/.claude/skills/<skill>/` |
| Codex, Cursor, OpenCode and other agents that read `.agents` | `.agents/skills/<skill>/` | `~/.agents/skills/<skill>/` |

```bash
git clone https://github.com/Sharath1036/skills
cp -r skills/skills/seo-audit .claude/skills/
```

Check your agent's docs if it uses a different folder.

## Notes

- `seo-audit` keeps its run history in `.seo-audit/` in your project (not in the skill folder),
  so updating the skill keeps your history. The dashboard needs Node.js.
- `production-readiness` only reads and runs local checks by default; it asks before anything
  that touches production, billing or sends data to an outside service.

## Credits

`production-readiness` was inspired by Paige's
[Vibe Coder's Production Ready Checklist](https://github.com/pepperworks/vibe-coders-checklist).
The checklist here is written independently.

## License

[MIT](LICENSE)
