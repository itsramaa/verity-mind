# Changelog

All notable changes to this project are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/)
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.1.5] - 2026-11-30

### Added

- `install` now writes the instruction file (`AGENTS.md`) in the chosen scope,
  byte-identical to what `init` writes, and records it in the manifest - one
  command is enough for the agent to receive the mandate preamble.
- `AGENTS.md` carries a fenced `agent-instructions` preamble section (the working
  rules and the emphatic gate mandate), written on first run and updated in place
  on later runs without duplicate fences.
- **Trae IDE adapter** (supported). Trae keeps everything agent-specific under
  `.trae/`, and each path is documented, not guessed:
  - skills in `.trae/skills/<name>/SKILL.md` (project) and `~/.trae/skills` (global);
  - rules in `.trae/rules/*.md` (project) and `~/.trae/user_rules/*.md` (global) -
    Trae names the global rules directory differently from the project one;
  - slash commands in `.trae/commands/*.md` (project) and `~/.trae/commands` (global);
  - hooks merged into `.trae/hooks.json`.
- Trae rule renderer: Markdown with YAML frontmatter (`description`, `globs`
  as a quoted list, `alwaysApply`), plus a project-root `AGENTS.md` baseline
  (project scope only - Trae imports `AGENTS.md` from the project root, so a
  global install does not create a file nothing reads).
- Slash-command component (`command:verity`): the `/verity` command ships as
  `assets/commands/verity.md` and installs into any adapter that has a commands
  directory (Trae: `.trae/commands`).
- Trae hook payload in `assets/hooks/lifecycle.patch.json`, under a per-adapter
  `__trae` subtree (`{"version": 1, "hooks": {"Stop": [ … ]}}`). The installer
  selects a per-adapter subtree (`__<adapterId>`) when present and otherwise
  falls back to the Cursor-style `hooks` document, so one patch asset serves
  every adapter without one agent's schema leaking into another's config.
- Trae skills discovery roots for `status` / `doctor` (`~/.trae/skills`,
  `<project>/.trae/skills`).

### Changed

- `rendererFor(adapterId, scope)` now takes the install scope, so a renderer can
  choose a scope-specific path (Trae: `.trae/rules` vs `.trae/user_rules`).
- `ComponentKind` and the engineering-config schema accept a `command`
  component; `install` / `init` labels and `--agent` help list Trae.
- `AGENTS.md` is a project-root convention, so it is emitted for project-scope
  installs only across **every** adapter (`cursor`, `trae`, `opencode`,
  `generic`); a global install no longer writes a stray `~/AGENTS.md`.
- The checkpoint default task id now derives from the working directory name
  (`defaultTaskId`) instead of the constant `default`, so checkpoints from
  unrelated projects no longer collide on one task row. Pass `--task-id`
  explicitly to keep several tasks apart in one directory.
- The three shipped rule assets (`verity-core`, `verity-verification`,
  `verity-ownership`) declare `alwaysApply: true`, so Cursor/Trae keep them
  always-on rather than auto-attached.
- `references/cli.md` lists `trae` in the `--agent` set, and the `SKILL.md`
  description was trimmed to cut its fixed per-turn token cost.

### Fixed

- The instruction preamble is no longer dropped from `AGENTS.md`; the mandate
  reaches the agent instead of being dead code.

## [0.1.4] - 2026-11-30

### Added
- Real `.verity-mind/` knowledge engine: a discovery engine (project name,
  languages, test frameworks, each with evidence) and a knowledge store that
  loads the knowledge base, merges new facts without dropping `confirmed` ones,
  and marks what has gone stale. Replaces the previous `NotImplementedError`
  stubs under `src/intelligence/discovery` and `src/intelligence/knowledge`.
- `assets/skills/verity-mind/lifecycle.yml` — the machine-readable
  create/read/update/delete contract for each `.verity-mind/` file class, with
  a loader (`src/intelligence/lifecycle.ts`) and a coverage validator proving
  every shipped scaffold file is managed by exactly one class.
- `verity-mind update` now runs discover → merge → mark-stale on `.verity-mind/`
  and writes `state/update.yml`; `verity-mind doctor` gains a `knowledge-base`
  gate check. Malformed knowledge docs fail `update` with exit code 5; stale
  tests are surfaced as a warning.

### Changed
- Scanner defaults now live in one place (`src/core/scanner-defaults.ts` with a
  dependency-free `node`-only mirror at `assets/skills/verity-mind/scripts/lib/scanner-defaults.mjs`);
  the dead-code, duplication, and stale-test scripts import it instead of
  inlining their own copies.
- Awareness loop wired across `AGENTS.md`, `SKILL.md` (new "Unclear or garbled
  input" routing section), `assets/rules/` (verity-core, verity-verification),
  and the user-facing `AGENTS.md` payload generated by `init`, so no rule,
  script, or lifecycle contract ships without the agent being told to run it.
- Removed unverifiable internal design-doc references (`PRD §…`, `SCR-…`,
  `CFG-…`) from source docstrings.

## [0.1.3] - 2026-11-29

### Added

- `verity-mind init` writes a top-level `.gitignore` for project scope,
  excluding the `.verity-mind/` runtime files (`manifest.json`, `backups/`,
  `runtime.db`) so they are never committed even if the scaffold's nested
  `.gitignore` is missed. The committed scaffold itself is preserved.

### Fixed

- Scanner config: the standalone scanner scripts (`dead-code-scanner`,
  `duplication-scanner`, `project-scanner`, `stale-test-checker`) now share one
  dependency-free loader (`scripts/lib/scanner-config.mjs`) that correctly reads
  the block-sequence `scanners.yml` that `verity update` writes. Previously the
  hand-rolled parser typed a block sequence as an object, which crashed the
  scanners with `config.excludePatterns?.filter is not a function` /
  `config.testPatterns?.map is not a function` (or silently dropped user config).
- `stale-test-checker`: test patterns now match the file's **relative path**
  (so path-scoped patterns like `tests/**` work) instead of just the basename,
  and a scan that matched no test files now reports `UNVERIFIED` rather than a
  false `VERIFIED`.
- The shared loader guarantees array config fields stay arrays, so a malformed
  or hand-edited `scanners.yml` can no longer crash a scanner.
- The generated `.cursorignore` / `.ignore` patterns were written as
  `# __verityMind: …` comments, so they took no effect in the ignore file.
  They are now plain patterns that actually work; legacy commented lines are
  stripped on the next run.
- `verity-mind init` now also merges the checkpoint hook (`.cursor/hooks.json`),
  so a default-enabled install happens from `init`, not only from `install`.
- Language detection tagged every project with every language (a missing marker
  file was treated as "found") and keyed both JS and TS on `package.json`. Now a
  JS-only project is detected as JS; TS requires `tsconfig.json`.

## [0.1.2] - 2026-11-29

### Added

- Update awareness: `verity-mind status` and `verity-mind update` look up the
  latest published version on the npm registry (best-effort - an offline or
  flaky registry never blocks the command; gated to interactive TTY or the
  `--check-for-updates` flag). When a newer version exists they print the exact
  fetch command and the follow-up `verity-mind update` step that re-syncs the
  installed files to every affected location.
- `--check-for-updates` flag to force the registry lookup on `status` / `update`.

## [0.1.1] - 2026-11-29

### Added

- Interactive `verity-mind install`: choose scope, agent(s), and components,
  then confirm the concrete plan. Non-interactive runs (`--yes`, CI) keep the
  detected defaults.
- `verity-mind install --components <ids>` to select components without the
  prompt (scripted installs).
- Postinstall hint: `npm install verity-mind` now prints the next step
  (`verity-mind install`) without writing any files.
- `verity-mind init` now seeds the `.verity-mind/` project-intelligence scaffold
  (domains, contracts, config, architecture, decisions) when it is missing, in
  addition to generating the agent configuration. Seeding is ownership-aware and
  never overwrites an existing file.
- `calc-assert` and `state-assert` deterministic verdict scripts. A computed
  value is `VERIFIED` only against an independently derived expected value (with
  float tolerance); a post-condition is `VERIFIED` only from a store read-back
  that keeps the four falsy states (`absent` / `null` / `0` / `""`) distinct.
- `completion-checker` now refuses `COMPLETE` for a calculation or state claim
  that lacks the matching `calc-assert` / `state-assert` verdict; plain-string
  criteria stay behavioral, so existing evidence documents keep working.
- `references/boundaries.md`: a per-domain boundary catalog (numbers, money,
  dates, strings, collections, enums, state machines, I/O) that feeds test
  plans and the value/state asserts.

### Changed

- `references/test.md`: added the "assert the value, not the presence" rules,
  the four falsy states, shared-concept impact mapping, and a POST/PATCH
  mutation-test recipe with a worked `POST /orders` example.
- The skill script registry now lists 12 scripts; `calc-assert` and
  `state-assert` are documented in `scripts/README.md`, `SKILL.md`, and the
  top-level `README.md`.

## [0.1.0] - 2026-11-29

### Added

- TypeScript CLI published as the `verity-mind` npm package.
- `install`, `update`, `uninstall`, `status`, and `doctor` commands.
- Global and project installation scopes.
- Cursor adapter (skills, rules, hooks) and generic Agent Skills adapter.
- Ownership manifest so uninstall only removes files VERITY MIND installed.
- Timestamped backups taken before any file is overwritten.
- `--dry-run` plan output that touches nothing, and non-zero exit codes for conflicts.
- Merge-safe `hooks.json` handling: `--with-hooks` appends VERITY MIND's marked
  entries into the agent hooks file, never rewrites it, backs it up first, and
  `uninstall` strips exactly the entries that were added.
- SQLite-backed task and checkpoint runtime via built-in `node:sqlite`
  (`~/.verity-mind/runtime.db`), with `checkpoint` and `task list|show|start`
  commands - no native dependency, so the same install works cross-platform.
- Generated JSON Schemas shipped in `assets/schemas`.
- `/verity` skill payload: `SKILL.md`, on-demand references, rules, hook template.
- `templates/.verity-mind` project intelligence scaffold with `UNKNOWN` placeholders.
- Agent configuration management: an internal model rendered per-adapter
  (Cursor `.mdc` + `.cursorignore`, generic `AGENTS.md`, OpenCode `.ignore`),
  with `auto` / `manual` / `off` management modes, safe merge of shared files,
  and a pre-write diff.
- `verity-mind init` with `--full` / `--compact` depth and `--mode` selection.
- Skill `scripts/`: ten self-contained, node-runnable checks (environment,
  scanner, change detection, knowledge validation, verification runner, git
  safety, completion checker, dead-code, duplication, stale-test).
- Shared `core/shared` process runner + output used by the CLI and probes.
- Closed skill-script registry and Node launch adapter in `core/shared`, so a
  host runs a known script by name only - never an arbitrary path - and reads
  back the script's own verdict.
- Cursor built-in skills detection: `~/.cursor/skills-cursor` is now a
  discovery root (source `cursor-builtin`), found but never copied.
- `AGENTS.md` baseline rendered for every adapter (Cursor, OpenCode, generic)
  with a consent gate: if a user `AGENTS.md` already exists, `init` asks
  before merging rather than overwriting.
- Rule `verity-ownership.md`: "never destroy without asking" — covers both
  file overwrites and deleting code flagged as unused (dead code may be a
  stub, not garbage).
- Hygiene capability: three deterministic scanners (`dead-code-scanner`,
  `duplication-scanner`, `stale-test-checker`) that surface candidates with a
  guessed intent (`unimplemented` / `dead` / `unknown`), never auto-delete.
- Reference `hygiene.md` + pointers from `critic.md`, `test.md`, `intelligence.md`
  for the human-in-the-loop cleaning workflow (implement / delete / keep with
  pro/cons).
- `/verity clean|tidy` routing in `SKILL.md` pointing to the hygiene workflow.
- Concurrency support: advisory manifest lock (`core/lock.ts`) serialising the
  manifest read-modify-write across `install`, `update`, `uninstall`; stale
  reclaim and timeout.
- Task provenance: `ownerId` and `originCwd` on `TaskRecord` and `CheckpointRow`,
  persisted in SQLite with WAL mode so checkpoints from different worktrees are
  distinguishable in the shared home database.
- Extended `git-safety-checker` to list staged file paths.
- Extended `lifecycle.md` with multi-agent guidance: provenance, lock,
  `git-safety-checker` before write, one-primary-writer rule.
- Lock test: concurrent serialization, stale reclaim, timeout.
- `verity-mind goal` command: strategic goal records (`--risk-level`, `--domains`)
  persisted to the runtime store, routed from `/verity goal`.
- Scanner config system: `.verity-mind/config/scanners.yml` managed by
  `verity update`, with per-script loaders and hardcoded defaults as fallback.
- Per-rule fenced AGENTS.md sections with versioning and legacy-fence migration.
- Skill capability registry + `cli-awareness`; `references/cli.md` documenting
  the `verity-mind` CLI; intent-classification routing in `SKILL.md`.

### Changed

- Skill renamed from `eng` to `verity-mind`; the command prefix is now
  `/verity` instead of `/eng`.
- Project intelligence scaffold renamed from `.engineering/` to `.verity-mind/`,
  unified with the project runtime directory. Both the committed scaffold and
  the per-project `manifest.json` now live under `<project>/.verity-mind/`;
  a shipped scaffold `.gitignore` keeps the runtime files (`manifest.json`,
  `backups/`, `runtime.db`) out of version control while the scaffold itself
  is committed.
- AGENTS.md is now a baseline for every adapter, not just generic.
- `SCRIPT_REGISTRY` extended from 7 to 10 scripts (added the three hygiene
  scanners).
