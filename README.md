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
-h, --help          -V, --version
```

`--with-hooks` merges the checkpoint hook entries into the agent's hooks file
(never overwriting it, backing it up first, and recording what was added so
`uninstall` strips exactly that). See `docs/decisions.md`.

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
<agent>/skills/eng/          SKILL.md + on-demand references/
<agent>/rules/verity-core.*  short always-apply rules
<agent>/rules/verity-verification.*
~/.verity-mind/manifest.json  ownership manifest
~/.verity-mind/backups/       timestamped copies of anything overwritten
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
src/cli       argument parsing and command entry points
src/core      install/uninstall planning, manifest, backup, atomic fs, JSON merge
src/adapters  per-agent path + detection logic (cursor, opencode, generic)
src/integrations  graphify / skills / mcp discovery
src/intelligence, src/runtime  v0.2+ skeletons (declared, not yet implemented)
assets/       the payload: skill, rules, hooks template, generated schemas
templates/    the .engineering/ project intelligence scaffold
tests/        unit, installer, schema, and lifecycle tests
```

## License

ISC - see `LICENSE`.
