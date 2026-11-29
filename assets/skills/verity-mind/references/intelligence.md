---
category: intelligence
related: [workflow, lifecycle, goal, hygiene, critic, test]
capability: project-intelligence
---

# Intelligence detail

Project intelligence is the structured, persistent understanding of a codebase,
stored under `.verity-mind/` so it outlives any single session.

## init

Build the initial picture. Detect the stack, architecture, domains, contracts,
and test setup; then write YAML for structured facts and Markdown for
explanations. `init` must not invent anything it did not find.

## update

Refresh incrementally. Load what exists, detect what changed, reanalyze only
the affected modules, update the relevant files, and mark anything now out of
date. Never rebuild the whole knowledge base when a corner of it moved.

When the intent is to tidy as well, run the optional **hygiene pass** as part of
update: the dead-code, duplication, and stale-test scanners, reported through
`hygiene.md`. It is separate from refreshing knowledge - cleaning code and
updating docs are different jobs, and neither is skipped silently.

## Confidence

Every important fact carries a status. Rules for moving between them:

| Status | Meaning |
| --- | --- |
| `CONFIRMED` | The user confirmed it. |
| `DISCOVERED` | Read directly from source. |
| `INFERRED` | Concluded from evidence. |
| `UNKNOWN` | Not yet known. |
| `STALE` | Was valid, needs re-verification. |

- Do not move `UNKNOWN` to `DISCOVERED` without evidence.
- Do not move `INFERRED` to `CONFIRMED` without a confirmation.
- When docs and code disagree, record the conflict; do not pick silently.
- Do not delete a confirmed decision without saying so.

## Storage split

YAML holds facts, config, relationships, confidence, and status. Markdown holds
explanations, architecture, conventions, ADRs, and lessons learned. Every
structured file carries a `version`.
