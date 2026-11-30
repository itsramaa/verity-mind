---
category: cli
related: [lifecycle, intelligence, goal, workflow]
capability: cli-awareness
---

# CLI commands detail

`verity-mind` ships a CLI that performs the deterministic, stateful parts of the
workflow: it manages the install, records task state to the runtime store, and
creates goal records. The AI does the reasoning; the CLI is the auditable,
repeatable side-effect layer. Prefer the CLI over ad-hoc shell one-liners so
state is written where later commands and the runtime expect it.

The CLI is available when VERITY MIND is globally installed (`verity-mind` on
PATH) or run via `npx`. Check with `verity-mind doctor` before assuming a
command can run - it verifies runtime, node version, and install health.

## Task lifecycle commands

These write to the runtime SQLite store (under the home directory) so an
interrupted task can be resumed and multiple agents can coordinate.

| Command                    | What it does                                                 |
| -------------------------- | ------------------------------------------------------------ |
| `checkpoint`               | Record a task state + checkpoint. Used by the `stop` hook.   |
| `task list`                | List every task in the runtime store.                        |
| `task show <id>`           | Show one task and its most recent checkpoints.                |
| `task start <id>`          | Create/resume a task in `IN_PROGRESS`.                       |
| `goal "<objective>"`       | Create a strategic goal record (L3 multi-domain work).       |

### Checkpoint

```sh
verity-mind checkpoint --task-id <id> [--state STATE] [--owner <o>] [--objective <text>] [--note <text>]
```

`--state` is one of: `CREATED`, `IN_PROGRESS`, `BLOCKED`, `INTERRUPTED`,
`VERIFYING`, `FAILED`, `PARTIAL`, `COMPLETE`. Default: `IN_PROGRESS`.

`--task-id` defaults to the working directory's name, so checkpoints from
different projects do not collide on a single `default` task. Pass it explicitly
to keep several tasks apart in one directory.

Take a checkpoint after each milestone - discovery, impact, plan, implement,
test plan, test run, verification, and before context compaction. See
`lifecycle.md`.

### Goal

```sh
verity-mind goal "<objective>" --risk-level <L1|L2|L3> --domains "auth,security" [--owner <o>]
```

`--domains` is required for a goal - a goal without a domain boundary is not a
strategic goal, it is just a task. See `goal.md` for the record shape and
statuses.

## Project intelligence commands

These operate on the agent install and `.verity-mind/` knowledge base.

| Command        | What it does                                                  |
| -------------- | ------------------------------------------------------------- |
| `init`         | Generate/refresh agent config from the internal model.        |
| `update`       | Reconcile an existing install; syncs scanner config.          |
| `status`       | Show what is installed in this scope and whether it holds.    |
| `doctor`       | Diagnose the machine; non-zero exit when something blocks.   |
| `install`      | Install into the agent environment.                           |
| `uninstall`    | Remove files this install wrote; modified files are kept.     |

Run `doctor` first in a new environment - it surfaces missing tools and
incompatible runtimes before you build on top of them.

## Global flags

- `-g, --global` / `-p, --project` - target scope (home or current project).
- `--dry-run` - show the plan without writing.
- `--force` - replace even foreign or modified files (with a backup).
- `-y, --yes` - do not prompt.
- `--with-hooks` - merge the checkpoint hook entries into the agent hooks file.
- `--agent <id>` - target a specific agent (`cursor`, `trae`, `opencode`, `generic`).
- `--json` - emit one machine-readable JSON document.
- `-v, --verbose` - show debug lines.

## When to reach for the CLI vs. the scripts

- **CLI (`verity-mind`)** - stateful, cross-session: task records, checkpoints,
  goals, install/config management. The result persists and is auditable.
- **Scripts (`scripts/*.mjs`)** - stateless, one-shot checks: scan, verify,
  detect. Run them to get a verdict; they do not write shared state.

If a checkpoint or goal record does not exist yet, create it with the CLI
before reporting a task as resumed or complete.
