import { pathToFileURL } from 'node:url';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { SCANNER_DEFAULTS as TS_DEFAULTS } from '../../src/core/scanner-defaults.js';

const MJS_PATH = path.join(
  process.cwd(),
  'assets',
  'skills',
  'verity-mind',
  'scripts',
  'lib',
  'scanner-defaults.mjs',
);

describe('scanner defaults', () => {
  it('the standalone .mjs defaults match the TypeScript defaults', async () => {
    const mjs = await import(pathToFileURL(MJS_PATH).href);
    expect(mjs.SCANNER_DEFAULTS).toEqual(TS_DEFAULTS);
  });

  it('every scanner that reads config has a defaults entry', () => {
    for (const name of ['dead-code-scanner', 'duplication-scanner', 'stale-test-checker', 'project-scanner', 'change-detector']) {
      expect(TS_DEFAULTS[name], `missing defaults for ${name}`).toBeDefined();
    }
  });
});
