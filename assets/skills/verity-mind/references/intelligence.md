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

## File lifecycle policy

Which `.verity-mind/` files VERITY MIND may create, read, refresh, mark stale,
and remove is defined in one machine-readable policy:
`assets/skills/verity-mind/lifecycle.yml` (shipped with the skill, not part of
the seeded knowledge base — it governs how the knowledge base is managed).

The policy lists every class of files under `.verity-mind/` with four fields:

- **C (create on install)** — `seed` = created once if absent, then user-owned,
  never overwritten on `update`; `owned` = kept in sync by VERITY MIND.
- **R (readers)** — the commands/scripts that read the class.
- **U (update on `verity update`)** — how the class is refreshed and what
  triggers it; merges preserve user-owned `confirmed` entries.
- **D (delete)** — never auto-delete user content; only `owned` files may be
  removed by `uninstall`.

A test (`tests/intelligence/lifecycle.test.ts`) proves that every file shipped
in `templates/.verity-mind/` is claimed by exactly one class, so no template
file is unmanaged or claimed twice. `loadLifecyclePolicy` in
`src/intelligence/lifecycle.ts` reads the policy at runtime.
