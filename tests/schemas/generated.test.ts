import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { repoRoot } from '../helpers.js';

/**
 * The committed JSON Schemas must stay in sync with the Zod source. This runs
 * the generator in check-only mode and fails if they have drifted.
 */
describe('generated schemas', () => {
  it('match the current Zod source', () => {
    const result = spawnSync('npx', ['tsx', path.join('scripts', 'gen-schemas.ts'), '--check'], {
      cwd: repoRoot(),
      encoding: 'utf8',
      stdio: 'ignore',
      shell: process.platform === 'win32',
    });
    expect(result.error, result.error?.message).toBeUndefined();
    expect(result.status, 'schema files drifted from the Zod source').toBe(0);
  }, 60_000);
});
