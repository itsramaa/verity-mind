---
category: test
related: [workflow, critic, hygiene]
capability: verification
---

# Test detail

Testing is where VERITY MIND is either earning trust or not. A plan comes
before execution; a report with actual evidence comes after.

## Test plan (write before running)

For each behavior, state:

1. Objective
2. Business scenario
3. Preconditions
4. Environment
5. Test data
6. Exact input and action sequence
7. Expected response
8. Expected state transitions
9. Database persistence
10. Negative cases
11. Boundary cases
12. Regression cases
13. Assertions
14. Cleanup

## Layers

| Layer | Proves | Example |
| --- | --- | --- |
| Unit | isolated logic | a token expires at the right time |
| Integration | components working together | service + database |
| Live functional | the running application | an HTTP request to the server |
| E2E | a user journey | login to logout |

## Live testing policy

Run a live test when the behavior has a callable interface and a safe
environment. If the environment is not available, the status is `BLOCKED` or
`UNVERIFIED` - never `VERIFIED`.

A mocked unit test must not be reported as a live test. If only mocks ran, the
report says so and lists what was not actually exercised.

## Test report (write after running)

- Status
- Environment and target
- The exact command actually run
- Output and exit code
- Actual request or action
- Expected vs actual
- Assertions that passed and failed
- Database before/after, when relevant
- Which dependencies were mocked
- Which scenarios were not tested
- Limitations
- Whether the business requirement is met, and why

## Tests that no longer match the code

A test can rot: the symbol it imported moved or the behavior it asserted is
gone. `stale-test-checker` lists these as candidates - do not delete a test
silently. See `hygiene.md` for how to decide between updating and removing.
