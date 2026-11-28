import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { runCli } from '../../src/cli/index.js';
import { makeEnv, type TempEnv } from '../helpers.js';

let env: TempEnv;
beforeAll(async () => {
  env = await makeEnv();
});
afterAll(async () => {
  await env.cleanup();
});

describe('runCli end-to-end', () => {
  it('routes an unknown command to a usage error', async () => {
    const code = await runCli({ argv: ['bogus'], home: env.home, projectRoot: env.project });
    expect(code).toBe(2);
  });

  it('refuses conflicting scope flags', async () => {
    const code = await runCli({ argv: ['install', '--global', '--project'], home: env.home, projectRoot: env.project });
    expect(code).toBe(2);
  });

  it('installs and then reports status through the full command path', async () => {
    const install = await runCli({ argv: ['install', '--global', '--yes', '--json'], home: env.home, projectRoot: env.project });
    expect(install).toBe(0);

    const status = await runCli({ argv: ['status', '--global', '--json'], home: env.home, projectRoot: env.project });
    expect(status).toBe(0);
  });

  it('prints the version when requested', async () => {
    const code = await runCli({ argv: ['--version'], home: env.home, projectRoot: env.project });
    expect(code).toBe(0);
  });
});
