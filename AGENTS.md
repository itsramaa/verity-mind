# AGENTS.md — working on the VERITY MIND repo

Rules for agents and contributors working **in this repository** (the VERITY
MIND source). These are different from the rules shipped *to users* under
`assets/rules/` (which are installed into agents). This file governs how we
maintain the project itself.

## Release discipline

- **Do not release unless explicitly asked.** No version bumps, no
  `npm publish`, no creating a GitHub release, and no pushing a `v*` tag.
- The `publish.yml` workflow runs automatically on any `v*` tag and on
  dispatch. Tagging is therefore a release act - only do it when the user asks.
- Bumping `package.json`/`package-lock.json` version and moving the `[Unreleased]`
  changelog section are part of a release and are also "only when asked".

## Build & test before commit

- Run `npm run typecheck`, `npm run build`, and `npm test` and confirm all
  green before committing. CI enforces this on every push to `main`.
- Keep the JSON Schemas in sync with the Zod source: run `npm run gen:schemas`
  and commit the regenerated `assets/schemas/*.json`. The `check:schemas` CI
  step fails on drift.

## What ships vs. what is dev-only

- The npm package ships `bin`, `dist`, `assets`, `templates`, and docs only
  (see the `files` field in `package.json`). Never let raw `src/`, `tests/`,
  or `scripts/` leak into the tarball - the `package` CI job checks for that.
- `assets/rules/` and `templates/.verity-mind/` are payload installed into
  users' environments. Keep them free of anything specific to this repo.
- Contributor tooling (CI, build scripts, this file) stays out of the payload.

## Repo hygiene

- Product docs (`PRD.md`, `PRODUCT.md`, `ADDITIONAL(S).md`, `docs/decisions.md`)
  are gitignored on purpose. Do not `git add -f` them.
- Keep `bin/verity-mind.mjs` executable in git (the exec bit); otherwise the
  CLI binary is dropped from the published package.
- `.env.test` holds test secrets and is gitignored. Use `.env.test.example`
  as the tracked template.

## Interactive vs. non-interactive

- Anything that prompts (install, checkpoint confirmation) must be TTY-gated.
  On a non-interactive shell, CI, or `--yes`/`--json`, the code path must never
  block on input and must fall back to the documented defaults.
- Never write a shared user file without backing it up first and without a
  consent gate (`init` asks before merging an existing `AGENTS.md`).
