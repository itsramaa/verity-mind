import { existsSync } from 'node:fs';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { installCommand } from '../../src/cli/commands/install.js';
import { makeEnv, makeContext, type TempEnv } from '../helpers.js';

let env: TempEnv;
beforeAll(async () => {
  env = await makeEnv();
});
afterAll(async () => {
  await env.cleanup();
});

describe('dry run', () => {
  it('writes nothing to disk and exits zero', async () => {
    const ctx = makeContext(env, { dryRun: true });
    const result = await installCommand(ctx);

    expect(result.exitCode).toBe(0);
    expect(result.dryRun).toBe(true);
    expect(result.written).toBe(0);
    expect(result.counts.create, JSON.stringify(result.counts)).toBeGreaterThan(0);

    const targetDir = path.join(env.home, '.cursor', 'skills');
    expect(existsSync(targetDir)).toBe(false);
    expect(existsSync(path.join(env.home, '.verity-mind'))).toBe(false);
  });
});
