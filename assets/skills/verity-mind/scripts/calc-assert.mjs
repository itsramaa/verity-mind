#!/usr/bin/env node
/**
 * calc-assert - deterministic verification of a computed/derived value.
 *
 * Usage: node calc-assert.mjs <spec.json>
 *
 * Reads a spec with an independently derived expected value and an actual
 * value captured from the system. Emits VERIFIED if the actual matches the
 * expected within the given tolerance (for floats); FAILED otherwise.
 *
 * This enforces the "assert the value, not the presence" rule from
 * references/test.md: presence checks (toBeDefined, toBeTruthy, notNull,
 * toBeInstanceOf) are rejected by requiring an explicit expected value.
 */
import { readFileSync } from 'node:fs';

const specPath = process.argv[2];
if (specPath === undefined || specPath.trim() === '') {
  process.stdout.write(`${JSON.stringify({ script: 'calc-assert', ok: false, status: 'BLOCKED', reason: 'no spec file supplied' })}\n`);
  process.exit(1);
}

let spec;
try {
  const text = readFileSync(specPath, 'utf8');
  spec = JSON.parse(text);
} catch (error) {
  process.stdout.write(`${JSON.stringify({ script: 'calc-assert', ok: false, status: 'BLOCKED', reason: `could not read ${specPath}`, detail: error.message })}\n`);
  process.exit(1);
}

if (spec.kind !== 'calculation') {
  process.stdout.write(`${JSON.stringify({ script: 'calc-assert', ok: false, status: 'BLOCKED', reason: 'spec.kind must be "calculation"' })}\n`);
  process.exit(1);
}

const { name, expected, actual, tolerance, note } = spec;
if (expected === undefined || actual === undefined) {
  process.stdout.write(`${JSON.stringify({ script: 'calc-assert', ok: false, status: 'BLOCKED', reason: 'spec must include both expected and actual' })}\n`);
  process.exit(1);
}

const isNumber = (v) => typeof v === 'number' && Number.isFinite(v);
const isFloatComparison = isNumber(expected) && isNumber(actual) && tolerance !== undefined && typeof tolerance === 'number' && tolerance > 0;

let verified = false;
let diff = null;

if (isFloatComparison) {
  const delta = Math.abs(expected - actual);
  verified = delta <= tolerance;
  diff = delta;
} else {
  verified = expected === actual;
  diff = expected === actual ? 0 : 'not equal';
}

const result = {
  script: 'calc-assert',
  ok: verified,
  status: verified ? 'VERIFIED' : 'FAILED',
  name,
  expected,
  actual,
  ...(isFloatComparison ? { tolerance, diff } : { diff }),
  note: note ?? null,
};

process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
process.exit(verified ? 0 : 1);