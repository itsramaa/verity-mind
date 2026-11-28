import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { cursorAdapter } from '../../src/adapters/cursor/index.js';
import { installCommand } from '../../src/cli/commands/install.js';
import { buildInstallPlan } from '../../src/core/installer.js';
import { loadManifest, manifestFile } from '../../src/core/manifest.js';
import { makeEnv, makeContext, type TempEnv } from '../helpers.js';

let env: TempEnv;
let cleanup: Array<() => Promise<void>> = [];

afterAll(async () => {
  for (const dispose of cleanup) await dispose();
});

function rulePath(): string {
  return path.join(env!.home, '.cursor', 'rules', 'verity-core.mdc');
}

function seedForeignRule(): string {
  const content = '# A rule I wrote myself\n';
  mkdirSync(path.dirname(rulePath()), { recursive: true });
  writeFileSync(rulePath(), content);
  return content;
}

beforeEach(async () => {
  env = await makeEnv();
  cleanup.push(env.cleanup);
});

describe('overwriting', () => {
  it('leaves a foreign file in place and reports the conflict', async () => {
    const content = seedForeignRule();
    const ctx = makeContext(env);
    const result = await installCommand(ctx);

    expect(result.exitCode).toBe(4);
    expect(result.conflicts.length).toBeGreaterThan(0);
    expect(readFileSync(rulePath(), 'utf8')).toBe(content);
  });

  it('backs up the replaced file before overwriting it with --force', async () => {
    const foreign = seedForeignRule();
    const ctx = makeContext(env, { force: true });
    const result = await installCommand(ctx);

    expect(result.exitCode).toBe(0);
    expect(readFileSync(rulePath(), 'utf8')).not.toBe(foreign);
    expect(result.backupId).not.toBeNull();
    expect(
      existsSync(path.join(env.home, '.verity-mind', 'backups', result.backupId as string, 'index.json')),
    ).toBe(true);

    const manifest = await loadManifest(manifestFile(ctx));
    expect(manifest?.backups).toContain(result.backupId ?? undefined);
  });

  it('lists the replaced target for backup in the plan', async () => {
    seedForeignRule();
    const ctx = makeContext(env, { force: true });
    const manifest = await loadManifest(manifestFile(ctx));
    const plan = await buildInstallPlan(ctx, [cursorAdapter], manifest);
    expect(plan.backupTargets).toContain(path.resolve(rulePath()));
  });
});
