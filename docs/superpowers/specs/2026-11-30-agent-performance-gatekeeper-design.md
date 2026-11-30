# Agent Performance & AGENTS.md Injection — Design

- **Date:** 2026-11-30
- **Status:** Implemented (P0-A, P0-B, and follow-ups P1-C/D, P2-E/F/G/H)
- **Scope of this change:** P0-A and P0-B (see §4), plus the follow-ups listed in §6,
  which were implemented and verified after the initial P0 landing.

## 1. Problem

The product's value is an *awareness loop*: an agent is **told** to run deterministic
checks, and something **enforces** them. The loop is broken at the injection point —
the instruction document the agent actually reads (`AGENTS.md`) is missing its
mandate preamble. Additionally, a fresh `install` never writes `AGENTS.md` at all;
only `init` does. A user who installs one way and never runs the other ends up with a
skill, raw rules, and hooks, but no instruction file that tells the agent how to use
them.

## 2. Findings

### 2.1 `assets/rules/` — three rule files

`verity-core.md`, `verity-verification.md`, `verity-ownership.md` all declare
`globs: "**/*"` but omit `alwaysApply`. `parseRuleFile` sets `alwaysApply = false`
when the key is absent (`src/configuration/builder.ts` ~L58/L70), and the renderers
then emit `alwaysApply: false` (`src/configuration/renderer.ts` ~L49-L52,
`src/adapters/trae/renderer.ts` ~L61-L71). In Cursor/Trae this is auto-attached
semantics, not *always-on*, which contradicts the core rule body ("These constraints
are always on").

### 2.2 `assets/skills/verity-mind/`

- `SKILL.md` frontmatter description is ~1.2 KB and is serialized on every turn where
  the skill index is presented — a fixed token cost.
- `references/cli.md` lists `--agent <id>` as `(cursor, opencode, generic)` and omits
  `trae` — documentation drift from the Trae work.
- `references/test.md` (~11 KB) is the largest file and must stay lazy-loaded.
- The twelve deterministic scripts only matter if the rules/skill actually name the
  same script identifiers as `SCRIPT_REGISTRY`.

### 2.3 `assets/hooks/lifecycle.patch.json`

- A single `stop` hook that runs `verity-mind checkpoint` with no `--task-id`, so it
  always records task `default` (`src/cli/args.ts` ~L124) — checkpoints from different
  tasks collide.
- No pre-write or completion hook; the hook records, it does not enforce.

### 2.4 AGENTS.md injection flow (the P0 bug)

Two different commands:

| Command | What it runs | Writes `AGENTS.md`? |
| --- | --- | --- |
| `install` | `buildInstallPlan` + `applyInstallPlan` (copies components: skill, raw rules, command, `.verity-mind/` scaffold, hooks) | **No** |
| `init` | `buildConfigModel` → per-renderer `planConfiguration` → `confirmConsentPoints` → `applyConfiguration` | **Yes** |

And even in `init`, the preamble is dropped:

1. `renderInstructionSectionsAsMap` maps only `model.rules` and ignores
   `model.instructions` (`src/configuration/renderer.ts` ~L64-L70).
2. `renderContent` for `upsert-section` takes the `sections` branch and ignores
   `file.content` (`src/configuration/manager.ts` ~L57-L71).
3. Every renderer always supplies `sections`, so `content` (which carries
   `defaultInstructions()`) is never written.

Result: `AGENTS.md` contains only rule sections; the `# Agent instructions` preamble —
working rules, the `.verity-mind/` pointer, and the emphatic gate mandate
(`builder.ts` ~L77-L112) — never reaches the agent. A smoke test confirmed the file
begins directly with a `verity-core` fence.

Note (accuracy): part of the gate mandate survives because `verity-verification.md`'s
body is also injected as a section. The preamble is nonetheless dead code and its
distinct content is lost.

## 3. Decisions

- **D1 — Fix the preamble injection (P0-A).** Make the instruction preamble a real,
  fenced section so it is written, updated idempotently, and preserved on merges.
- **D2 — `install` also writes `AGENTS.md` (P0-B).** `install` runs the same
  instructions-rendering step `init` uses, so one command is enough to make the agent
  work. Only the `instructions` kind is rendered at install time (not rules/ignore) to
  avoid colliding with the raw rule copy `install` already performs — a collision that
  would make a following `update` report conflicts.
- **D3 — Share, don't duplicate.** Extract the plan → consent → apply loop and the
  manifest recording into one module used by both `init` and `install`, so the two
  commands cannot drift.

## 4. Implementation Plan

### P0-A — Write the preamble section

- In `src/configuration/renderer.ts`, add a stable section name
  (`agent-instructions`) and include `model.instructions` in
  `renderInstructionSectionsAsMap` so it is written between its own fences and updated
  in place on later runs.

### P0-B — `install` writes the instruction file

- Add `src/configuration/agent-config.ts` exporting:
  - `applyAgentConfiguration(ctx, root, renderers, model, settings, options)` — the
    plan → `confirmConsentPoints` → apply loop, returning per-renderer outcomes
    (`adapterId`, proposals, applied, kept, backupId).
  - `confirmConsentPoints`, `resolveConfigSettings`, `configManagedFiles`,
    `recordConfigFiles` (moved from `init.ts`).
  - `instructionsOnly(renderer)` — wraps a renderer so only `kind === 'instructions'`
    files are produced.
- `init.ts` reuses the shared helpers without behavior change.
- `install.ts`, after `applyInstallPlan` (non-dry-run), builds the model, resolves
  settings, renders `instructionsOnly` per adapter, applies it, and records the written
  config files in the manifest — mirroring `init`.

## 5. Test Criteria

- **Unit:** `renderInstructionSectionsAsMap` yields an `agent-instructions` section
  plus one section per rule.
- **Unit (merge):** rendering over a document already carrying the preamble replaces it
  in place — no duplicate fences.
- **Integration:** a project `init` (`mode auto`, `--yes`) produces an `AGENTS.md`
  containing `# Agent instructions` and `Before you call work complete`.
- **Integration:** an `install` produces an `AGENTS.md` byte-identical to the one `init`
  produces for the same adapter and scope.
- **Idempotency:** a second run adds no duplicate fences; a following `update` is a
  byte-for-byte no-op on the manifest.
- **Preservation:** user content outside the fences in an existing `AGENTS.md` survives
  an `init`/`install` merge.
- **Consent:** a pre-existing `AGENTS.md` is untouched by a non-interactive run without
  `--yes`, and merged when `--yes` is given.
- **Gates:** `npm run typecheck`, `npm run build`, `npm test` all green.

## 6. Follow-ups (implemented)

These were listed as out of scope for the P0 change and have since been implemented
and verified.

- **P1-C — `alwaysApply: true` on the rule assets.** Done. `verity-core.md`,
  `verity-verification.md`, and `verity-ownership.md` now declare `alwaysApply: true`,
  so Cursor/Trae keep them always-on instead of auto-attached. Locked by a test that
  parses the shipped assets.
- **P1-D — a real task id for the checkpoint hook.** Done. `defaultTaskId(cwd)` in
  `src/cli/args.ts` derives the default from the working directory name (falling back
  to `default`), so checkpoints from unrelated projects no longer collide on one row.
- **P2-E — `trae` in the `--agent` list.** Done. `references/cli.md` now lists
  `cursor`, `trae`, `opencode`, `generic`.
- **P2-F — duplicated `@ts-nocheck`.** Done. The second `@ts-nocheck` in
  `src/configuration/merge.ts` was removed; only the file-header one remains.
- **P2-G — trim the `SKILL.md` description.** Done. The frontmatter description was
  shortened to cut the fixed per-turn token cost while keeping the activation signals.
- **P2-H — gate `AGENTS.md` to project scope.** Decided: `AGENTS.md` is a project-root
  convention and is emitted for a **project** install only. Applied to every adapter
  (`cursor`, `trae`, `opencode`, `generic`) via the `scope`-aware `rendererFor`, so a
  global install no longer writes a stray `~/AGENTS.md`. Locked by renderer unit tests
  and by `init`/`install` end-to-end tests.

## 7. Verification

- `npm run typecheck`, `npm run build`, `npm test` all green.
- Unit coverage added for P1-C (shipped assets), P1-D (`defaultTaskId` and
  `parseCliArgs`), and P2-H (per-adapter global-vs-project scope gating, plus a
  `rendererFor` scope-threading check).
- Integration coverage added proving a global `init` and a global `install` write no
  `AGENTS.md` under the home directory, while the project path still does.
