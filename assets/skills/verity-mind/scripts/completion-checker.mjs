#!/usr/bin/env node
/**
 * completion-checker - the gate that keeps a task from being marked COMPLETE
 * without evidence (PRD extension SCR-07).
 *
 * Reads a JSON document describing a task and its evidence and refuses to
 * endorse completion unless every acceptance criterion is covered by a
 * passing piece of evidence.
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

const criteria = Array.isArray(doc.acceptanceCriteria) ? doc.acceptanceCriteria : [];
const evidence = Array.isArray(doc.evidence) ? doc.evidence : [];

const covered = new Set(
  evidence.filter((item) => item && item.status === 'VERIFIED' && item.criterion).map((item) => item.criterion),
);
const unmet = criteria.filter((criterion) => !covered.has(criterion));
const failedEvidence = evidence.filter((item) => item && item.status === 'FAILED');

const complete = criteria.length > 0 && unmet.length === 0 && failedEvidence.length === 0;
const status = complete ? 'COMPLETE' : failedEvidence.length > 0 ? 'FAILED' : unmet.length > 0 ? 'PARTIAL' : 'UNVERIFIED';

process.stdout.write(
  `${JSON.stringify(
    {
      script: 'completion-checker',
      ok: complete,
      status,
      criteria: criteria.length,
      verified: [...covered].filter((criterion) => criteria.includes(criterion)),
      unmet,
      failedEvidence: failedEvidence.map((item) => item.criterion),
    },
    null,
    2,
  )}\n`,
);
process.exit(complete ? 0 : 1);
