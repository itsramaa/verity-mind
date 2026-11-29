#!/usr/bin/env node
/**
 * git-safety-checker - before writing files, surface what the user has that we
 * must not clobber: staged changes, unstaged changes, and merge conflicts.
 *
 * Exits 0 with a clean report, or 1 when it finds something a write could
 * destroy (PRD extension SCR-08).
 */
import { execFileSync } from 'node:child_process';

function git(args) {
  try {
    return execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  } catch {
    return null;
  }
}

const status = git(['status', '--porcelain']);
if (status === null) {
  process.stdout.write(`${JSON.stringify({ script: 'git-safety-checker', ok: false, reason: 'not a git repository' })}\n`);
  process.exit(1);
}

const lines = status.trim().split('\n').filter((line) => line.length > 0);
const staged = lines.filter((line) => line.slice(0, 2) !== '??');
const conflicts = lines.filter((line) => line.slice(0, 2) === 'UU' || line.slice(0, 2) === 'AA' || line.slice(0, 2) === 'DD');
const stagedFiles = staged.map((line) => line.slice(3).trim());
const dirty = lines.length > 0;

const safe = conflicts.length === 0;
process.stdout.write(
  `${JSON.stringify(
    {
      script: 'git-safety-checker',
      ok: safe,
      dirty,
      stagedCount: staged.length,
      stagedFiles,
      untrackedCount: lines.filter((line) => line.slice(0, 2) === '??').length,
      conflicts,
      reason: safe ? 'no merge conflicts' : 'merge conflicts detected; resolve before writing',
    },
    null,
    2,
  )}\n`,
);
process.exit(safe ? 0 : 1);
