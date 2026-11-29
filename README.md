<div align="center">

# ⚖️ VERITY MIND

### The engineering-intelligence layer for AI coding agents

> **Think critically. Engineer deliberately. Prove everything.**

Beyond code generation, toward engineering intelligence.

[![release](https://img.shields.io/github/v/release/itsramaa/verity-mind?style=flat-square&color=informational)](https://github.com/itsramaa/verity-mind/releases)
[![license](https://img.shields.io/badge/license/ISC?style=flat-square&color=green)](./LICENSE)
[![node](https://img.shields.io/badge/node/22.12.0%2B?style=flat-square&color=blue)](https://nodejs.org/)
[![ci](https://img.shields.io/github/actions/workflow/itsramaa/verity-mind/ci.yml?style=flat-square&label=ci)](https://github.com/itsramaa/verity-mind/actions)
[![agent](https://img.shields.io/badge/agent/cursor?style=flat-square&color=teal)](https://cursor.com)
[![language](https://img.shields.io/badge/language/typescript?style=flat-square&color=3178c6)](https://www.typescriptlang.org/)
[![stars](https://img.shields.io/github/stars/itsramaa/verity-mind?style=flat-square&color=yellow)](https://github.com/itsramaa/verity-mind/stargazers)
[![forks](https://img.shields.io/github/forks/itsramaa/verity-mind?style=flat-square&color=orange)](https://github.com/itsramaa/verity-mind/forks)

<br>

<kbd>npx verity-mind install</kbd> &nbsp;·&nbsp; one command, and your agent reasons instead of guessing

</div>

---

### In one line

> **VERITY MIND makes coding agents engineer deliberately and prove their work,
> not just generate code and call it done.**

<div align="center">

### TL;DR

| ⚡ | **What it is** | An npm CLI that installs a *discipline* into your agent (Cursor today, more later): a skill, short rules, deterministic checks, and a persistent knowledge scaffold. |
| --- | --- | --- |
| 🔍 | **Problem it solves** | Agents are fast at producing answers, bad at proving they're right. |
| 🛡️ | **What it enforces** | Understand → reuse → challenge → evidence → verify → persist → never fake done. |
| 🧰 | **What ships** | 10 deterministic scripts, 9 capabilities, a SQLite task/checkpoint runtime. |
| 📦 | **Trust model** | Backs up before overwriting, records ownership, uninstalls only what it wrote. |

</div>

<details>
<summary><b>The story, in three lines</b></summary>

AI agents got very good at producing answers and very bad at knowing whether
those answers are correct. The more agents you run, the more of your time goes
to verifying work they already claim is verified. VERITY MIND closes that gap.
It is not another coder. It is the discipline layer that makes coding agents
understand, reason, and prove.

</details>

<div align="center">

**Table of contents**

[Why](#why-verity-mind) · [How it works](#how-it-works) · [Seven rules](#what-it-enforces) · [The shift](#the-shift-at-a-glance) · [Capabilities](#capabilities) · [Install](#install) · [Commands](#commands) · [Config](#agent-configuration) · [Scripts](#deterministic-scripts) · [Runtime](#task-and-checkpoint-runtime) · [On disk](#what-it-puts-on-disk) · [Dev](#development) · [Layout](#repository-layout)

</div>

---

## How it works

Every request moves through the same loop. Nothing is skipped, and nothing is
claimed without evidence:

```mermaid
flowchart LR
  U[Understand] --> R[Reuse]
  R --> C[Challenge]
  C --> E[Evidence]
  E --> V[Verify]
  V --> P[Persist]
  P --> U
```

A request classifies to one intent, that intent points at the right reference
and the right scripts, and the result is a verdict you can reproduce.

---

## Why VERITY MIND

An AI coding agent can generate thousands of lines in seconds. It can design
an architecture, write a test, patch a bug, and report *"done"* — with total
confidence. **None of that is proof it is right.**

**VERITY MIND** is the layer that closes that gap. It installs a discipline
into your agent environment — a skill, short rules, deterministic checks, and
a persistent project-intelligence scaffold — so your agent works from
**understanding and evidence**, not from volume and confidence.

It is a layer that works *with* your agent, not a replacement for it.

> An agent should never be trusted merely because it sounds confident.
> It earns trust through **understanding**, **reasoning**, and **evidence**.

## What it enforces

Seven rules, always in force. They are the whole product in one breath:

| # | Principle | What it means |
| - | --------- | ------------- |
| 1 | **Understand before execution** | Discover the existing implementation, contracts, and conventions before touching them. No changes on assumptions. |
| 2 | **Reuse before reinvention** | Find the tool, skill, or logic that already does the job. A second copy is a defect, not progress. |
| 3 | **Challenge before agreement** | State the assumption, the risk, and at least one alternative before saying yes. |
| 4 | **Evidence before confidence** | A claim is not evidence. A passing unit test is not proof of business behavior. |
| 5 | **Verify before completion** | Work is done when acceptance criteria are met *and* the checks actually ran — not when the code is written. |
| 6 | **Knowledge persists** | Understanding and decisions live in `.verity-mind/`, structured and traceable, past this session. |
| 7 | **Never fake completeness** | Failed tests are failed. Missing evidence is missing. Unknowns stay unknown. |

## The shift, at a glance

| Traditional AI workflow            | With VERITY MIND                        |
| ---------------------------------- | --------------------------------------- |
| Generate code quickly              | Understand before implementing          |
| Assume existing logic              | Discover and reuse existing logic       |
| Agree with the user's proposal     | Challenge the assumption constructively |
| Trust generated tests              | Verify actual behavior                  |
| Claim the task is complete         | Demonstrate it with evidence            |
| Forget project context             | Keep persistent intelligence            |
| Rebuild what already exists        | Integrate existing capabilities         |
| Hide uncertainty                   | Report unknowns explicitly              |

## Capabilities

The `/verity` skill routes every request to one of eight intents. It also
activates on natural-language engineering questions, not only on the `/verity`
prefix. Ask *"why does this fail?"* or *"what's the optimal way to do X?"* and
it routes you to the right capability instead of guessing:

`execute` · `critique` · `decide` · `clean` · `verify` · `plan` · `track` · `config`

Each intent maps to a capability and a detail reference, backed by one of ten
deterministic scripts whose results are reproducible and provable.

## Install

```sh
npx verity-mind install --global
```

- `--global` (default) installs under your home directory.
- `--project` installs into the current project instead.

The installer detects which agent environments are present, shows the plan it
is about to make, backs up anything it overwrites, and records ownership in a
manifest so `uninstall` only ever removes what it installed.

Run `verity-mind doctor` first in a new environment. It surfaces missing tools
and incompatible runtimes before you build on top of them.

## Commands

| Command       | What it does |
| ------------- | ------------ |
| `install`     | Put VERITY MIND into an agent environment. Refused where one already exists. |
| `update`      | Reconcile an existing install with a newer package. Preserves your edits and syncs scanner config. |
| `init`        | Generate the agent's configuration from the internal model (`--full` / `--compact`, `--mode auto\|manual\|off`). |
| `goal`        | Create a strategic goal record (`--risk-level L1\|L2\|L3`, `--domains a,b`, required). |
| `checkpoint`  | Record a task checkpoint in the SQLite runtime store (invoked by the stop hook). |
| `task`        | Manage task records: `list`, `show <id>`, `start <id>`. |
| `status`      | Show what is installed in a scope, and whether it still holds. |
| `doctor`      | Diagnose the machine. Exits non-zero when something blocks trust. |
| `uninstall`   | Remove files this install wrote. Modified files are kept. |
| `version`     | Print the package version. |

Common flags:

```
-g, --global          -p, --project        --dry-run
--force               -y, --yes           --no-backup
--agent <id>          --json              -v, --verbose
--with-hooks          --task-id <id>      --state <s>
--owner <o>           --objective <text>  --note <text>
--full / --compact    --mode <m>          --risk-level <L1|L2|L3>
--domains <d>         -h, --help          -V, --version
```

`--with-hooks` merges the checkpoint hook entries into the agent's hooks file
(never overwriting it, backing it up first, and recording what was added so
`uninstall` strips exactly that).

## Agent configuration

`init` renders a single internal model into each agent's native files — every
adapter gets an `AGENTS.md` baseline, and Cursor additionally gets `.mdc`
rules and a `.cursorignore` — through per-adapter renderers, so no agent's
layout is copied onto another. If an `AGENTS.md` already exists with your
content, `init` asks before merging into it rather than overwriting it. Rules
are fenced per-rule with a version, so a later `update` can refresh one rule
without clobbering the others. A management mode controls how aggressively it
writes:

| Mode          | Behaviour |
| ------------- | --------- |
| `manual` (default) | Shows a diff and asks before writing. |
| `auto`      | Applies safe changes, but destructive ones still need approval. |
| `off`       | Reads the environment but never modifies it. |

`--full` runs the whole init pipeline (detect, inspect existing config, build,
render, apply, validate). `--compact` runs only the mandatory stages. User
content in shared files is always preserved and backed up before a merge.

## Deterministic scripts

Each skill ships ten executable checks in `scripts/`. Run them with `node`,
and each one prints JSON and a clear exit code. The AI makes the engineering
decision while the scripts do the deterministic work whose result must be
reproducible:

| Script                 | Does what |
| ---------------------- | --------- |
| `environment-detector` | Runtime, package manager, tools, MCP present. |
| `project-scanner`      | Structure and metadata of the codebase. |
| `change-detector`      | What has changed since the last init/update. |
| `knowledge-validator`  | Schema, evidence, and confidence on `.verity-mind/`. |
| `verification-runner`  | Run test / lint / typecheck / live test, capture actuals. |
| `git-safety-checker`   | Staged files, user changes, and conflicts before a write. |
| `completion-checker`   | Confirm acceptance criteria and evidence before COMPLETE. |
| `dead-code-scanner`    | Unused-code candidates, with a guessed intent. |
| `duplication-scanner`  | Near-duplicate blocks, a DRY signal. |
| `stale-test-checker`   | Tests importing code that moved or no longer exports it. |

The three hygiene scanners surface candidates. They never delete. Dead code is
a decision for the user: implement, delete, or keep.

**CLI vs. scripts.** Use the CLI for stateful, cross-session work (tasks,
checkpoints, goals, install/config). Use the scripts for stateless, one-shot
verdicts.

## Task and checkpoint runtime

Task state lives in a local SQLite database at `~/.verity-mind/runtime.db`
(built-in `node:sqlite`, no native dependency). The agent's *before context
compaction* hook calls `verity-mind checkpoint` to persist the current task,
so an interrupted task can be resumed from disk rather than a lost
conversation. Checkpoints carry `origin_cwd` and `owner_id`, so state from
different worktrees or agents is distinguishable.

```sh
verity-mind checkpoint --task-id refresh-rotation --state IN_PROGRESS
verity-mind task list
verity-mind task show refresh-rotation
```

## What it puts on disk

```
<agent>/skills/verity-mind/   SKILL.md + references/ + scripts/
<agent>/.cursor/rules/*.mdc   cursor rules (from init), native .mdc
<agent>/.cursorignore         ignore patterns managed by init
<agent>/AGENTS.md             agent instructions (all adapters, upserted, user content kept)
~/.verity-mind/manifest.json   ownership manifest
~/.verity-mind/backups/        timestamped copies of anything overwritten
~/.verity-mind/runtime.db     SQLite task + checkpoint store
```

For a project install, `.verity-mind/` is seeded once (templates under
`templates/`), then owned by you — `update` fills gaps and marks staleness,
but never overwrites a file you have edited. Scanner configuration lives in
`.verity-mind/config/scanners.yml`, managed by `verity-mind update`.

## Development

```sh
npm install
npm run build     # generate schemas, compile to dist/
npm test          # 97 tests across 19 files
npm run pack:dry  # inspect what would ship
```

Run the CLI from source after a build:

```sh
node bin/verity-mind.mjs doctor
```

## Repository layout

```
bin/            the npm bin shim
src/cli         argument parsing and command entry points (init, goal, checkpoint, task, ...)
src/core        install/uninstall planning, manifest, backup, lock, atomic fs, scanner config, schemas
src/core/shared  shared process runner + output used by the CLI and probes
src/configuration  internal model, renderers, merge/diff/ownership/validator, manager
src/adapters    per-agent detection + native renderers (cursor, opencode, generic)
src/integrations  graphify / skills / mcp discovery + capability registry
src/intelligence  scanner-config sync for `update`, knowledge + validation
src/runtime     SQLite task / checkpoint store
assets/         the payload: /verity skill (SKILL.md, references, scripts), rules, hooks, schemas
templates/      the .verity-mind/ project intelligence scaffold
tests/          unit, installer, configuration, init, script, and lifecycle tests
```

## License

[ISC](./LICENSE)
