#!/usr/bin/env node
/**
 * state-assert - deterministic verification of a post-condition read back from
 * a system after a mutation.
 *
 * Usage: node state-assert.mjs <spec.json>
 *
 * Reads a spec with the expected concrete state value and the actual value read
 * back from the system. Emits VERIFIED if the read-back matches; FAILED
 * otherwise. Deep-compares objects/arrays by canonicalized JSON, and keeps the
 * four falsy states (`absent`, `null`, `0`, `""`) distinct - a match requires
 * the same JSON type, not just a truthy/falsy coincidence.
 *
 * This enforces the "mutations are read back" and "post-conditions, not side
 * effects" rules from references/test.md: the check is on the state the world
 * is in after the operation, not on whether the call returned without error.
 */
import { readFileSync } from 'node:fs';

const specPath = process.argv[2];
if (specPath === undefined || specPath.trim() === '') {
  process.stdout.write(`${JSON.stringify({ script: 'state-assert', ok: false, status: 'BLOCKED', reason: 'no spec file supplied' })}\n`);
  process.exit(1);
}

let spec;
try {
  const text = readFileSync(specPath, 'utf8');
  spec = JSON.parse(text);
} catch (error) {
  process.stdout.write(`${JSON.stringify({ script: 'state-assert', ok: false, status: 'BLOCKED', reason: `could not read ${specPath}`, detail: error.message })}\n`);
  process.exit(1);
}

if (spec.kind !== 'state') {
  process.stdout.write(`${JSON.stringify({ script: 'state-assert', ok: false, status: 'BLOCKED', reason: 'spec.kind must be "state"' })}\n`);
  process.exit(1);
}

const { name, expected, note } = spec;
const actual = 'actual' in spec ? spec.actual : undefined;
const actualAbsent = 'actual' in spec === false;

// The "absent" state is its own distinct expectation: the field must be missing.
if (spec.expectAbsent) {
  const verified = actualAbsent;
  process.stdout.write(
    `${JSON.stringify({ script: 'state-assert', ok: verified, status: verified ? 'VERIFIED' : 'FAILED', name, expected: '<absent>', actual: actualAbsent ? '<absent>' : actual, expectAbsent: true, note: note ?? null }, null, 2)}\n`,
  );
  process.exit(verified ? 0 : 1);
}

if (!('expected' in spec) || actualAbsent) {
  process.stdout.write(`${JSON.stringify({ script: 'state-assert', ok: false, status: 'BLOCKED', name, reason: actualAbsent ? 'spec did not supply actual' : 'spec did not supply expected' })}\n`);
  process.exit(1);
}

// Canonical deep compare: same shape and values. Keeps the four falsy states
// distinct because they serialize to different JSON tokens ("" , 0, null, and
// a missing key).
const canonical = (value) =>
  value === undefined ? undefined : JSON.stringify(
    (sortKeys(value)),
  );

function sortKeys(value) {
  if (Array.isArray(value)) return value.map(sortKeys);
  if (value !== null && typeof value === 'object') {
    const out = {};
    for (const key of Object.keys(value).sort()) out[key] = sortKeys(value[key]);
    return out;
  }
  return value;
}

const verified = canonical(expected) === canonical(actual);
process.stdout.write(
  `${JSON.stringify({ script: 'state-assert', ok: verified, status: verified ? 'VERIFIED' : 'FAILED', name, expected, actual, note: note ?? null }, null, 2)}\n`,
);
process.exit(verified ? 0 : 1);