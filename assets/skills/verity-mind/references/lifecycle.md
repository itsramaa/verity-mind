---
category: lifecycle
related: [workflow, goal, hygiene, cli]
capability: task-lifecycle
---

# Task lifecycle detail

Work is tracked so an interrupted task can be resumed and so several agents can
cooperate on the same codebase without clobbering each other.

## States

```
CREATED -> IN_PROGRESS -> VERIFYING -> COMPLETE
                 |            |
                 +-> BLOCKED  +-> PARTIAL
                 +-> INTERRUPTED
                        |
                        +-> FAILED
```

`COMPLETE` is set only when every acceptance criterion is verified. A partial
finish is `PARTIAL`, a stop by missing prerequisite is `BLOCKED`, a required
failure is `FAILED`.

## A task record stores

Task id, owner, objective, acceptance criteria, current state, progress, work
done, work remaining, changed files, checkpoint, and verification evidence.

## Checkpoints

Take a checkpoint after discovery, after impact analysis, after the plan, after
implementation, after test planning, after test execution, after verification,
and before any context compaction if the window allows it. A checkpoint is what
makes resume possible.

**CLI command:** `verity-mind checkpoint [--task-id <id>] [--state STATE] [--owner <o>] [--note <text>]`

`--task-id` defaults to the working directory's name, so unrelated projects do
not share one task record. Name it explicitly for concurrent tasks.

See `cli.md` for the full CLI reference including `task list`, `task show`,
`task start`, and `goal` commands.

## Multi-agent coordination

- Each task has one primary writer; other agents may research, review, and
  plan tests for it, but they do not write the same files.
- File changes are scoped. When two tasks touch the same file, the conflict is
  surfaced, not merged by accident.
- Shared database and migrations are coordinated, not assumed.
- Independent tasks are best isolated in separate worktrees so their state does
  not interleave.

Working in parallel, concretely:

- **Provenance.** Checkpoints carry `origin_cwd` and tasks carry `owner_id`, so
  the shared runtime store (under the home directory) can tell which worktree
  or agent recorded a given state. Do not assume all worktrees hold the same
  changes - read the provenance before acting on a record from another.
- **One primary writer is enforced by `git-safety-checker`, not by the runtime.**
  Run it before every write: it surfaces staged changes, untracked files, and
  merge conflicts that another agent may have introduced. If it reports
  conflicts or unknown staged files, stop and report; do not write over them.
- **VERITY MIND's own state is locked.** The manifest and per-scope runtime
  files are written under an advisory lock, so two CLI processes cannot
  clobber each other's read-modify-write. The lock does not stop another agent
  from editing source files - that is git's job, and what the one-writer rule
  is for.
- **Isolation over interleave.** For work that does not need to see each other
  in real time, a worktree per task is the default. Coordination (shared
  database, migrations, a common contract) is where you must be deliberate
  rather than assume.

No mechanism here is assumed to recover from a crash on its own; the recovery
path is the checkpoint, which exists whether or not a hook fires.
