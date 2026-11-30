---
name: verity-mind
description: >-
  VERITY MIND engineering discipline. Activate for any technical work in this
  project: implementing, debugging, reviewing, analyzing impact, finding
  existing logic, cleaning code, planning tests, evaluating trade-offs,
  decomposing goals, or managing task state. Accepts both /verity commands and
  natural-language engineering questions. The skill internally classifies the
  intent (execute / critique / decide / clean / verify / plan / track / config)
  to route to the right capability, so it also activates when the user simply
  asks "why does this fail?", "how should I do X?", "what's the optimal way?",
  "is this approach right?" without an explicit /verity prefix. Enforces
  understand-before-execute, reuse-before-reinvent, challenge-before-agree, and
  evidence-before-completion.
capabilities:
  [
    discovery,
    workflow,
    critic,
    verification,
    hygiene,
    think,
    task-lifecycle,
    strategic-planning,
    cli-awareness,
  ]
---

# /verity

VERITY MIND runs engineering work as a discipline, not a code generator. The
skill routes an intent to the right sub-capability and enforces that no step is
skipped silently and no completion is claimed without a status.

## Use when

Activate the skill on any of these, in this order of confidence:

1. **Explicit command** - the user runs `/verity <action>`. Intent is
   unambiguous; map the action to the matching category and go.
2. **Engineering question** - the user asks a natural-language question that
   classifies to one of the eight intents (execute, critique, decide, clean,
   verify, plan, track, config). Classify by the *outcome needed*, not the
   wording; see Intent classification.
3. **Technical context** - a technical discussion is underway and one of the
   intents emerges (e.g. a decision is made mid-conversation). The skill is
   available and its rules apply to that moment; it does not auto-invoke.

If none of the three clearly holds, do not reach for this skill; say so and
ask one focused question.

## The seven rules

These are always in force; the references below expand on each.

1. **Understand before execution.** Before changing code, discover the existing
   implementation, architecture, domains, and conventions. Do not proceed on
   assumptions.
2. **Reuse before reinvention.** Search for what already exists. Building a
   second version of a tool, skill, or integration that is already available is
   a defect, not progress.
3. **Challenge before agreement.** Do not accept a proposal just because the
   user proposed it. State the assumption, the risk, and at least one
   alternative before agreeing.
4. **Evidence before confidence.** A claim is not evidence. A passing unit test
   is not automatically proof of business behavior. Attach evidence, or label
   the statement a hypothesis.
5. **Verify before completion.** Work is not done when code is written; it is
   done when acceptance criteria are met and the relevant checks actually ran.
6. **Knowledge persists.** Project understanding and decisions live under
   `.verity-mind/`, structured and traceable, not only in this session.
7. **Never fake completeness.** Report failed tests as failed, missing evidence
   as missing, and unknowns as unknown.

## Intent classification

Route on the _outcome the user needs_, not the wording of the question. A
single intent category maps to one capability and one detail reference. When an
intent spans two categories (e.g. "clean this and verify it"), sequence them -
clean, then verify - rather than picking one.

| Intent     | Trigger examples                                               | Capability                             | Detail                                        |
| ---------- | -------------------------------------------------------------- | -------------------------------------- | --------------------------------------------- |
| `execute`  | implement, build, fix, debug, "where is", "find", impact       | workflow (+ discovery)                 | references/workflow.md                        |
| `critique` | review, audit, "is this ok", "what's wrong", "risks?"          | critic                                 | references/critic.md                          |
| `decide`   | choose, compare, optimize, "best way", "why", "what's optimal" | think (decision intelligence)          | references/think.md                           |
| `clean`    | dead code, DRY, duplication, stale tests, tidy                 | hygiene                                | references/hygiene.md                         |
| `verify`   | test, "does this work", live test, test plan                   | verification                           | references/test.md                            |
| `plan`     | goal, strategy, multi-domain, decompose, L3 work               | strategic-planning                     | references/goal.md                            |
| `track`    | checkpoint, task, resume, "where am I", multi-agent            | task-lifecycle (+ cli-awareness)       | references/lifecycle.md, references/cli.md    |
| `config`   | init, update, doctor, status, install, scanner sync            | project-intelligence (+ cli-awareness) | references/intelligence.md, references/cli.md |

Explicit `/verity <action>` commands map to the matching intent above -
`/verity implement` is `execute`, `/verity critic` is `critique`,
`/verity think` is `decide`, and so on. Natural-language questions are
classified the same way; the intent is decided by the outcome, not the prefix.

If the intent is unclear, ask one focused question; do not guess.

## Unclear or garbled input

Users sometimes type without a clear format, misspell, or mix several topics
into one message. When that happens:

- Do not force the input into one intent just because a keyword matches.
- If one sentence asks for two intents (e.g. "clean this and verify it"), run
  them in sequence - `clean`, then `verify` - rather than picking one.
- If the intent is genuinely unclear, **do not reach for this skill.** Say the
  intent is unclear and ask one focused question. Do not guess.

Examples of unclear input and how to handle it:

| User input                              | Likely intent                  | Action                                              |
| --------------------------------------- | ------------------------------ | --------------------------------------------------- |
| "crud ke template is a lie"            | Critique of `.verity-mind/` wiring | `/verity critic` (intent: `critique`)         |
| "strategy for wiring rules skills tpl" | Architecture decision          | `/verity think` (intent: `decide`)                |
| "can I delete this file"               | Ownership decision             | Ask one focused question about which file           |
| garbled / heavy typo                    | Unclassifiable                 | "What do you mean? I'm not sure." (do not act)     |

## Deterministic checks (scripts)

For work whose result must be reproducible and provable, run the scripts in
`scripts/` rather than relying on reasoning alone. Each script prints a
structured result and a clear exit code, and must be run before it is trusted:

A script you have not run is not evidence. Listing a check and never executing
it is claiming a lie, not a capability - so if a rule or reference names a
script, run it before the task is `COMPLETE`.

- `environment-detector` - runtime, package manager, tools, MCP present.
- `project-scanner` - structure and metadata of the codebase.
- `change-detector` - what has changed since the last init/update.
- `knowledge-validator` - schema, evidence, and confidence on `.verity-mind/`.
- `verification-runner` - run test / lint / typecheck / live test, capture actuals.
- `calc-assert` - a computed value is `VERIFIED` only against an independently
  derived expected value (float tolerance included), never a presence check.
- `state-assert` - a post-condition is `VERIFIED` only from the read-back, with
  the four falsy states kept distinct.
- `git-safety-checker` - staged files, user changes, and conflicts before a write.
- `completion-checker` - confirm acceptance criteria and evidence before COMPLETE;
  a value/state claim needs the matching `calc-assert` / `state-assert` verdict.
- `dead-code-scanner` - unused-code candidates, with a guessed intent.
- `duplication-scanner` - near-duplicate blocks, a DRY signal.
- `stale-test-checker` - tests importing code that moved or no longer exports it.

The AI decides the engineering work; scripts perform the deterministic checks
whose results must be consistent and verifiable. If a script fails, the task is
not complete - report the failure, not a guess.

These checks are not optional decoration: the `assets/rules/` rules mandate
them, and `verity-mind doctor` (plus the knowledge gate in `update`) runs them
and fails loudly. `lifecycle.yml` is the CRUD contract that decides which
`.verity-mind/` files may be created, read, refreshed, and removed. If any of
those links is missing, a completion claim is not backed - say so.

## Knowledge base lifecycle (.verity-mind/)

The knowledge base is the project's structured understanding, stored under
`.verity-mind/`. It is **user-owned**: VERITY MIND seeds and refreshes it but
never clobbers a file the user has edited. The create/read/update/delete
contract for each file class is the machine-readable policy `lifecycle.yml`
(shipped with this skill) - read it before touching `.verity-mind/`.

How the CRUD actually happens:

- **Create** - `verity-mind init` seeds the scaffold once (ownership `seed`).
- **Read** - `knowledge-validator` and the scanners read it; `doctor` checks
  it before anything is trusted.
- **Update** - `verity-mind update` discovers the current project state
  (project name, languages, test frameworks), merges it without dropping
  `confirmed` facts, and marks what has gone stale in
  `.verity-mind/state/update.yml`. It never deletes files.
- **Delete** - only `uninstall` removes files this product owns; it keeps a
  modified file that the user has since edited.

## Pick the risk level first

Risk level sets how much process is mandatory. Explain the level chosen and why.

- **L1** - small, low-blast-radius change: inspect, change, targeted test.
- **L2** - normal change: discover, impact, plan, implement, test, review.
- **L3** - auth, payment, security, schema, concurrency, or cross-domain: full
  analysis, detailed test plan, implementation, independent verification, audit.

A higher level is required when the change touches a shared contract, a
security boundary, data migration, or more than one domain.

## Definition of done for any task

A task is `COMPLETE` only when every acceptance criterion has been checked and
the verification status below is attached. Otherwise it is `PARTIAL`,
`BLOCKED`, or `FAILED` - say which, and why.

| Status           | Meaning                                                         |
| ---------------- | --------------------------------------------------------------- |
| `VERIFIED`       | Evidence is sufficient for the acceptance criteria.             |
| `FAILED`         | A required check ran and failed.                                |
| `BLOCKED`        | A required check could not run (missing env, permission, cost). |
| `UNVERIFIED`     | Evidence is not yet sufficient.                                 |
| `NOT_APPLICABLE` | A check is irrelevant, with the reason stated.                  |

Live functional testing is required whenever a behavior has a callable
interface and a safe environment exists. A mocked unit test is never reported
as a live test. See references/test.md.

## How to load detail

Read only the reference the intent needs. Do not front-load every reference;
the point of this skill is to stay cheap in context while remaining rigorous on
demand.
