#!/usr/bin/env node
/**
 * `npm install verity-mind` puts the CLI on PATH, then immediately runs the
 * interactive setup so the user is not left having to run two commands.
 *
 * - On an interactive terminal (a real TTY, not CI) it launches
 *   `verity-mind install` with inherited stdio, so the scope/agent/component
 *   prompts run right there.
 * - In CI or a non-interactive shell it prints the hint instead, because it
 *   has no terminal to prompt on.
 *
 * The hook NEVER fails the install: any error (no agent detected, user cancel,
 * already installed) is swallowed so `npm install` stays green.
 */
import { spawnSync } from 'node:child_process';
import process from 'node:process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const interactive = Boolean(process.stdout.isTTY) && process.env.CI === undefined;

try {
  if (interactive) {
    const cli = path.join(path.dirname(fileURLToPath(import.meta.url)), 'verity-mind.mjs');
    spawnSync(process.execPath, [cli, 'install'], { stdio: 'inherit' });
  } else {
    process.stdout.write(
      [
        '',
        '\u2713 verity-mind installed.',
        '  Run `verity-mind install` for the interactive setup (scope, agents, components).',
        '  Or script it:  npx verity-mind install --project --yes',
        '',
      ].join('\n'),
    );
  }
} catch {
  // A postinstall must not break `npm install`.
}
