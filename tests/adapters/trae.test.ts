import { existsSync, readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { mkdir, rm } from 'node:fs/promises';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { traeAdapter, traeCommandsDir, traeHooksFileExists } from '../../src/adapters/trae/index.js';
import { TraeConfigRenderer, renderTraeRule } from '../../src/adapters/trae/renderer.js';
import { installCommand } from '../../src/cli/commands/install.js';
import { uninstallCommand } from '../../src/cli/commands/uninstall.js';
import type { InternalConfigModel } from '../../src/configuration/model.js';
import { detectAdapters } from '../../src/core/discovery.js';
import { loadManifest, manifestFile } from '../../src/core/manifest.js';
import { makeEnv, makeContext, type TempEnv } from '../helpers.js';

/**
 * Trae IDE compatibility.
 *
 * Trae keeps everything under a single `.trae/` directory: skills in
 * `.trae/skills`, project rules in `.trae/rules` (global rules in
 * `.trae/user_rules`), slash commands in `.trae/commands`, and hook entries in
 * `.trae/hooks.json` using Trae's own nested schema.
 */
function model(overrides: Partial<InternalConfigModel> = {}): InternalConfigModel {
  return {
    instructions: 'Project rules here.',
    rules: [
      { name: 'verity-core', description: 'core discipline', globs: ['**/*'], alwaysApply: true, body: 'Rule body.' },
      { name: 'verity-scoped', description: 'scoped rule', globs: ['src/**'], alwaysApply: false, body: 'Scoped.' },
    ],
    ignore: [],
    metadata: { generatedAt: 'now', generator: 'verity-mind', version: '0.1.0' },
    ...overrides,
  };
}

/** A temp environment where only Trae is detected. */
async function traeEnv(): Promise<TempEnv> {
  const env = await makeEnv();
  await rm(path.join(env.home, '.cursor'), { recursive: true, force: true });
  await mkdir(path.join(env.home, '.trae'), { recursive: true });
  return env;
}

describe('trae adapter detection', () => {
  it('detects Trae from ~/.trae', async () => {
    const env = await traeEnv();
    try {
      const result = await traeAdapter.detect(makeContext(env));
      expect(result.detected).toBe(true);
      expect(result.evidence.join('\n')).toMatch(/\.trae/);
    } finally {
      await env.cleanup();
    }
  });

  it('reports not detected with a note when no .trae exists', async () => {
    const env = await makeEnv();
    try {
      const result = await traeAdapter.detect(makeContext(env));
      expect(result.detected).toBe(false);
      expect(result.note).toMatch(/trae/i);
    } finally {
      await env.cleanup();
    }
  });

  it('is exposed as a supported adapter in discovery', async () => {
    const env = await traeEnv();
    try {
      const report = await detectAdapters(makeContext(env));
      const trae = report.all.find((entry) => entry.adapter.id === 'trae');
      expect(trae?.adapter.supported).toBe(true);
      expect(trae?.record.detected).toBe(true);
      expect(report.selected.some((adapter) => adapter.id === 'trae')).toBe(true);
    } finally {
      await env.cleanup();
    }
  });

  it('resolves scope-specific paths for commands and hooks', async () => {
    const env = await traeEnv();
    try {
      const ctx = makeContext(env);
      expect(traeCommandsDir(ctx, 'global')).toBe(path.join(env.home, '.trae', 'commands'));
      expect(await traeHooksFileExists(ctx, 'global')).toBe(false);
    } finally {
      await env.cleanup();
    }
  });
});

describe('trae renderer', () => {
  it('renders project rules into .trae/rules with an AGENTS.md baseline', () => {
    const files = new TraeConfigRenderer('project').render(model());
    const core = files.find((file) => file.path === '.trae/rules/verity-core.md');
    expect(core?.strategy).toBe('replace-if-ours');
    expect(core?.content).toContain('description: core discipline');
    expect(core?.content).toContain('alwaysApply: true');
    expect(files.find((file) => file.path === 'AGENTS.md')?.strategy).toBe('upsert-section');
  });

  it('renders global rules into .trae/user_rules and omits AGENTS.md', () => {
    const files = new TraeConfigRenderer('global').render(model());
    expect(files.some((file) => file.path === '.trae/user_rules/verity-core.md')).toBe(true);
    expect(files.some((file) => file.path === '.trae/rules/verity-core.md')).toBe(false);
    expect(files.some((file) => file.path === 'AGENTS.md')).toBe(false);
  });

  it('writes globs as a quoted YAML list and defaults alwaysApply to a recursive glob', () => {
    const always = renderTraeRule({ name: 'r', description: 'd', globs: [], alwaysApply: true, body: 'b' });
    expect(always).toContain('  - "**/*"');
    expect(always).toContain('alwaysApply: true');

    const scoped = renderTraeRule({ name: 'r', description: 'd', globs: ['src/**'], alwaysApply: false, body: 'b' });
    expect(scoped).toContain('  - "src/**"');
    expect(scoped).toContain('alwaysApply: false');
  });
});

describe('trae install (global)', () => {
  let env: TempEnv;
  beforeAll(async () => {
    env = await traeEnv();
  });
  afterAll(async () => {
    await env.cleanup();
  });

  it('installs the skill, rules, command, and Trae-shaped hooks', async () => {
    const ctx = makeContext(env);
    const result = await installCommand(ctx);
    expect(result.exitCode, result.messages.join('\n')).toBe(0);

    const skill = path.join(env.home, '.trae', 'skills', 'verity-mind', 'SKILL.md');
    const rule = path.join(env.home, '.trae', 'user_rules', 'verity-core.md');
    const command = path.join(env.home, '.trae', 'commands', 'verity.md');
    expect(existsSync(skill)).toBe(true);
    expect(existsSync(rule)).toBe(true);
    expect(existsSync(command)).toBe(true);
    expect(readFileSync(command, 'utf8')).toContain('name: verity');

    expect(result.hooksMerged).toBe(1);
    const hooks = JSON.parse(readFileSync(path.join(env.home, '.trae', 'hooks.json'), 'utf8'));
    expect(hooks.version).toBe(1);
    expect(hooks.hooks.Stop[0].__verityMind).toBe(true);
    expect(hooks.hooks.Stop[0].hooks[0].command).toBe('verity-mind checkpoint');

    const manifest = await loadManifest(manifestFile(ctx));
    expect(manifest?.adapters.some((adapter) => adapter.id === 'trae' && adapter.detected)).toBe(true);
  });

  it('strips its Trae hook entries on uninstall, leaving foreign ones', async () => {
    const second = await traeEnv();
    try {
      const hooksFile = path.join(second.home, '.trae', 'hooks.json');
      mkdirSync(path.dirname(hooksFile), { recursive: true });
      writeFileSync(
        hooksFile,
        `${JSON.stringify({ version: 1, hooks: { Stop: [{ hooks: [{ type: 'command', command: 'user-thing' }] }] } }, null, 2)}\n`,
      );

      const ctx = makeContext(second);
      const installed = await installCommand(ctx);
      expect(installed.hooksMerged).toBe(1);
      const merged = JSON.parse(readFileSync(hooksFile, 'utf8'));
      expect(merged.hooks.Stop).toHaveLength(2);
      expect(merged.hooks.Stop.some((entry: { hooks?: Array<{ command?: string }> }) => entry.hooks?.[0]?.command === 'user-thing')).toBe(true);

      const removed = await uninstallCommand(ctx);
      expect(removed.hooksStripped).toBe(1);
      const after = JSON.parse(readFileSync(hooksFile, 'utf8'));
      expect(after.hooks.Stop).toHaveLength(1);
      expect(after.hooks.Stop[0].hooks[0].command).toBe('user-thing');
    } finally {
      await second.cleanup();
    }
  });
});

describe('trae install (project)', () => {
  it('writes project rules to .trae/rules, seeds .verity-mind, and keeps hooks in .trae', async () => {
    const env = await traeEnv();
    try {
      const ctx = makeContext(env, { scope: 'project' });
      const result = await installCommand(ctx);
      expect(result.exitCode, result.messages.join('\n')).toBe(0);

      expect(existsSync(path.join(env.project, '.trae', 'rules', 'verity-core.md'))).toBe(true);
      expect(existsSync(path.join(env.project, '.trae', 'commands', 'verity.md'))).toBe(true);
      expect(existsSync(path.join(env.project, '.verity-mind'))).toBe(true);
      expect(existsSync(path.join(env.project, '.trae', 'hooks.json'))).toBe(true);
    } finally {
      await env.cleanup();
    }
  });
});
