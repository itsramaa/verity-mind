#!/usr/bin/env node
/**
 * verification-runner - execute a check and capture the *actual* result.
 *
 * Usage: node verification-runner.mjs "<command>"
 *
 * Runs the given command in a shell and reports its real exit code and output
 * (PRD extension SCR-06). A check is never reported as passed on the strength
 * of what it would have done - only on what it actually did. If the command
 * cannot run, the status is BLOCKED, not VERIFIED.
 */
import { spawnSync } from 'node:child_process';

const command = process.argv[2];
if (command === undefined || command.trim() === '') {
  process.stdout.write(`${JSON.stringify({ script: 'verification-runner', ok: false, status: 'BLOCKED', reason: 'no command supplied' })}\n`);
  process.exit(1);
}

const result = spawnSync(command, { shell: true, encoding: 'utf8', timeout: 120_000, stdio: ['ignore', 'pipe', 'pipe'] });

if (result.error) {
  process.stdout.write(
    `${JSON.stringify({ script: 'verification-runner', ok: false, status: 'BLOCKED', command, reason: result.error.message })}\n`,
  );
  process.exit(1);
}

const exitCode = result.status ?? -1;
const ok = exitCode === 0;
process.stdout.write(
  `${JSON.stringify(
    {
      script: 'verification-runner',
      ok,
      status: ok ? 'VERIFIED' : 'FAILED',
      command,
      exitCode,
      stdout: (result.stdout ?? '').slice(-4000),
      stderr: (result.stderr ?? '').slice(-4000),
    },
    null,
    2,
  )}\n`,
);
process.exit(ok ? 0 : 1);
