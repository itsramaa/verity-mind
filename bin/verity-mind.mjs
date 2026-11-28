#!/usr/bin/env node
/**
 * VERITY MIND CLI entry point.
 *
 * Kept as a small ESM shim so the `bin` field points at something with a
 * shebang, while the real logic (built from `src/`) lives in `dist/`. The path
 * is resolved from this file, not from `process.cwd()`, so the CLI works no
 * matter where the user runs it from.
 */

// node:sqlite is experimental on every Node that ships it; the runtime store
// relies on it, so silence just that one notice instead of hiding real
// problems. Other warnings still surface.
process.removeAllListeners('warning');
process.on('warning', (warning) => {
  if (warning.name === 'ExperimentalWarning') return;
  process.stderr.write(`${warning.name}: ${warning.message}\n`);
});

const entry = new URL('../dist/cli/index.js', import.meta.url).href;

try {
  const module = await import(entry);
  module.main();
} catch (error) {
  if (error instanceof Error && error.code === 'ERR_MODULE_NOT_FOUND') {
    process.stderr.write(
      'verity-mind: built output not found. Run `npm run build` before using the CLI from source.\n',
    );
  }
  process.stderr.write(`${error instanceof Error ? error.stack ?? error.message : String(error)}\n`);
  process.exitCode = 1;
}
