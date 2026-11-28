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

## Multi-agent coordination

- Each task has one primary writer; other agents may research, review, and
  plan tests for it, but they do not write the same files.
- File changes are scoped. When two tasks touch the same file, the conflict is
  surfaced, not merged by accident.
- Shared database and migrations are coordinated, not assumed.
- Independent tasks are best isolated in separate worktrees so their state does
  not interleave.

No mechanism here is assumed to recover from a crash on its own; the recovery
path is the checkpoint, which exists whether or not a hook fires.
