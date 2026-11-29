---
category: critic
related: [workflow, test, hygiene, think]
capability: critical-intelligence
---

# Critic detail

`/verity critic` evaluates a requirement, design, or piece of code across:
requirements, architecture, business logic, database, API contracts,
implementation, security, performance, reliability, consistency, completeness,
and test quality.

## Finding format

Every finding is a structured record, not a paragraph:

- **Claim** - what is wrong or risky.
- **Evidence** - the file, line, or run output that proves it. A finding
  without evidence is labelled `hypothesis`.
- **Severity** - `blocker` / `major` / `minor` / `nit`.
- **Impact** - what breaks or degrades if it is left.
- **Recommendation** - the concrete fix, and the alternative considered.

## Rules

- A passing test does not close a finding. Check that the test asserts the
  behavior that matters, not just that it runs.
- Do not raise stylistic points at L2 unless they mask a real defect.
- When a claim cannot be confirmed, say so and mark it `hypothesis` with the
  check that would confirm it.
- Completeness: list acceptance criteria that have no corresponding evidence.
- For unused code, duplication (DRY), or stale tests, run the hygiene scanners
  and follow `hygiene.md` - those are candidates to decide on, not deletions.

## Output

A short verdict first - what is sound, what is not - then the findings ordered
by severity. End with the smallest set of changes that removes the blockers.
