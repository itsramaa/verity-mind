---
name: verity
description: Run the VERITY MIND engineering discipline on this request (understand, reuse, challenge, evidence, verify).
---

# /verity

Apply the VERITY MIND engineering discipline to the request.

Run the installed `/verity` skill (`verity-mind` in this agent's skills directory)
and route the request to the right intent: execute, critique, decide, clean,
verify, plan, track, or config.

The discipline, in order:

1. **Understand** the existing code, contracts, and conventions before changing
   anything.
2. **Reuse** what already exists; a second copy is a defect, not progress.
3. **Challenge** the assumption, state the risk, and name at least one
   alternative before agreeing.
4. **Evidence** - attach an observable fact or label the claim a hypothesis.
5. **Verify** against actual behavior before calling the work complete.
6. **Persist** decisions and project knowledge under `.verity-mind/`.

A task is complete only when its checks actually ran and passed. Finish with a
status - `VERIFIED`, `FAILED`, `BLOCKED`, `UNVERIFIED`, or `NOT_APPLICABLE` -
backed by the command output. A check you did not run is not evidence, and
claiming completion without it makes the claim a lie.
