---
description: VERITY MIND verification discipline. Applies when work is being finished or reported as done.
globs:
  - "**/*"
alwaysApply: true
---

# VERITY MIND verification rule

No task is reported as complete without a verification status attached:
`VERIFIED`, `FAILED`, `BLOCKED`, `UNVERIFIED`, or `NOT_APPLICABLE`.

- `VERIFIED` requires that the relevant checks actually ran and passed, and that
  they prove the behavior the acceptance criteria describe - not just that they
  executed.
- A mocked test is not reported as a live test. If only mocks ran, the report
  states what was not exercised and the status is `UNVERIFIED` unless a live
  check also ran.
- Missing evidence is disclosed. A criterion with no evidence is not silently
  dropped; it is listed.
- Live functional testing is mandatory when a behavior has a callable interface
  and a safe environment. If the environment is unavailable, the status is
  `BLOCKED` and the blocker is named.
- Before claiming `COMPLETE`, run `knowledge-validator` + `stale-test-checker`
  as a final gate. A green test suite is necessary but not sufficient - the
  checks must actually exercise the behavior the acceptance criteria describe.
  A check you did not run means the task is not `COMPLETE`.
- The gate is enforced by `verity-mind doctor`; the CRUD contract for the
  `.verity-mind/` knowledge base is the `lifecycle.yml` policy shipped with the
  `/verity` skill.
