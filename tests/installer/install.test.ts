import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { cursorAdapter } from '../../src/adapters/cursor/index.js';
import { initCommand } from '../../src/cli/commands/init.js';
import { installCommand } from '../../src/cli/commands/install.js';
import { updateCommand } from '../../src/cli/commands/update.js';
import { buildInstallPlan } from '../../src/core/installer.js';
import { loadManifest, manifestFile } from '../../src/core/manifest.js';
import { DEFAULT_COMPONENTS } from '../../src/core/registry.js';
import { makeEnv, makeContext, repoRoot, type TempEnv } from '../helpers.js';

let env: TempEnv;

beforeAll(async () => {
  env = await makeEnv();
});
afterAll(async () => {
  await env.cleanup();
});

describe('install (global, cursor)', () => {
  it('writes the skill, the rules, and records ownership', async () => {
    const ctx = makeContext(env);
    const result = await installCommand(ctx);

    expect(result.exitCode, result.messages.join('\n')).toBe(0);
    expect(result.written).toBeGreaterThan(0);

    const skill = path.join(env.home, '.cursor', 'skills', 'verity-mind', 'SKILL.md');
    const rule = path.join(env.home, '.cursor', 'rules', 'verity-core.mdc');
    expect(existsSync(skill)).toBe(true);
    expect(existsSync(rule)).toBe(true);

    const manifest = await loadManifest(manifestFile(ctx));
    expect(manifest?.managed_files.length).toBeGreaterThan(0);
    expect(manifest?.adapters.some((adapter) => adapter.id === 'cursor' && adapter.detected)).toBe(true);
  });

  it('is refused a second time in the same scope', async () => {
    const ctx = makeContext(env);
    let code = 0;
    let message = '';
    try {
      await installCommand(ctx);
    } catch (error) {
      code = (error as { exitCode?: number }).exitCode ?? 1;
      message = (error as Error).message;
    }
    expect(code).toBe(3);
    expect(message).toMatch(/already installed/i);
  });

  it('makes a subsequent update a byte-for-byte no-op', async () => {
    const ctx = makeContext(env);
    const file = manifestFile(ctx);
    const before = readFileSync(file, 'utf8');

    const update = await updateCommand(ctx);
    expect(update.written, JSON.stringify(update.counts)).toBe(0);
    expect(update.counts.create).toBe(0);
    expect(update.counts.update).toBe(0);
    expect(readFileSync(file, 'utf8')).toBe(before);
  });

  it('produces a plan with nothing to write once the target is current', async () => {
    const ctx = makeContext(env);
    const manifest = await loadManifest(manifestFile(ctx));
    const plan = await buildInstallPlan(ctx, [cursorAdapter], manifest, DEFAULT_COMPONENTS);
    expect(plan.mutates).toBe(false);
    expect(plan.ops.every((op) => op.action === 'skip')).toBe(true);
  });
});

describe('install writes the instruction file', () => {
  it('produces the same project AGENTS.md as init and records it in the manifest', async () => {
    const installEnv = await makeEnv();
    const initEnv = await makeEnv();
    try {
      const installed = await installCommand(makeContext(installEnv, { scope: 'project' }));
      expect(installed.exitCode, installed.messages.join('\n')).toBe(0);
      await initCommand(makeContext(initEnv, { scope: 'project' }), { full: false, mode: 'auto' });

      const fromInstall = readFileSync(path.join(installEnv.project, 'AGENTS.md'), 'utf8');
      const fromInit = readFileSync(path.join(initEnv.project, 'AGENTS.md'), 'utf8');
      expect(fromInstall).toContain('# Agent instructions');
      expect(fromInstall).toContain('Before you call work complete');
      expect(fromInstall).toBe(fromInit);

      const ctx = makeContext(installEnv, { scope: 'project' });
      const manifest = await loadManifest(manifestFile(ctx));
      expect(manifest?.managed_files.some((file) => file.component === 'config:instructions')).toBe(true);
    } finally {
      await installEnv.cleanup();
      await initEnv.cleanup();
    }
  });

  it('does not write AGENTS.md for a global install (no home-dir litter)', async () => {
    const globalEnv = await makeEnv();
    try {
      const result = await installCommand(makeContext(globalEnv));
      expect(result.exitCode, result.messages.join('\n')).toBe(0);
      expect(existsSync(path.join(globalEnv.home, 'AGENTS.md'))).toBe(false);
    } finally {
      await globalEnv.cleanup();
    }
  });
});

describe('asset packaging', () => {
  it('resolves the packaged assets from the repository root', () => {
    // The installer must find its payload relative to the package, not cwd.
    expect(existsSync(path.join(repoRoot(), 'assets', 'skills', 'verity-mind', 'SKILL.md'))).toBe(true);
  });
});
