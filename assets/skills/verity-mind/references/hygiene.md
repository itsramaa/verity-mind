---
category: hygiene
related: [workflow, critic, test, lifecycle]
capability: code-hygiene
---

# Hygiene detail

`/verity clean` (and the hygiene pass inside `/verity update`) tidies the
codebase: unused code, duplication (DRY), and tests that no longer match the
code. The three scanners are deterministic but heuristic - they surface
*candidates*, they never decide that something should be removed.

## Run the scanners first

```sh
node scripts/dead-code-scanner.mjs src     # unused exported/local symbols
node scripts/duplication-scanner.mjs src   # repeated blocks
node scripts/stale-test-checker.mjs tests  # imports that moved or vanished
```

Each prints JSON with a `confidence: "heuristic"` field and exits 0 when clean,
1 when it found candidates. Treat every finding as a `hypothesis` until it is
confirmed by reading the code.

## Dead code is a question, not a verdict

The scanner reports `suspected_intent` per candidate: `unimplemented` (a stub -
`NotImplementedError`, `TODO`/`FIXME`, an empty body), `dead` (fully written but
nothing references it), or `unknown`. None of those means "delete it". Unused
code may be a feature someone forgot to finish.

So the procedure is human-in-the-loop:

1. Group the candidates (by file or module) so the user is not asked 40 times.
2. For each group, ask the user: **implement**, **delete**, or **keep** - with
   the trade-offs of each:

   | Option | Pros | Cons |
   | --- | --- | --- |
   | implement | The feature is finished; no misleading stub remains. | Costs effort/scope; may be YAGNI. |
   | delete | Smaller surface; removes a confusing, untested path. | Loses the original intent/design; may be needed later. |
   | keep | Preserves intent for a later decision. | Clutter that rots; still a maintenance cost. |

3. Act only on the answer. There is no automatic deletion.

The `verity-ownership` rule enforces this: never destroy code flagged as unused
without asking first.

## Duplication

A cluster is a DRY signal, not an order to merge. Some duplication is deliberate
(two similar blocks that will diverge). Propose the extraction, name what would
be shared, and confirm before refactoring. After a dedupe, re-run the affected
tests.

## Stale tests

A stale test imports something that moved or no longer exports the symbol it
used. Either the test is out of date (update it to the new surface) or the code
it tested is gone (remove the test). Both are the user's call when the intent is
unclear; deleting a test is a destructive change.

## Verify before claiming clean

Re-run all three scanners; the pass is `VERIFIED` only when each reports
`status: "VERIFIED"`. A scanner that could not run is `BLOCKED`, not clean. Do
not report the codebase as "cleaned" on the strength of one green scanner while
another was skipped.
