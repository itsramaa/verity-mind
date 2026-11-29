#!/usr/bin/env node
/**
 * completion-checker - the gate that keeps a task from being marked COMPLETE
 * without evidence (PRD extension SCR-07).
 *
 * Reads a JSON document describing a task and its evidence and refuses to
 * endorse completion unless every acceptance criterion is covered by a
 * passing piece of evidence - and, for value and state claims, by the right
 * kind of verdict. A calculation claim needs a `calc-assert` verdict, not a
 * "the test ran" proof; a state claim needs a `state-assert` verdict on the
 * read-back. This is the enforcement half of the "assert the value, not the
 * presence" rule in references/test.md.
 *
 * Usage: node completion-checker.mjs "<path-to-json>"
 */
import { readFileSync } from 'node:fs';

const inputPath = process.argv[2];
if (inputPath === undefined) {
  process.stdout.write(`${JSON.stringify({ script: 'completion-checker', ok: false, reason: 'no input path' })}\n`);
  process.exit(1);
}

let doc;
try {
  doc = JSON.parse(readFileSync(inputPath, 'utf8'));
} catch (error) {
  process.stdout.write(
    `${JSON.stringify({ script: 'completion-checker', ok: false, reason: `could not read ${inputPath}`, detail: error.message })}\n`,
  );
  process.exit(1);
}

// A criterion is either a plain string (a behavioral claim, covered by any
// VERIFIED evidence) or an object that names a value/state claim:
//   "total discount is 42"            -> "total discount is 42"
//   { "id": "discount.total", "claim": "calculation" }
//   { "id": "user.status", "claim": "state" }
const rawCriteria = Array.isArray(doc.acceptanceCriteria) ? doc.acceptanceCriteria : [];
const criteria = rawCriteria.map((criterion) => {
  if (typeof criterion === 'string') return { id: criterion, claim: 'behavior' };
  const id = criterion && (criterion.id ?? criterion.text ?? criterion.name);
  return { id, claim: criterion && (criterion.claim ?? 'behavior') };
});

// The verdict that a value/state claim must carry. A behavioral claim accepts
// any VERIFIED evidence - this is the backward-compatible default.
const REQUIRED_CHECKER = { calculation: 'calc-assert', state: 'state-assert' };

const evidence = Array.isArray(doc.evidence) ? doc.evidence : [];

// Group evidence by the criterion it covers.
const byCriterion = new Map();
for (const item of evidence) {
  if (!item || item.criterion === undefined) continue;
  if (!byCriterion.has(item.criterion)) byCriterion.set(item.criterion, []);
  byCriterion.get(item.criterion).push(item);
}

const verified = [];
const unmet = [];
const gaps = [];

for (const { id, claim } of criteria) {
  const covering = (byCriterion.get(id) ?? []).filter((item) => item.status === 'VERIFIED');

  if (covering.length === 0) {
    unmet.push(id);
    continue;
  }

  const required = REQUIRED_CHECKER[claim];
  if (required === undefined) {
    verified.push(id); // behavioral claim: any VERIFIED evidence suffices
  } else {
    // A value/state claim is met only when a VERIFIED verdict from the right
    // checker is among the covering evidence.
    const hasVerdict = covering.some((item) => item.checker === required);
    if (hasVerdict) {
      verified.push(id);
    } else {
      unmet.push(id);
      gaps.push({ id, claim, reason: `a ${claim} claim needs a VERIFIED ${required} verdict; the covering evidence has no such verdict` });
    }
  }
}

const failedEvidence = evidence.filter((item) => item && item.status === 'FAILED').map((item) => item.criterion);

const complete = criteria.length > 0 && unmet.length === 0 && failedEvidence.length === 0;
const status = complete ? 'COMPLETE' : failedEvidence.length > 0 ? 'FAILED' : unmet.length > 0 ? 'PARTIAL' : 'UNVERIFIED';

process.stdout.write(
  `${JSON.stringify(
    {
      script: 'completion-checker',
      ok: complete,
      status,
      criteria: criteria.length,
      verified,
      unmet,
      gaps,
      failedEvidence,
    },
    null,
    2,
  )}\n`,
);
process.exit(complete ? 0 : 1);