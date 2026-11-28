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

`npx verity-mind install` (the CLI) and `/verity init` (an agent-side skill) are
different things. The CLI installs files; the skill is interpreted by the agent.
Keeping them in separate trees (`src/` vs `assets/` and `templates/`) prevents
them from being confused.

### Naming: the `verity-mind` skill and the `/verity` command

The skill was renamed from `eng` to `verity-mind`, and the command prefix from
`/eng` to `/verity`, so the payload matches the package name. The folder is
`assets/skills/verity-mind/`; the command users type is `/verity`.

### Agent config is managed per-adapter, not copied

Agent configuration follows the extension PRD: one internal model is rendered
by an adapter-specific renderer into that agent's native files. Cursor gets
`.mdc` + `.cursorignore`; a generic agent gets `AGENTS.md`. Shared files are
merged (union for ignore, fenced section for instructions), never rewritten,
and are governed by a management mode (`manual` is the default).

### Skill scripts are self-contained ESM

The deterministic checks in `assets/skills/verity-mind/scripts/` are plain
`.mjs` so they run directly under `node` with no build step, which is what lets
an agent invoke them in place. They stay out of the compiled `dist/` and out
of the "no raw TypeScript in the tarball" rule.

### Installers are copy-based, not symlink-based

On Windows, symbolic links require Developer Mode or elevated privileges. The
installer therefore copies files and records ownership in a manifest instead of
creating links. This is more portable and easier to uninstall.

### `yaml` over `js-yaml`

`/verity update` must round-trip YAML the user has written, including comments.
The `yaml` package preserves them; `js-yaml` does not. A rule-based editor that
silently drops comments would corrupt the user's knowledge base.

### Zod as the schema source, JSON Schema as the projection

Zod gives us types and runtime validation in the same definition. A build step
projects it to JSON Schema, which is what non-Node tooling (agents, other CLI
tools) validates against. CI enforces that the two never drift apart.

### Agent hooks install via merge, opt-in with `--with-hooks`

The installer merges VERITY MIND's marked entries into the agent's hooks file;
it never rewrites the file wholesale. Entries carry a marker key so `uninstall`
strips exactly what was added. The merge machinery is unit-tested, and the merge
is shown in the plan before it is written, with the file backed up first.

Because the host `hooks.json` schema is not verified across agent versions, the
shipped entry keeps a `note` telling the user to match the exact field names to
their agent's documented hooks config before relying on it. It is off by default
and requires `--with-hooks`.

### Runtime state is local SQLite (`node:sqlite`)

The task and checkpoint store lives in `~/.verity-mind/runtime.db`, opened with
Node's built-in `node:sqlite` module. No native dependency, so the same package
installs on Windows, macOS, and Linux. The decision to keep runtime state local
(while committed knowledge goes under `.engineering/`) is the one the PRD lists
as open; this is the direction v0.1 took.


## Open

- **Distribution shape** (§22.1): hybrid global+project chosen for v0.1. A
  project-only or global-only model is still a future simplification to evaluate.
- **Graphify integration** (§22.2): detection is in place; CLI/MCP preference
  is recorded in the manifest and used by the discovery layer in v0.2.
- **Runtime persistence** (§22.3): decided for v0.1 - local SQLite via
  `node:sqlite`. A hybrid (SQLite runtime + committed metadata) remains a
  candidate once multi-agent task coordination lands.
- **Agent priority** (§22.4): Cursor is first, OpenCode second. OpenCode
  detection is registered but not installable.
- **Knowledge ownership** (§22.5): project intelligence is committed; runtime
  state is local. The seed-vs-owned split in the manifest already enforces that
  boundary at the file level.
