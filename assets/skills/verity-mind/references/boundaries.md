---
category: test
related: [test, critic, workflow]
capability: verification
---

# Boundary catalog

A boundary is the point where a domain's behavior changes - where one input is
the last that behaves like the others and the next one does not. Testing the
middle of a range proves almost nothing; the bugs live at the edges.

This is the catalog `references/test.md` tells you to take your cases from.
For every domain the change touches, take its points below and write one test
per point. Do **not** run the catalog end to end - that is how a 40-case
suite with no signal is born. A point you skip is an `UNVERIFIED` boundary;
report it, do not claim the domain is covered.

## Numbers and magnitude

- `0` - not just "empty"; it is the division-by-zero edge and the falsy collapse
- `1` - singular vs plural, and the small-end off-by-one
- `-1` / negatives - magnitudes the positive path never exercises
- the maximum the domain allows - and one past it (overflow)
- just under / just over every threshold
- `NaN`, and non-numeric input where a number is expected

## Money and precision

- `0` and the smallest unit - the "free" edge and one cent
- the largest realistic total - overflow and rounding
- the rounding direction - half-up, half-even, banker's; say which, then test it
- currency rules - no fractional unit where the currency forbids it
- negative balances, where the domain allows them

## Strings and text

- `""` empty - the falsy trap, distinct from `null` and `absent`
- one character - the minimum meaningful input
- the maximum the domain allows - and one past it
- whitespace-only (`" "`) - not empty, but often behaves like empty
- multi-byte: unicode, surrogate pairs, RTL, and the emoji case
- leading/trailing whitespace - trimmed or kept, by design

## Collections

- `[]` empty - the first "no items" case
- one element - singular vs plural, and the off-by-one
- `undefined` vs `null` vs `[]` - three different "no data"; test each
- the maximum allowed size - and one past it
- duplicates and nesting, where the domain permits them

## Dates and time

- the epoch boundary - `1970-01-01` and `0000`
- leap-year and end-of-month edges - Feb 29, Dec 31
- DST transition days - where a 24-hour day is 23 or 25
- time zones - `UTC` vs local, and the sign flip at the boundary
- `null` / `absent` / `0` - three different "no time"; each is distinct

## Enums and states

- every value in the set - one test each, not a representative
- a value *not* in the set - the reject path
- the empty state - the state before any value is set
- every transition the state machine allows - and one that it does not

## Input and I/O

- the happy path - present, well-formed, in range
- each required field missing, in turn
- out-of-range and malformed - per field, not a single "invalid input"
- both ends of the allowed range
- the retry / timeout edge - the last one that succeeds, and the one that does not

## How to use it

Pick the domains the change actually touches, take their points, and add the
boundary cases the current plan is missing. Each point you add is a concrete,
checkable case; a point you skip is an `UNVERIFIED` boundary - name it in the
test report instead of claiming the domain is covered.
