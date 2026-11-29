---
category: goal
related: [workflow, lifecycle, think, critic]
capability: strategic-planning
---

# Goal Detail

`/verity goal` is the strategic planning entry point for large, multi-step
engineering work. It decomposes an objective into a structured task record
with acceptance criteria, risk level, domains, and a high-level plan.

## When to use

- The work touches more than one domain or system.
- The work is L3 (auth, payment, security, schema, concurrency, cross-domain).
- The work is ambiguous enough to need a written plan before implementation.
- Multiple agents may work on related tasks and need a shared goal definition.

## Output format

A goal creates `.verity-mind/tasks/goal-<id>.yml`:

```yaml
id: goal-auth-stateless
objective: "Refactor auth to stateless JWT with rotation"
riskLevel: L3
acceptanceCriteria:
  - "Access token rotates on refresh"
  - "Refresh token single-use, rotated, stored hashed"
  - "Revocation works via token version in DB"
  - "All existing tests pass + new integration tests"
domains: [auth, security]
owner: agent-1
status: PLANNING
createdAt: "2026-11-28T10:00:00Z"
plan:
  - "Discover current auth implementation (impact analysis)"
  - "Design new stateless token flow"
  - "Implement token rotation + single-use refresh"
  - "Add revocation via token version"
  - "Write integration tests for all criteria"
```

## Statuses

| Status | Meaning |
| --- | --- |
| `PLANNING` | Goal defined, not yet started |
| `IN_PROGRESS` | Active work in at least one sub-task |
| `VERIFYING` | All sub-tasks complete, verification running |
| `COMPLETE` | All acceptance criteria met and verified |
| `BLOCKED` | A sub-task is blocked, preventing progress |

## Rules

- A goal is not a task. It is a *container* for tasks. Each sub-task in the
  plan should become a separate task record with its own state machine.
- A goal is `COMPLETE` only when **all** acceptance criteria are `VERIFIED`.
  If one criterion is `BLOCKED`, the goal is `BLOCKED`, not `COMPLETE`.
- The goal record is the source of truth for the *what*. The task records are
  the source of truth for the *how* and *when*.
- Never mark a goal `COMPLETE` based on "all tasks done" without checking the
  criteria. Tasks can be done but the criteria might not be met.
