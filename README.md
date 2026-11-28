# verity-mind

**Engineering intelligence layer for AI coding agents.** Think critically.
Engineer deliberately. Prove everything.

`verity-mind` is an npm CLI that installs VERITY MIND into your agent
environment - a skill, a couple of short rules, and a project-intelligence
scaffold - so AI coding agents (Cursor today, OpenCode later) work from
understanding and evidence instead of confidence.

It is a layer that works *with* your agent, not a replacement for it.

> Beyond code generation. Toward engineering intelligence.

## Install

```sh
npx verity-mind install --global
```

- `--global` (default) installs under your home directory.
- `--project` installs into the current project instead.

The installer detects which agent environments are present, shows the plan it
is about to make, backs anything it overwrites, and records ownership in a
manifest so `uninstall` only ever removes what it installed.

## Commands

| Command | What it does |
| --- | --- |
| `install` | Put VERITY MIND into an agent environment. Refused where one already exists. |
| `update` | Reconcile an existing install with a newer package. Preserves your edits. |
| `init` | Generate the agent's configuration from the internal model (`--full` / `--compact`, `--mode auto|manual|off`). |
| `uninstall` | Remove files this install wrote. Modified files are kept. |
| `status` | Show what is installed in a scope, and whether it still holds. |
| `doctor` | Diagnose the machine; exits non-zero when something blocks trust. |
| `checkpoint` | Record a task checkpoint in the SQLite runtime store (invoked by the hook). |
| `task` | Manage task records: `list`, `show <id>`, `start <id>`. |
| `version` | Print the package version. |

Common flags:

```
-g, --global        -p, --project      --dry-run
--force             -y, --yes           --no-backup
--agent <id>        --json             -v, --verbose
--with-hooks        --task-id <id>     --state <s>
--full / --compact  --mode <m>         -h, --help / -V, --version
```

`--with-hooks` merges the checkpoint hook entries into the agent's hooks file
(never overwriting it, backing it up first, and recording what was added so
`uninstall` strips exactly that). See `docs/decisions.md`.

## Agent configuration

`init` renders the single internal model into each agent's native files -
Cursor gets `.mdc` rules and a `.cursorignore`, a generic agent gets an
`AGENTS.md` - through per-adapter renderers, so no agent's layout is copied onto
another. A management mode controls how aggressively it writes:

| Mode | Behaviour |
| --- | --- |
| `manual` (default) | Shows a diff and asks before writing. |
| `auto` | Applies safe changes; destructive ones still need approval. |
| `off` | Reads the environment but never modifies it. |

`--full` runs the whole init pipeline (detect, inspect existing config, build,
render, apply, validate); `--compact` runs only the mandatory stages. User
content in shared files is always preserved and backed up before a merge.

## Skill scripts

Each skill ships executable checks in `scripts/` (run with `node`, each prints
JSON and a clear exit code): environment-detector, project-scanner,
change-detector, knowledge-validator, verification-runner, git-safety-checker,
completion-checker. The AI makes the engineering decision; the scripts perform
the deterministic work whose result must be reproducible.

## Task and checkpoint runtime

Task state lives in a local SQLite database at `~/.verity-mind/runtime.db`
(built-in `node:sqlite`, no native dependency). The agent's "before context
compaction" hook calls `verity-mind checkpoint` to persist the current task, so
an interrupted task can be resumed from disk rather than a lost conversation.

```sh
verity-mind checkpoint --task-id refresh-rotation --state IN_PROGRESS
verity-mind task list
verity-mind task show refresh-rotation
```


## What it puts on disk

```
<agent>/skills/verity-mind/  SKILL.md + references/ + scripts/
<agent>/.cursor/rules/*.mdc  cursor rules (from init), native .mdc
<agent>/.cursorignore        ignore patterns managed by init
<agent>/AGENTS.md            generic instructions (upserted, user kept)
~/.verity-mind/manifest.json  ownership manifest
~/.verity-mind/backups/       timestamped copies of anything overwritten
~/.verity-mind/runtime.db     SQLite task + checkpoint store
```

For a project install, `.engineering/` is seeded once (templates under
`templates/`), then owned by you - `update` will fill gaps and mark staleness,
but never overwrite a file you have edited.

## Development

```sh
npm install
npm run build     # generate schemas, compile to dist/
npm test
npm run pack:dry  # inspect what would ship
```

Run the CLI from source after a build:

```sh
node bin/verity-mind.mjs doctor
```

## Repository layout

```
bin/          the npm bin shim
src/cli       argument parsing and command entry points (incl. init, checkpoint, task)
src/core      install/uninstall planning, manifest, backup, atomic fs, JSON merge, schemas
src/core/shared  shared process runner + output used by the CLI and probes
src/configuration  internal model, renderers, merge/diff/ownership/validator, manager
src/adapters  per-agent detection + native configuration renderers (cursor, opencode, generic)
src/integrations  graphify / skills / mcp discovery
src/intelligence, src/runtime  intelligence + SQLite task/checkpoint store
assets/       the payload: /verity skill (SKILL.md, references, scripts), rules, hooks, schemas
templates/    the .engineering/ project intelligence scaffold
tests/        unit, installer, configuration, init, script, and lifecycle tests
```

## License

ISC - see `LICENSE`.
