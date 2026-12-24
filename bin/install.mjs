#!/usr/bin/env node
// Copies this package's skills into a coding agent's skills folder.
//
//   sharath-skills list
//   sharath-skills add [skill ...] [--agent claude|agents|all] [--global] [--dir <path>] [--force]
//
// --agent claude  -> .claude/skills   (Claude Code)            default
// --agent agents  -> .agents/skills   (Codex, Cursor, OpenCode and others)
// --agent all     -> both
// --global        -> in your home folder instead of the current project
// --dir <path>    -> any skills folder you name
import { cpSync, existsSync, readdirSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const SRC = join(dirname(fileURLToPath(import.meta.url)), "..", "skills");
const available = readdirSync(SRC, { withFileTypes: true })
  .filter((d) => d.isDirectory() && existsSync(join(SRC, d.name, "SKILL.md")))
  .map((d) => d.name);

const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const value = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};
const positional = args.filter((a, i) => !a.startsWith("--") && !["--agent", "--dir"].includes(args[i - 1]));
const [command = "help", ...wanted] = positional;

const describe = (s) => {
  const m = readFileSync(join(SRC, s, "SKILL.md"), "utf8").match(/^description:\s*(.+)$/m);
  return m ? m[1].replace(/^["']|["']$/g, "").slice(0, 110) + (m[1].length > 110 ? "…" : "") : "";
};

if (command === "list") {
  for (const s of available) console.log(`${s}\n  ${describe(s)}\n`);
  process.exit(0);
}

if (command !== "add") {
  console.log(`Usage:
  sharath-skills list
  sharath-skills add [skill ...] [--agent claude|agents|all] [--global] [--dir <path>] [--force]

Skills: ${available.join(", ")}`);
  process.exit(command === "help" || command === "--help" ? 0 : 1);
}

const skills = wanted.length ? wanted : available;
const unknown = skills.filter((s) => !available.includes(s));
if (unknown.length) {
  console.error(`Unknown skill(s): ${unknown.join(", ")}. Available: ${available.join(", ")}`);
  process.exit(1);
}

const base = flag("--global") ? homedir() : process.cwd();
const agent = value("--agent") ?? "claude";
const targets = value("--dir")
  ? [resolve(value("--dir"))]
  : { claude: [".claude/skills"], agents: [".agents/skills"], all: [".claude/skills", ".agents/skills"] }[agent]?.map((d) => join(base, d));
if (!targets) {
  console.error(`--agent must be claude, agents or all (got "${agent}").`);
  process.exit(1);
}

let skipped = 0;
for (const dir of targets) {
  for (const s of skills) {
    const to = join(dir, s);
    if (existsSync(to) && !flag("--force")) {
      console.log(`skip  ${to} (already there; --force to replace)`);
      skipped++;
      continue;
    }
    cpSync(join(SRC, s), to, { recursive: true, force: true });
    console.log(`added ${to}`);
  }
}
if (skipped) console.log(`\n${skipped} skipped. Run again with --force to update them.`);
