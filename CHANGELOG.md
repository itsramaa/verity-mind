# Changelog

All notable changes to this project are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/)
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.1.0] - 2026-11-28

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
- `/eng` skill payload: `SKILL.md`, on-demand references, rules, hook template.
- `templates/.engineering` project intelligence scaffold with `UNKNOWN` placeholders.
