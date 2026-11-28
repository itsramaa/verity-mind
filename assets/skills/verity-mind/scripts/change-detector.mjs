#!/usr/bin/env node
/**
 * change-detector - what has changed since the last init/update, so an update
 * can be incremental rather than a full rebuild (PRD extension SCR-05).
 *
 * Uses git when available; otherwise reports that it cannot be incremental.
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
const changedLines = status === null ? null : status.trim().split('\n').filter((line) => line.length > 0);

const diffStat = git(['diff', '--stat']);

let ok = true;
let changed = 0;
let reason = 'clean working tree';

if (changedLines === null) {
  ok = false;
  reason = 'git not available; change detection is not incremental in this environment';
} else {
  changed = changedLines.length;
  reason = changed === 0 ? 'clean working tree' : `${changed} changed path(s) since HEAD`;
}

const result = {
  script: 'change-detector',
  gitAvailable: changedLines !== null,
  changed,
  detail: diffStat?.trim() || null,
  reason,
  ok,
};
process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
process.exit(ok ? 0 : 1);
