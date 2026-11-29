---
category: test
related: [workflow, critic, hygiene, boundaries]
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

## Assert the value, not the presence

This is the failure the whole skill exists to prevent: a test that confirms a
result *exists* and calls it passed while the value is wrong. Three rules.

**Computed results check the number, not the field.** A calculation, formula,
or derived value is asserted against a value you derive *independently* - by
hand or a second path - not by copying the formula under test. `toBeDefined`,
`toBeTruthy`, `notNull`, `toBeInstanceOf(Number)` are all presence checks;
none of them proves the value is right. Assert `expect(total).toBe(42)`, not
`expect(total).toBeDefined()`.

Floating point is where "the exact value" is itself the trap. Do not
`toBe` a computed float; assert with a tolerance that fits the domain - an
epsilon, or a fixed number of significant digits - and name that tolerance in
the test so the next reader knows what precision you actually require.

**Mutations are read back.** An action that changes state (write a row, set a
flag, push to a queue, bump a counter) is verified by reading the state after
and asserting the concrete value - not by asserting the call ran or that it
returned without error. `expect(result).toBe(true)` says nothing about the
state; read the state.

**Post-conditions, not side effects.** The acceptance criterion is the state
the world is in after the operation. Name that state and assert it. A test
that only confirms the call happened is a presence check wearing an assertion.

## The four falsy states

In JS/TS these are distinct, and `if (!x)` treats all four the same. Where the
domain distinguishes them, test each one explicitly:

| State        | Meaning                        | Typical trap                                   |
| ------------ | ------------------------------ | -------------------------------------------- |
| `absent`     | key not present / not returned | `obj.field` is `undefined`; `.trim()` crashes|
| `null`       | explicitly "no value"          | only a round-trip knows it is `null`, not missing |
| `0`          | a real value                   | falsy, so a bare `||` drops it                |
| `""`         | a real value                   | falsy, so a bare `||` swaps it for the fallback |

Pick one and say which semantics you intend. A `?? null` where you meant
"keep the empty string", or a `|| 0` that silently turns `""` into `0`, is a
bug the falsy check hides. An invariant that holds for `0` but not for `""`
(or vice versa) is a real, testable difference - test both.

## Shared concepts and impact mapping

When one concept - a field, an enum, a status, a formula - is consumed by more
than one place, its invariant must hold at *every* consumer. A change that
updates one consumer and misses the rest is drift, and no single test catches
it, because each consumer's test still passes on its own. This is the "a
change broke consistency elsewhere, and no one noticed" failure.

Before changing a shared concept:

1. List every place the concept is read or written - the impact map.
2. State the invariant that must hold across all of them.
3. After the change, add or update an assertion at each consumer, not just the
   one you touched.

An unmapped consumer is an `UNVERIFIED` criterion, not a green build. The
build is green until the invariant is asserted at every consumer - report it
that way.

## Boundary cases come from a catalog, not from memory

Do not hand-wave "add edge cases". `references/boundaries.md` is the
per-domain catalog of boundary points (numbers, money, dates, strings,
collections, enums, state machines, I/O). For each domain the change actually
touches, take its points from the catalog and write one test per point. A
boundary you did not take from the catalog is a `hypothesis`, not a case - say
so in the test report.

## Deterministic value checks

A value claim is closed by a script verdict, not by reasoning that the value
is "plausibly right". Pick the checker for the kind of claim:

- A calculation, formula, or derived number → `calc-assert`. Supply the
  expected value you derived independently and the actual; it returns
  `VERIFIED` only within the stated float tolerance. A presence check
  (`toBeDefined`, `toBeTruthy`, `notNull`) is not a value - do not pass it here.
- A post-condition - a mutation, a state transition → `state-assert`. Read the
  state back and supply expected vs actual; it keeps `absent`, `null`, `0`, and
  `""` distinct, so a match requires the same JSON type, not a truthy/falsy
  coincidence.

Both take a JSON spec file and exit `0` only on `VERIFIED`. A `FAILED` or
`BLOCKED` verdict is reported as such; it is the evidence the completion gate
checks. See `scripts/README.md` for the spec shape.

## Mutation tests: POST / PATCH / DELETE

This is where the false positive lives: the test asserts the *response shape*
(a `201`, a body that "looks right") and calls it passed, while the value that
actually persisted - or was computed - is wrong. A mutation test therefore
proves three different things, and each maps to a claim type:

| What to prove                     | Claim type        | Evidence source          |
| --------------------------------- | ----------------- | ------------------------ |
| The request was accepted (status, shape) | `behavior`    | the response itself      |
| A derived number is right (total, tax, price) | `calculation` | independently derived value |
| The state the world is in afterward (row, flag, queue) | `state` | the **store**, not the response |

The last row is the one that fails. For a `state` claim, the `actual` in your
`state-assert` spec must come from reading the authoritative store *after* the
mutation - not from the request's response body. A response that says
`id: "123"` is a promise; the DB row is the proof.

**Where `actual` comes from sets the status, and you report it honestly:**

- **Live functional test** - real server, real (or test) database you can
  query. Read the row back. This is the only case a `state` claim can be
  `VERIFIED`.
- **Integration test** - service + test database, no HTTP. Same read-back.
- **Unit test with mocks** - the store is fake. You cannot read back real
  state, so the `state` claim is `UNVERIFIED` (you only proved the mock got the
  call, not that anything persisted). Say so. Do not report it as passed.
- **No reachable database in the environment** - the `state` claim is
  `BLOCKED`. Not `VERIFIED`, not `UNVERIFIED`-and-silently-skipped - `BLOCKED`,
  with the reason.

**Fuzzy / partial matching stays behavioral.** "The response contains `name`"
or "the list is non-empty" is a `behavior` claim - one plain-string criterion,
covered by an ordinary assertion. Only *derived numbers* (`calculation`) and
*post-mutation persisted state* (`state`) get the stricter verdict. Do not
over-apply the value gate to a shape check.

**Falsy fields in the payload.** For every field the mutation writes, declare
its falsy semantics up front (from `boundaries.md`): is `0` a real value or
"unset"? Is `""` different from `null`? Is a missing key different from
`null`? Write one test per distinct state the domain actually distinguishes.
`state-assert` will keep them distinct for you - it only passes when the
expected and read-back tokens are the same type, not just the same truthiness.

### Worked example: `POST /orders`

The business rule: `total = subtotal * (1 + taxRate)`, and the order row is
persisted. Three criteria:

```json
{
  "acceptanceCriteria": [
    "POST /orders returns 201 and echoes the order id",
    { "id": "order.total", "claim": "calculation" },
    { "id": "order.persisted", "claim": "state" }
  ],
  "evidence": [
    { "criterion": "POST /orders returns 201 and echoes the order id", "status": "VERIFIED" },
    { "criterion": "order.total", "status": "VERIFIED", "checker": "calc-assert",
      "spec": { "kind": "calculation", "name": "order total",
                 "expected": 110.00, "actual": 110.0, "tolerance": 0.01,
                 "note": "independent: 100.00 subtotal x 1.10 tax" } },
    { "criterion": "order.persisted", "status": "VERIFIED", "checker": "state-assert",
      "spec": { "kind": "state", "name": "order row after POST",
                 "expected": { "id": "o_1", "subtotal": 100.0, "total": 110.0, "status": "pending" },
                 "actual":  "read from db.orders after the request" } }
  ]
}
```

- `expected` for the calculation is **derived by hand** (`100 x 1.10`), not
  copied from the code under test.
- `actual` for the state is a **DB read-back**, not the `201` body.
- If the environment has no reachable DB, drop the `order.persisted` evidence
  and mark that criterion `BLOCKED` in the report; `completion-checker` will
  refuse `COMPLETE` until it is resolved. It will *also* refuse `COMPLETE`
  here if you omit the `checker` fields - a `calculation` / `state` claim with
  no matching verdict is a `PARTIAL`, by design.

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
