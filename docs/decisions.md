# Decisions

Decisions made for v0.1, and the ones deliberately left open. The open items
track PRD §22; this file records the direction actually taken by the code, not
the intention to take it.

## Made

### Distribution is a single npm package

VERITY MIND ships as one package with its payload (skills, rules, hooks,
templates, schemas) bundled inside it. The CLI copies from its own `assets/` and
`templates/` directories. A monorepo of separately-published packages is not
justified at v0.1: nothing outside the CLI consumes the payload as its own
dependency.

### `assets/`, not `packages/`

The PRD's initial layout used `packages/`, which collides with the npm
workspaces convention and implies the payload is source code. It is not: it is
shipped verbatim and never compiled. `assets/` makes that explicit.

### Payload and CLI are separate deliverables

`npx verity-mind install` (the CLI) and `/eng init` (an agent-side skill) are
different things. The CLI installs files; the skill is interpreted by the agent.
Keeping them in separate trees (`src/` vs `assets/` and `templates/`) prevents
them from being confused.

### Installers are copy-based, not symlink-based

On Windows, symbolic links require Developer Mode or elevated privileges. The
installer therefore copies files and records ownership in a manifest instead of
creating links. This is more portable and easier to uninstall.

### `yaml` over `js-yaml`

`/eng update` must round-trip YAML the user has written, including comments.
The `yaml` package preserves them; `js-yaml` does not. A rule-based editor that
silently drops comments would corrupt the user's knowledge base.

### Zod as the schema source, JSON Schema as the projection

Zod gives us types and runtime validation in the same definition. A build step
projects it to JSON Schema, which is what non-Node tooling (agents, other CLI
tools) validates against. CI enforces that the two never drift apart.

### Agent hook installation is deferred to v0.5

`--with-hooks` is a reserved flag that is accepted and rejected, not silently
ignored. The installer can already merge JSON without overwriting
(`src/core/json-merge.ts`, unit-tested), but it does not ship a hook payload
until the host `hooks.json` schema has been verified against a specific agent
version. Writing an unverifiable entry into a shared config file would violate
PRD §15.3 more than refusing to write would.

### No SQLite yet

The runtime task registry is a v0.5 deliverable. The persistence strategy
(§22 decision 3) is open. What is fixed in advance is the shape: a `store.ts`
port in `src/runtime/` that a SQLite or file-backed implementation can fill in
without touching the command layer.

## Open

- **Distribution shape** (§22.1): hybrid global+project chosen for v0.1. A
  project-only or global-only model is still a future simplification to evaluate.
- **Graphify integration** (§22.2): detection is in place; CLI/MCP preference
  is recorded in the manifest and used by the discovery layer in v0.2.
- **Runtime persistence** (§22.3): local SQLite, project-local YAML, or hybrid.
- **Agent priority** (§22.4): Cursor is first, OpenCode second. OpenCode
  detection is registered but not installable.
- **Knowledge ownership** (§22.5): project intelligence is committed; runtime
  state is local. The seed-vs-owned split in the manifest already enforces that
  boundary at the file level.
