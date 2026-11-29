#!/usr/bin/env node
/**
 * `npm install verity-mind` only puts the `verity-mind` CLI on PATH. This
 * postinstall hook does not run the setup (it has no TTY and must not write
 * files silently); it just points at the explicit, interactive step.
 *
 * It is intentionally never-failing: any error is swallowed so a broken hook
 * cannot block `npm install`.
 */
try {
  const out = [
    '',
    '\u2713 verity-mind installed.',
    '  Next: run `verity-mind install` for the interactive setup (scope, agents, components).',
    '  Or script it:  npx verity-mind install --project --yes',
    '',
  ].join('\n');
  process.stdout.write(out);
} catch {
  // Never fail the install because of a hint.
}
