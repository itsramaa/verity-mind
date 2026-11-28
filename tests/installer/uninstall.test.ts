import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { installCommand } from '../../src/cli/commands/install.js';
import { uninstallCommand } from '../../src/cli/commands/uninstall.js';
import { manifestFile } from '../../src/core/manifest.js';
import { makeEnv, makeContext, type TempEnv } from '../helpers.js';

let env: TempEnv;
beforeAll(async () => {
  env = await makeEnv();
});
afterAll(async () => {
  await env.cleanup();
});

describe('uninstall', () => {
  it('removes unmodified files, keeps modified ones, and drops the manifest', async () => {
    const ctx = makeContext(env);
    await installCommand(ctx);

    const skill = path.join(env.home, '.cursor', 'skills', 'verity-mind', 'SKILL.md');
    const rule = path.join(env.home, '.cursor', 'rules', 'verity-core.mdc');
    const originalRule = readFileSync(rule, 'utf8');

    // Simulate the user having edited a managed file.
    writeFileSync(rule, originalRule + '\n# user edit\n');

    const result = await uninstallCommand(ctx);
    expect(result.exitCode).toBe(0);
    expect(result.removed).toBeGreaterThan(0);
    expect(result.kept.length).toBe(1);
    expect(result.kept[0]?.path).toBe(rule);

    // The edited file survives; a clean file is gone; the manifest is gone.
    expect(readFileSync(rule, 'utf8')).toBe(originalRule + '\n# user edit\n');
    expect(existsSync(skill)).toBe(false);
    expect(existsSync(manifestFile(ctx))).toBe(false);
  });

  it('reports not-installed cleanly when there is nothing to remove', async () => {
    const fresh = await makeEnv();
    try {
      const ctx = makeContext(fresh);
      let message = '';
      let code = 0;
      try {
        await uninstallCommand(ctx);
      } catch (error) {
        code = (error as { exitCode?: number }).exitCode ?? 1;
        message = (error as Error).message;
      }
      expect(code).toBe(3);
      expect(message).toMatch(/no .*install/i);
    } finally {
      await fresh.cleanup();
    }
  });
});
