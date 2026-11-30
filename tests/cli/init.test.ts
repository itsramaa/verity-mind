import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { initCommand } from '../../src/cli/commands/init.js';
import { makeEnv, makeContext, type TempEnv } from '../helpers.js';

const cursorignore = (env: TempEnv) => path.join(env.home, '.cursorignore');
const coreRule = (env: TempEnv) => path.join(env.home, '.cursor', 'rules', 'verity-core.mdc');

describe('init', () => {
  let env: TempEnv;
  beforeEach(async () => {
    env = await makeEnv();
  });

  it('writes cursor config in mode auto (assumed yes)', async () => {
    const result = await initCommand(makeContext(env, { assumeYes: true }), { full: false, mode: 'auto' });

    expect(result.mode).toBe('auto');
    expect(result.applied).toBeGreaterThan(0);
    expect(existsSync(coreRule(env))).toBe(true);
    expect(readFileSync(coreRule(env), 'utf8')).toContain('description:');
    expect(existsSync(cursorignore(env))).toBe(true);
  });

  it('does not write AGENTS.md for a global install (no home-dir litter)', async () => {
    await initCommand(makeContext(env, { assumeYes: true }), { full: false, mode: 'auto' });
    expect(existsSync(path.join(env.home, 'AGENTS.md'))).toBe(false);
  });

  it('writes nothing in mode off, but still reports the plan', async () => {
    const result = await initCommand(makeContext(env, { assumeYes: true }), { full: false, mode: 'off' });

    expect(result.applied).toBe(0);
    expect(result.proposals.length).toBeGreaterThan(0);
    expect(existsSync(coreRule(env))).toBe(false);
  });

  it('leaves a shared file untouched when not approved (manual, no yes)', async () => {
    writeFileSync(cursorignore(env), '# user line\nbuild/\n');
    const result = await initCommand(makeContext(env, { assumeYes: false, interactive: false }), {
      full: false,
      mode: 'manual',
    });

    expect(result.applied).toBe(0);
    expect(readFileSync(cursorignore(env), 'utf8')).toBe('# user line\nbuild/\n');
  });

  it('preserves user content when merging an ignore file', async () => {
    writeFileSync(cursorignore(env), '# user line\nbuild/\n');
    const result = await initCommand(makeContext(env, { assumeYes: true }), { full: false, mode: 'auto' });

    const merged = readFileSync(cursorignore(env), 'utf8');
    expect(merged).toContain('build/'); // user line kept
    expect(merged).toContain('node_modules/'); // ours added
    expect(result.kept).toBe(0);
    expect(result.applied).toBeGreaterThan(0);
  });

  it('full depth adds ignore patterns for directories that exist', async () => {
    mkdirSync(path.join(env.home, 'build'), { recursive: true });
    const full = await initCommand(makeContext(env, { assumeYes: true }), { full: true, mode: 'auto' });
    const content = readFileSync(cursorignore(env), 'utf8');
    expect(full.depth).toBe('full');
    expect(content).toContain('build');
  });

  it('dry run reports changes without writing', async () => {
    const result = await initCommand(makeContext(env, { assumeYes: true, dryRun: true }), { full: false, mode: 'auto' });
    expect(result.dryRun).toBe(true);
    expect(result.applied).toBe(0);
    expect(existsSync(coreRule(env))).toBe(false);
  });

  it('writes the mandate preamble into a project AGENTS.md', async () => {
    const result = await initCommand(makeContext(env, { assumeYes: true, scope: 'project' }), {
      full: false,
      mode: 'auto',
    });

    const agents = readFileSync(path.join(env.project, 'AGENTS.md'), 'utf8');
    expect(agents).toContain('# Agent instructions');
    expect(agents).toContain('Before you call work complete');
    expect(agents).toContain('<!-- __verityMind:start:agent-instructions v1 -->');
    expect(result.applied).toBeGreaterThan(0);
  });

  it('is idempotent: a second run leaves AGENTS.md byte-for-byte unchanged', async () => {
    const run = () => initCommand(makeContext(env, { assumeYes: true, scope: 'project' }), { full: false, mode: 'auto' });
    await run();
    const file = path.join(env.project, 'AGENTS.md');
    const first = readFileSync(file, 'utf8');
    await run();
    expect(readFileSync(file, 'utf8')).toBe(first);
  });

  it('leaves an existing AGENTS.md untouched without an explicit yes', async () => {
    const file = path.join(env.project, 'AGENTS.md');
    writeFileSync(file, '# My notes\nkeep me\n');
    const result = await initCommand(makeContext(env, { assumeYes: false, interactive: false, scope: 'project' }), {
      full: false,
      mode: 'manual',
    });

    expect(readFileSync(file, 'utf8')).toBe('# My notes\nkeep me\n');
    expect(result.proposals.some((proposal) => proposal.path === 'AGENTS.md')).toBe(true);
  });

  it('merges into an existing AGENTS.md, preserving user content, with --yes', async () => {
    const file = path.join(env.project, 'AGENTS.md');
    writeFileSync(file, '# My notes\nkeep me\n');
    await initCommand(makeContext(env, { assumeYes: true, scope: 'project' }), { full: false, mode: 'auto' });

    const merged = readFileSync(file, 'utf8');
    expect(merged).toContain('keep me');
    expect(merged).toContain('<!-- __verityMind:start:agent-instructions v1 -->');
  });
});
