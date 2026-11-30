import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { installCommand } from '../../src/cli/commands/install.js';
import { updateCommand } from '../../src/cli/commands/update.js';
import { makeEnv, makeContext, type TempEnv } from '../helpers.js';

let env: TempEnv;
beforeAll(async () => {
  env = await makeEnv();
  await installCommand(makeContext(env, { scope: 'project' }));
});
afterAll(async () => {
  await env.cleanup();
});

describe('update knowledge gate', () => {
  it('reports the gate without failing a clean install', async () => {
    const result = await updateCommand(makeContext(env, { scope: 'project' }));
    expect(result.knowledgeDocsBroken, 'well-formed knowledge base must not break the gate').toBe(false);
    expect(typeof result.knowledgeStale, 'stale fact count should be reported').toBe('number');
    expect(result.exitCode).toBe(0);
  });

  it('hard-fails when a knowledge document is malformed', async () => {
    const ctx = makeContext(env, { scope: 'project' });
    // Drop the `status` line so knowledge-validator reports an issue.
    writeFileSync(path.join(ctx.projectRoot, '.verity-mind', 'config', 'domains.yml'), 'version: 1\ndomains: []\n');
    const result = await updateCommand(ctx);
    expect(result.knowledgeDocsBroken).toBe(true);
    expect(result.exitCode).toBe(5);
  });
});
