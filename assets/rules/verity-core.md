---
description: VERITY MIND core discipline. Applies to all engineering work in this project.
globs:
  - "**/*"
alwaysApply: true
---

# VERITY MIND core rules

These constraints are always on. They are short on purpose; the /verity skill
carries the detail.

- Understand the existing code and its contracts before changing it.
- Search for an existing tool, skill, integration, or implementation before
  proposing to build a new one.
- Consolidate duplicated logic rather than adding another copy; one path is
  easier to keep correct than two.
- Do not agree with a proposal by default. State the assumption, a risk, and at
  least one alternative before agreeing.
- Attach evidence to important claims, or label the claim a hypothesis.
- Do not mark work complete when an acceptance criterion is unmet or a required
  check did not run.
- Keep the `.verity-mind/` knowledge base current; it is user-owned, so refresh
  it without clobbering the user's edits.
- A rule, script, or lifecycle contract the agent is not told to run is not a
  capability - it is a lie. Keep the mandate, the scripts, and the enforcement
  wired together end to end.
- Use `// TODO` for deferred work, `// FIXME` for known bugs.
- Do not write `// DONE` or `// COMPLETE` in code — use commit messages and verification status instead.
- `// PARTIAL` is ambiguous; prefer `// TODO: partial <what>`.
