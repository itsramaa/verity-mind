<div align="center">

<img src="assets/images/verity-mind-logo.png" alt="VERITY MIND logo" width="112" />

# VERITY MIND

### The engineering-intelligence layer for AI coding agents

**Think critically. Engineer deliberately. Prove everything.**

Beyond code generation, toward engineering intelligence.

[![Release](https://img.shields.io/github/v/release/itsramaa/verity-mind?style=for-the-badge&color=6477e8)](https://github.com/itsramaa/verity-mind/releases)
[![License](https://img.shields.io/badge/license-ISC-2ea44f?style=for-the-badge)](./LICENSE)
[![Node](https://img.shields.io/badge/node-22.12.0%2B-43853d?style=for-the-badge&logo=node.js&logoColor=white)](https://nodejs.org/)
[![CI](https://img.shields.io/github/actions/workflow/status/itsramaa/verity-mind/ci.yml?style=for-the-badge&label=CI)](https://github.com/itsramaa/verity-mind/actions)
[![Agent](https://img.shields.io/badge/agent-Cursor%20%7C%20Trae-6c9bd2?style=for-the-badge)](https://cursor.com)
[![Language](https://img.shields.io/badge/language-TypeScript-3178c6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)

<br />

<!-- Replace this placeholder with the final product banner. -->
<img src="assets/images/verity-mind-banner.png" alt="VERITY MIND — engineering intelligence for AI coding agents" width="100%" />

<br />

<a href="#quick-start">Quick start</a> ·
<a href="#how-it-works">How it works</a> ·
<a href="#capabilities">Capabilities</a> ·
<a href="#commands">CLI reference</a> ·
<a href="#architecture">Architecture</a>

<br />

```bash
npx verity-mind install --global
```

**One command. An engineering discipline for your AI coding agent.**

</div>

---

## The problem

AI coding agents have become remarkably good at producing code.

They can generate thousands of lines, create an architecture, write tests, patch a bug, and confidently report that everything is done.

But generated code is not proof. A test file is not proof that the test ran. A passing unit test is not proof that the real business flow works.

And when an agent skips understanding the existing project, reinvents something that is already available, or hides uncertainty behind a confident answer, the verification work lands back on the developer.

**VERITY MIND exists to close that gap.**

It installs an engineering discipline into your agent environment: a skill, concise rules, deterministic checks, and a persistent project-intelligence scaffold.

It is not another coding agent. It is the layer that helps your existing agent understand, reason, verify, and preserve what it learns.

> An agent should never be trusted merely because it sounds confident.
> It earns trust through **understanding, reasoning, and evidence**.

## What is VERITY MIND?

VERITY MIND is an npm CLI that equips AI coding agents with a repeatable engineering workflow.

|                             | What it provides                                                                            |
| --------------------------- | ------------------------------------------------------------------------------------------- |
| **Engineering discipline**  | A skill and rules that guide the agent through an evidence-based workflow.                  |
| **Agent integration**       | Native configuration rendering for supported agent environments. Cursor and Trae IDE are supported today. |
| **Deterministic checks**    | Scripts that inspect the environment, project, changes, tests, and completion evidence.     |
| **Persistent intelligence** | A `.verity-mind/` project scaffold for knowledge, decisions, and validation.                |
| **Task continuity**         | A local SQLite runtime for tasks and checkpoints across sessions.                           |
| **Safe installation**       | Backups, ownership tracking, dry runs, and conservative uninstall behavior.                 |

<details>
<summary><strong>At a glance: the product contract</strong></summary>

- Understand before execution.
- Reuse before reinvention.
- Challenge before agreement.
- Evidence before confidence.
- Verify before completion.
- Persist useful project knowledge.
- Never fake completeness.

</details>

---

## How it works

Every engineering request follows the same loop:

```mermaid
flowchart TD
    A["Understand<br/>Inspect project, contracts, and conventions"] --> B["Reuse<br/>Find existing tools, skills, and logic"]
    B --> C["Challenge<br/>Question assumptions and compare alternatives"]
    C --> D["Evidence<br/>Collect observable facts and test results"]
    D --> E["Verify<br/>Run checks against actual behavior"]
    E --> F["Persist<br/>Record decisions and project knowledge"]
    F --> A
```

A request is classified into an intent. That intent points the agent to the relevant capability, references, and deterministic scripts. The result is a verdict that can be inspected and reproduced.

<!-- Screenshot placeholder: replace with a real terminal or workflow capture. -->
<!-- <p align="center">
  <img src="assets/screenshots/workflow.png" alt="VERITY MIND workflow screenshot placeholder" width="92%" />
  <br />
  <sub>Screenshot placeholder — replace with a real VERITY MIND workflow capture.</sub>
</p> -->

## The seven engineering principles

These principles define the behavior VERITY MIND is designed to enforce.

|   # | Principle                       | What it means                                                                                                                                 |
| --: | ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
|  01 | **Understand before execution** | Discover the existing implementation, contracts, and conventions before changing anything. No implementation based on unverified assumptions. |
|  02 | **Reuse before reinvention**    | Find the tool, skill, or logic that already does the job. A second copy is a defect, not progress.                                            |
|  03 | **Challenge before agreement**  | State the assumption, the risk, and at least one alternative before accepting a proposal.                                                     |
|  04 | **Evidence before confidence**  | A claim is not evidence. A passing unit test is not proof of business behavior.                                                               |
|  05 | **Verify before completion**    | Work is complete only when acceptance criteria are met and the relevant checks actually ran.                                                  |
|  06 | **Knowledge persists**          | Understanding and decisions live in `.verity-mind/`, structured and traceable beyond the current session.                                     |
|  07 | **Never fake completeness**     | Failed checks remain failed. Missing evidence remains missing. Unknowns stay unknown.                                                         |

## The shift

<table>
<thead>
<tr>
<th>Traditional AI workflow</th>
<th>With VERITY MIND</th>
</tr>
</thead>
<tbody>
<tr><td>Generate code quickly</td><td>Understand before implementing</td></tr>
<tr><td>Assume existing logic</td><td>Discover and reuse existing logic</td></tr>
<tr><td>Agree with the user's proposal</td><td>Challenge assumptions constructively</td></tr>
<tr><td>Trust generated tests</td><td>Verify actual behavior</td></tr>
<tr><td>Claim the task is complete</td><td>Demonstrate completion with evidence</td></tr>
<tr><td>Forget project context</td><td>Keep persistent project intelligence</td></tr>
<tr><td>Rebuild what already exists</td><td>Integrate existing capabilities</td></tr>
<tr><td>Hide uncertainty</td><td>Report unknowns explicitly</td></tr>
</tbody>
</table>

---

## Capabilities

The `/verity` skill routes engineering requests to one of eight intents. It also responds to natural-language engineering questions, not only requests that begin with `/verity`.

| Intent     | Purpose                                                                        |
| ---------- | ------------------------------------------------------------------------------ |
| `execute`  | Carry out engineering work using the project's actual context and conventions. |
| `critique` | Challenge an implementation, proposal, design, or assumption.                  |
| `decide`   | Evaluate options, trade-offs, risks, and alternatives.                         |
| `clean`    | Identify maintainability and code-hygiene opportunities.                       |
| `verify`   | Run relevant checks and assess evidence against acceptance criteria.           |
| `plan`     | Break down engineering goals into actionable work.                             |
| `track`    | Maintain task state and continuity.                                            |
| `config`   | Inspect and manage VERITY MIND configuration.                                  |

Examples of natural-language requests:

- "Why does this fail?"
- "Review this implementation and challenge its assumptions."
- "Find existing functionality before adding another implementation."
- "Verify whether this flow works end to end."
- "What evidence supports calling this task complete?"

Each intent maps to a capability and its detail reference, backed by deterministic scripts.

---

## Quick start

### Requirements

- **Node.js:** `22.12.0` or later.
- A supported agent environment. Cursor and Trae IDE are supported today.

### 1. Install

Get the CLI, then run the interactive install. `npm install` only puts the
`verity-mind` command on your PATH; it does not touch your environment. The real
setup is the interactive `verity-mind install`:

```bash
npm install -g verity-mind   # one time; or skip and use `npx verity-mind`
verity-mind install          # the interactive setup
```

`verity-mind install` is fully opt-in. Before anything is written it asks, in
order:

1. **Scope** — global (your home directory) or this project.
2. **Agents** — Cursor, Trae IDE, the agent-neutral skills location, or a combination.
3. **Components** — the `/verity` skill, the rules, the `.verity-mind/`
   scaffold, and (opt-in) the checkpoint hooks.
4. **Confirm** — the exact files that would be written, then a yes/no.

In non-interactive use (CI, `--yes`, scripted) the prompts are skipped and the
detected defaults apply: the detected agent, global scope, and default components.

```bash
# scripted / project-local, no prompts
npx verity-mind install --project --yes

# force a specific agent and add the checkpoint hooks
verity-mind install --agent cursor --with-hooks

# install for Trae IDE (rules, skills, /verity command, and hooks under .trae/)
verity-mind install --agent trae
```

<p align="center">
  <img
    src="assets/images/verity-cli.png"
    alt="VERITY MIND CLI installation experience"
    width="100%"
  />
  <br />
  <sub>The interactive VERITY MIND installation experience through the CLI.</sub>
</p>

### 2. Diagnose your environment

```bash
verity-mind doctor
```

Run `doctor` first in a new environment. It surfaces missing tools and incompatible runtimes before you build on top of them.

<p align="center">
  <img
    src="assets/images/verity-doctor.png"
    alt="VERITY MIND environment diagnostic experience"
    width="100%"
  />
  <br />
  <sub>Diagnose your environment and identify potential setup issues before starting engineering work.</sub>
</p>

### 3. Initialize the project

```bash
verity-mind init --full
```

`init` does two things in one step: it seeds the `.verity-mind/` project-intelligence
scaffold (domains, contracts, config, architecture, decisions — created once if
absent, never overwriting an existing file), then generates the agent
configuration (AGENTS.md, rules, ignore file) from the internal model.

For the mandatory stages only:

```bash
verity-mind init --compact
```

### 4. Inspect the installation

```bash
verity-mind status
```

<details>
<summary><strong>Installation options</strong></summary>

| Option            | Behavior                                                 |
| ----------------- | -------------------------------------------------------- |
| `--global`, `-g`  | Install under the user's home directory.                 |
| `--project`, `-p` | Install into the current project.                        |
| `--dry-run`       | Preview planned changes without applying them.           |
| `--force`         | Force an operation where supported.                      |
| `--yes`, `-y`     | Skip interactive confirmations where safe.               |
| `--no-backup`     | Disable backups. Use with care.                          |
| `--agent <id>`    | Target a specific agent adapter.                         |
| `--components <ids>` | Comma-separated component ids to install, skipping the prompt (e.g. `skill:verity-mind,rule:verity-core,template:engineering`). |
| `--json`          | Emit machine-readable output.                            |
| `--verbose`, `-v` | Show additional diagnostic output.                       |
| `--with-hooks`    | Merge checkpoint hook entries into the agent hooks file. |
| `--check-for-updates` | Look up a newer published version on `status` / `update` (best-effort; never blocks the command). |
| `--help`, `-h`    | Show command help.                                       |
| `--version`, `-V` | Print the CLI version.                                   |

</details>
<summary><strong>Installation options</strong></summary>

| Option            | Behavior                                                 |
| ----------------- | -------------------------------------------------------- |
| `--global`, `-g`  | Install under the user's home directory.                 |
| `--project`, `-p` | Install into the current project.                        |
| `--dry-run`       | Preview planned changes without applying them.           |
| `--force`         | Force an operation where supported.                      |
| `--yes`, `-y`     | Skip interactive confirmations where safe.               |
| `--no-backup`     | Disable backups. Use with care.                          |
| `--agent <id>`    | Target a specific agent adapter.                         |
| `--components <ids>` | Comma-separated component ids to install, skipping the prompt (e.g. `skill:verity-mind,rule:verity-core,template:engineering`). |
| `--json`          | Emit machine-readable output.                            |
| `--verbose`, `-v` | Show additional diagnostic output.                       |
| `--with-hooks`    | Merge checkpoint hook entries into the agent hooks file. |
| `--check-for-updates` | Look up a newer published version on `status` / `update` (best-effort; never blocks the command). |
| `--help`, `-h`    | Show command help.                                       |
| `--version`, `-V` | Print the CLI version.                                   |

</details>

---

## Commands

VERITY MIND separates stateful CLI operations from stateless one-shot checks.

| Command      | Purpose                                                                                                                |
| ------------ | ---------------------------------------------------------------------------------------------------------------------- |
| `install`    | Interactively install VERITY MIND: pick scope, agents, and components, then confirm the plan. Refuses where an installation already exists. |
| `update`     | Reconcile an existing installation with a newer package while preserving user edits and syncing scanner configuration. Also reports whether a newer published version is available; add `--check-for-updates` to force the registry lookup. |
| `init`       | Seed the `.verity-mind/` project scaffold (if missing) and generate agent configuration from the internal model. Supports `--full`, `--compact`, and `--mode`. |
| `goal`       | Create a strategic goal record with risk level and domains.                                                            |
| `checkpoint` | Record a task checkpoint in the SQLite runtime store.                                                                  |
| `task`       | Manage task records: `list`, `show <id>`, and `start <id>`.                                                            |
| `status`     | Inspect what is installed in a scope and whether it remains valid.                                                     |
| `doctor`     | Diagnose the machine. Exits non-zero when something blocks trust.                                                      |
| `uninstall`  | Remove files written by VERITY MIND. Modified files are kept.                                                          |
| `version`    | Print the package version.                                                                                             |

<details>
<summary><strong>Command examples</strong></summary>

**Install and inspect**

```bash
verity-mind install --global
verity-mind doctor
verity-mind status
```

**Initialize configuration**

```bash
verity-mind init --full --mode manual
verity-mind init --compact --mode auto
verity-mind init --mode off
```

**Create a goal**

```bash
verity-mind goal \
  --objective "Improve authentication reliability" \
  --risk-level L2 \
  --domains backend,security
```

**Track a task**

```bash
verity-mind task list
verity-mind task show refresh-rotation
verity-mind task start refresh-rotation
```

**Record a checkpoint**

```bash
verity-mind checkpoint \
  --task-id refresh-rotation \
  --state IN_PROGRESS \
  --note "Refresh-token flow is under verification"
```

**Preview changes**

```bash
verity-mind update --dry-run
```

**Uninstall**

```bash
verity-mind uninstall --global
```

</details>

### Common flags

```text
-g, --global             -p, --project
--dry-run                --force
-y, --yes                --no-backup
--agent <id>             --json
-v, --verbose            --with-hooks
--task-id <id>           --state <s>
--owner <o>              --objective <text>
--note <text>            --full / --compact
--mode <m>               --risk-level <L1|L2|L3>
--domains <d>            -h, --help
-V, --version
```

---

## Agent configuration

`init` renders one internal configuration model into each agent's native files. Each adapter has its own renderer; one agent's file layout is not blindly copied into another.

### Current output

| File                       | Purpose                                                       |
| -------------------------- | ------------------------------------------------------------- |
| `AGENTS.md`                | Shared baseline instructions for every adapter (project scope). |
| `.cursor/rules/*.mdc`      | Cursor-native rules generated by the Cursor adapter.          |
| `.cursorignore`            | Managed ignore patterns for Cursor.                           |
| `.trae/rules/*.md`         | Trae IDE rules (project scope) with YAML frontmatter.         |
| `.trae/user_rules/*.md`    | Trae IDE rules (global scope; Trae names this directory differently). |
| `.trae/commands/*.md`      | Trae slash commands, including `/verity`.                     |

If an `AGENTS.md` already contains user content, `init` and `install` ask before merging rather than overwriting it.

Rules are fenced per rule with a version, allowing a later `update` to refresh one rule without clobbering unrelated content.

### Management modes

| Mode                 | Behavior                                                          |
| -------------------- | ----------------------------------------------------------------- |
| `manual` _(default)_ | Shows a diff and asks before writing.                             |
| `auto`               | Applies safe changes; destructive changes still require approval. |
| `off`                | Reads the environment but never modifies it.                      |

### Full vs. compact initialization

| Mode        | Pipeline                                                                    |
| ----------- | --------------------------------------------------------------------------- |
| `--full`    | Detect → inspect existing configuration → build → render → apply → validate |
| `--compact` | Runs only mandatory initialization stages.                                  |

User content in shared files is preserved and backed up before a merge.

<details>
<summary><strong>Cursor integration details</strong></summary>

The Cursor adapter renders native `.mdc` rules and a `.cursorignore`, in addition to the shared `AGENTS.md` baseline (project scope).

The adapter architecture is designed to keep each agent's native configuration separate. The integration registry also provides discovery points for skills and MCP capabilities.

<!-- Replace with a real Cursor integration screenshot when available. -->
<p align="center">
  <img src="assets/images/cursor-integration.png" alt="Cursor integration screenshot placeholder" width="90%" />
  <br />
  <sub>Screenshot placeholder — replace with a real Cursor configuration capture.</sub>
</p>

</details>

<details>
<summary><strong>Trae IDE integration details</strong></summary>

Trae keeps everything agent-specific under a single `.trae/` directory, and the layout is documented rather than guessed:

- **Skills** — `.trae/skills/<name>/SKILL.md` (project), `~/.trae/skills` (global).
- **Rules** — `.trae/rules/*.md` (project), `~/.trae/user_rules/*.md` (global). Rules are Markdown with YAML frontmatter (`description`, `globs`, `alwaysApply`), and Trae also imports a project-root `AGENTS.md`.
- **Slash commands** — `.trae/commands/*.md` (project), `~/.trae/commands` (global). The `/verity` command is installed here.
- **Hooks** — `.trae/hooks.json`, in Trae's own schema (`{"version": 1, "hooks": { "Stop": [ … ] }}`).

A global install writes rules to `.trae/user_rules` (Trae's global rules directory) and does not emit an `AGENTS.md`: `AGENTS.md` is a project-root convention, so it is written for project-scope installs only — for every adapter, not just Trae.

</details>

---

## Deterministic scripts

The VERITY MIND skill ships twelve executable checks in `scripts/`.

Run them with Node.js. Each script prints JSON and a clear exit code. The AI makes the engineering decision; scripts perform deterministic work that must be reproducible.

| Script                 | Responsibility                                                       |
| ---------------------- | -------------------------------------------------------------------- |
| `environment-detector` | Detect runtime, package manager, tools, and MCP presence.            |
| `project-scanner`      | Inspect project structure and metadata.                              |
| `change-detector`      | Detect changes since the previous init or update.                    |
| `knowledge-validator`  | Validate `.verity-mind/` schemas, evidence, and confidence.          |
| `verification-runner`  | Run tests, lint, typecheck, and live tests; capture actual results.  |
| `calc-assert`          | Verify a computed value against an independently derived expected value (float tolerance). |
| `state-assert`         | Verify a post-condition read back after a mutation; keeps the falsy states distinct. |
| `git-safety-checker`   | Inspect staged files, user changes, and conflicts before writes.     |
| `completion-checker`   | Check acceptance criteria and evidence before marking work complete. |
| `dead-code-scanner`    | Surface possible unused-code candidates with guessed intent.         |
| `duplication-scanner`  | Detect near-duplicate blocks as a DRY signal.                        |
| `stale-test-checker`   | Find tests importing code that moved or no longer exports it.        |

> **Important:** Hygiene scanners surface candidates. They never delete code automatically. Deciding whether to implement, delete, or keep a candidate remains an engineering decision.

### CLI vs. scripts

| Use the CLI for               | Use scripts for                  |
| ----------------------------- | -------------------------------- |
| Stateful, cross-session work  | Stateless, one-shot checks       |
| Install and configuration     | Environment inspection           |
| Goals, tasks, and checkpoints | Project and change scanning      |
| Lifecycle management          | Verification and hygiene signals |

---

## Task and checkpoint runtime

Task state is stored locally in SQLite:

```text
~/.verity-mind/runtime.db
```

The runtime uses Node.js's built-in `node:sqlite`, so it does not require a native dependency.

The agent's **before context compaction** hook calls `verity-mind checkpoint` to persist the current task. If a session is interrupted, the task can be resumed from disk rather than relying on conversation history alone.

Checkpoints carry:

- `origin_cwd` — the originating working directory.
- `owner_id` — the owner identity used to distinguish state across worktrees or agents.

### Example

```bash
verity-mind checkpoint \
  --task-id refresh-rotation \
  --state IN_PROGRESS

verity-mind task list
verity-mind task show refresh-rotation
```

---

## Safe installation and ownership

Installation should not turn into a cleanup problem. VERITY MIND uses an ownership-aware approach to file changes.

| Mechanism                | Why it matters                                         |
| ------------------------ | ------------------------------------------------------ |
| Pre-write backup         | Existing content can be recovered.                     |
| Ownership manifest       | Records which files VERITY MIND installed or manages.  |
| Dry run                  | Lets you inspect planned changes before applying them. |
| Conservative merge       | Preserves user content in shared files.                |
| Safe uninstall           | Removes only files the installation owns.              |
| Modified-file protection | Keeps files that users changed after installation.     |

The ownership manifest is stored at:

```text
~/.verity-mind/manifest.json
```

Backups are stored under:

```text
~/.verity-mind/backups/
```

`--with-hooks` merges checkpoint hook entries into the agent's hooks file. It does not blindly overwrite the file: it backs it up first and records exactly what was added so uninstall can strip only those entries.

---

## What gets installed?

### Agent environment

```text
<agent>/
├── skills/
│   └── verity-mind/
│       ├── SKILL.md
│       ├── references/
│       └── scripts/
├── .cursor/            # Cursor
│   ├── rules/
│   │   └── *.mdc
│   └── hooks.json
├── .cursorignore
├── .trae/              # Trae IDE
│   ├── rules/          # project scope (user_rules/ in global scope)
│   │   └── *.md
│   ├── commands/       # slash commands, e.g. verity.md
│   │   └── verity.md
│   └── hooks.json
└── AGENTS.md
```

The exact native files depend on the selected agent adapter.

### VERITY MIND home

```text
~/.verity-mind/
├── manifest.json
├── backups/
└── runtime.db
```

### Project intelligence scaffold

For a project install, `.verity-mind/` is seeded once from `templates/` and then becomes user-owned.

`update` fills gaps and marks stale content, but does not overwrite a file that the user has edited.

Scanner configuration is stored at:

```text
.verity-mind/config/scanners.yml
```

It is managed by `verity-mind update`.

---

## Architecture

VERITY MIND is organized around a CLI, a shared internal configuration model, per-agent adapters, deterministic integrations, an intelligence layer, and a local runtime.

```mermaid
flowchart TB
    CLI["CLI<br/>install · init · update · doctor · task"]
    CORE["Core<br/>manifest · backup · ownership · safety"]
    CONFIG["Configuration model<br/>rules · renderers · merge · validation"]
    ADAPTERS["Agent adapters<br/>Cursor · Trae · generic · OpenCode"]
    INTEGRATIONS["Integrations<br/>skills · MCP · Graphify discovery"]
    INTELLIGENCE["Intelligence<br/>knowledge · scanner configuration"]
    RUNTIME["Runtime<br/>SQLite tasks · checkpoints"]
    ASSETS["Assets & templates<br/>skill · references · scripts · schemas"]

    CLI --> CORE
    CLI --> CONFIG
    CLI --> RUNTIME
    CONFIG --> ADAPTERS
    ADAPTERS --> INTEGRATIONS
    CONFIG --> ASSETS
    CORE --> ASSETS
    INTELLIGENCE --> ASSETS
    RUNTIME --> CLI
```

### Repository layout

```text
bin/                  npm executable shim
src/
├── cli/              CLI argument parsing and command entry points
├── core/             Install, uninstall, manifest, backup, lock, atomic FS
│   └── shared/       Shared process runner and output
├── configuration/    Internal model, renderers, merge, diff, ownership
├── adapters/         Agent detection and native renderers
├── integrations/     Graphify, skills, MCP discovery, capability registry
├── intelligence/     Scanner config sync, knowledge, validation
└── runtime/          SQLite task and checkpoint store
assets/               Skill payload, rules, hooks, and schemas
templates/            .verity-mind project intelligence scaffold
tests/                Unit, installer, configuration, init, script, lifecycle
```

---

## Development

### Prerequisites

- Node.js `22.12.0` or later.
- npm.

### Set up locally

```bash
git clone https://github.com/itsramaa/verity-mind.git
cd verity-mind

npm install
```

### Build and test

```bash
# Generate schemas and compile to dist/
npm run build

# Run the test suite
npm test

# Inspect the package contents
npm run pack:dry
```

The project snapshot documented here contains **112 tests across 20 files**. This count should be updated when the test suite changes.

### Run the CLI from source

```bash
node bin/verity-mind.mjs doctor
```

---

## Roadmap

**Shipped**

- [x] Installer CLI: `install`, `update`, `uninstall`, `status`, `doctor`
- [x] `/verity` skill with nine capabilities, intent-based routing, and on-demand references
- [x] Ten deterministic scripts (env, scanner, change, knowledge, verification, git-safety, completion, dead-code, duplication, stale-test)
- [x] SQLite task, checkpoint, and goal runtime
- [x] Scanner config (`.verity-mind/config/scanners.yml`) synced by `update`
- [x] Per-rule, versioned `AGENTS.md` fences with legacy migration

**Next**

- [ ] Publish to npm and ship via `npx verity-mind`
- [ ] Real installation and workflow screenshots
- [ ] Document supported agent adapters and their compatibility matrix
- [ ] Expand integration (MCP / skills) discovery docs
- [ ] Publish example project-intelligence records
- [ ] Maintain release notes and compatibility information

**Later**

- [ ] Tree-sitter AST scanning (optional native grammars, graceful regex fallback)
- [ ] OpenCode install path
- [ ] More agent adapters

Roadmap items are planning placeholders, kept in sync with GitHub issues and milestones.

## FAQ

<details>
<summary><strong>Is VERITY MIND another AI coding agent?</strong></summary>

No. It is an engineering-discipline layer that works with an existing coding agent. It provides skills, rules, deterministic checks, configuration, and persistent project intelligence.

</details>

<details>
<summary><strong>Does VERITY MIND guarantee that generated code is correct?</strong></summary>

No tool can honestly guarantee that. VERITY MIND makes the process more inspectable by requiring evidence, running checks, and reporting unknowns rather than treating confidence as proof.

</details>

<details>
<summary><strong>Does it overwrite my existing agent configuration?</strong></summary>

The installer is designed to preserve user content. It backs up files before overwriting, asks before merging existing `AGENTS.md` content, and tracks ownership so uninstall removes only what it wrote.

</details>

<details>
<summary><strong>What is the difference between `init --full` and `init --compact`?</strong></summary>

`--full` runs the complete initialization pipeline: detection, inspection, build, render, apply, and validation. `--compact` runs only mandatory stages.

</details>

<details>
<summary><strong>Where is task state stored?</strong></summary>

In `~/.verity-mind/runtime.db`, a local SQLite database powered by Node.js's built-in `node:sqlite`.

</details>

<details>
<summary><strong>Can I uninstall it without deleting my own changes?</strong></summary>

The uninstall command removes files owned by the installation. Modified files are kept, and ownership metadata is used to avoid removing unrelated user content.

</details>

---

## Contributing

Contributions, bug reports, and thoughtful criticism are welcome.

Before opening a pull request:

1. Explain the problem and the expected behavior.
2. Check whether the project already has a relevant implementation.
3. Include tests or reproducible verification steps for behavior changes.
4. Run the build and test suite.
5. Document limitations and any behavior that remains unverified.

<!-- Replace or add contribution links when the repository has CONTRIBUTING.md and issue templates. -->

- [Report a bug](https://github.com/itsramaa/verity-mind/issues)
- [Request an improvement](https://github.com/itsramaa/verity-mind/issues)
- [Browse the source](https://github.com/itsramaa/verity-mind)

## License

VERITY MIND is released under the [ISC License](./LICENSE).

---

<div align="center">

<!-- Replace with final logo artwork when available. -->
<img src="assets/images/verity-mind-logo.png" alt="" width="56" />

### Less guessing. More engineering.

**VERITY MIND — Think critically. Engineer deliberately. Prove everything.**

<sub>Built for developers who want more than code that merely looks finished.</sub>

</div>
