import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { doctorCommand } from '../../src/cli/commands/doctor.js';
import { installCommand } from '../../src/cli/commands/install.js';
import { makeEnv, makeContext, type TempEnv } from '../helpers.js';

let env: TempEnv;
beforeAll(async () => {
  env = await makeEnv();
});
afterAll(async () => {
  await env.cleanup();
});

describe('doctor', () => {
  it('passes the packaged-asset and template checks on a healthy install', async () => {
    await installCommand(makeContext(env));
    const result = await doctorCommand(makeContext(env), { nodeVersion: process.versions.node, enginesMin: '22.12.0' });

    expect(result.exitCode).toBe(0);
    const ids = result.checks.map((check) => check.id);
    for (const expected of ['assets', 'templates', 'manifest']) {
      expect(ids, `missing ${expected} check`).toContain(expected);
    }
    const templates = result.checks.find((check) => check.id === 'templates');
    expect(templates?.status).toBe('pass');
  });

  it('reports every check with a stable machine-readable shape', async () => {
    const result = await doctorCommand(makeContext(env), { nodeVersion: '22.12.0', enginesMin: '22.12.0' });
    expect(result.checks.every((check) => typeof check.id === 'string' && typeof check.detail === 'string')).toBe(true);
  });

  it('runs the knowledge-base gate in project scope and reports it', async () => {
    const ctx = makeContext(env, { scope: 'project' });
    await installCommand(ctx);
    const result = await doctorCommand(ctx, { nodeVersion: process.versions.node, enginesMin: '22.12.0' });

    const knowledge = result.checks.find((check) => check.id === 'knowledge-base');
    expect(knowledge, 'knowledge-base check should run in project scope').toBeDefined();
    // A freshly seeded, well-formed knowledge base must not fail the doctor.
    expect(knowledge?.status).not.toBe('fail');
    expect(result.exitCode).toBe(0);
  });
});
