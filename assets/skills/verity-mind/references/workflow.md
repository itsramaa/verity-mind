---
category: workflow
related: [critic, test, hygiene, lifecycle, think, goal, intelligence]
capability: engineering-workflow
---

# Workflow detail

The default engineering loop, adapted to risk level.

## Steps

1. **Understand** - Read the code and surrounding docs that the task touches.
   Identify the domain and the contracts it depends on.
2. **Discover** - Search for the existing implementation of anything the task
   implies. If a tool, skill, or integration that already does part of the job
   exists, note it; do not plan to rebuild it.
3. **Impact** - List the components, data, and other domains the change can
   affect. For `/verity impact`, this step is the deliverable.
4. **Plan** - Write the plan: files to touch, the order, the test strategy,
   and what "done" means. For L2/L3 the plan is shared with the user before
   implementation.
5. **Implement** - Make the change. Keep it scoped to the plan.
6. **Verify** - Run the checks the plan called for, including a live check
   where applicable. Record actual output, not expected output.
7. **Complete** - Report the verification status. If a criterion is unmet, the
   status is not `COMPLETE`.

## When to stop and ask

- The task is L3.
- The plan requires a destructive action, a migration, or a shared change.
- Two acceptable approaches exist and the choice affects the public contract.

Everything else proceeds.

## Failure is a result

A step that cannot complete is reported as `BLOCKED` with the blocker named,
not hidden. If verification was not run because the environment is missing,
the result is `UNVERIFIED`, not `VERIFIED`.

## Skill-side enforcement (agent self-discipline)

The following are enforced by the agent reading this skill, not by hooks:

- **Before planning**: Run `project-scanner` + `change-detector` to populate context.
- **Before any write**: Run `git-safety-checker` to surface staged changes/conflicts.
- **After verification**: Run `knowledge-validator` + `stale-test-checker` before claiming `COMPLETE`.
- **At each milestone**: Call `verity-mind checkpoint` to persist state.
