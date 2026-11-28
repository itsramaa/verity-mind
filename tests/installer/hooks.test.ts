import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { installCommand } from '../../src/cli/commands/install.js';
import { uninstallCommand } from '../../src/cli/commands/uninstall.js';
import { loadManifest, manifestFile } from '../../src/core/manifest.js';
import { makeEnv, makeContext, type TempEnv } from '../helpers.js';

const hooksPath = (env: TempEnv) => path.join(env.home, '.cursor', 'hooks.json');

function foreignHooksFile(env: TempEnv): void {
  mkdirSync(path.dirname(hooksPath(env)), { recursive: true });
  writeFileSync(
    hooksPath(env),
    `${JSON.stringify({ hooks: { stop: [{ command: 'user-thing' }] } }, null, 2)}\n`,
  );
}

describe('agent hook install', () => {
  let env: TempEnv;
  beforeEach(async () => {
    env = await makeEnv();
  });

  it('creates the hooks file when it does not exist yet', async () => {
    const ctx = makeContext(env, { withHooks: true });
    const result = await installCommand(ctx);

    expect(result.hooksMerged).toBe(1);
    const doc = JSON.parse(readFileSync(hooksPath(env), 'utf8'));
    expect(doc.hooks.stop.some((entry: { __verityMind?: boolean }) => entry.__verityMind === true)).toBe(true);

    const manifest = await loadManifest(manifestFile(ctx));
    expect(manifest?.hook_entries.length).toBeGreaterThan(0);
  });

  it('merges into a foreign hooks file, preserving the user entries', async () => {
    foreignHooksFile(env);
    const ctx = makeContext(env, { withHooks: true });
    const result = await installCommand(ctx);

    expect(result.hooksMerged).toBe(1);
    const doc = JSON.parse(readFileSync(hooksPath(env), 'utf8'));
    expect(doc.hooks.stop).toHaveLength(2);
    expect(doc.hooks.stop.some((entry: { command?: string }) => entry.command === 'user-thing')).toBe(true);
    expect(doc.hooks.stop.some((entry: { __verityMind?: boolean }) => entry.__verityMind === true)).toBe(true);
  });

  it('backs the hooks file up before rewriting it', async () => {
    foreignHooksFile(env);
    const ctx = makeContext(env, { withHooks: true });
    const result = await installCommand(ctx);

    expect(result.backupId).not.toBeNull();
    expect(existsSync(path.join(env.home, '.verity-mind', 'backups', result.backupId as string, 'index.json'))).toBe(true);
  });

  it('does not clobber a hooks file it cannot merge into', async () => {
    mkdirSync(path.dirname(hooksPath(env)), { recursive: true });
    const hostile = `${JSON.stringify({ hooks: 'a-string-not-an-object' }, null, 2)}\n`;
    writeFileSync(hooksPath(env), hostile);
    const ctx = makeContext(env, { withHooks: true });
    const result = await installCommand(ctx);

    expect(result.hookConflicts).toBe(1);
    expect(result.hooksMerged).toBe(0);
    expect(readFileSync(hooksPath(env), 'utf8')).toBe(hostile);
  });

  it('strips its own hook entries on uninstall, leaving user entries', async () => {
    foreignHooksFile(env);
    const ctx = makeContext(env, { withHooks: true });
    await installCommand(ctx);

    const uninstalled = await uninstallCommand(ctx);
    expect(uninstalled.hooksStripped).toBe(1);

    const doc = JSON.parse(readFileSync(hooksPath(env), 'utf8'));
    expect(doc.hooks.stop.some((entry: { command?: string }) => entry.command === 'user-thing')).toBe(true);
    expect(doc.hooks.stop.some((entry: { __verityMind?: boolean }) => entry.__verityMind === true)).toBe(false);
  });
});
