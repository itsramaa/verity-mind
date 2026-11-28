import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { detectAdapters, requireSelection } from '../../src/core/discovery.js';
import { makeEnv, makeContext, type TempEnv } from '../helpers.js';

let env: TempEnv;
beforeAll(async () => {
  env = await makeEnv();
});
afterAll(async () => {
  await env.cleanup();
});

describe('adapter detection', () => {
  it('detects Cursor from the home directory', async () => {
    const report = await detectAdapters(makeContext(env));
    const cursor = report.all.find((entry) => entry.adapter.id === 'cursor');
    expect(cursor?.record.detected).toBe(true);
    expect(report.selected.some((adapter) => adapter.id === 'cursor')).toBe(true);
  });

  it('reports OpenCode as recognized but not installable', async () => {
    const report = await detectAdapters(makeContext(env));
    const opencode = report.all.find((entry) => entry.adapter.id === 'opencode');
    expect(opencode?.record.supported).toBe(false);
    expect(opencode?.adapter.unsupportedReason).toMatch(/v0\.6/);
  });

  it('detects the generic adapter once .agents exists', async () => {
    await mkdir(path.join(env.home, '.agents'), { recursive: true });
    const report = await detectAdapters(makeContext(env));
    expect(report.all.find((entry) => entry.adapter.id === 'generic')?.record.detected).toBe(true);
  });

  it('fails selection when nothing is detected', async () => {
    const bare = await makeEnv();
    // No .cursor, no .agents, no env vars: nothing selectable.
    const { rm } = await import('node:fs/promises');
    await rm(path.join(bare.home, '.cursor'), { recursive: true, force: true });
    const ctx = makeContext(bare);
    const report = await detectAdapters(ctx);
    expect(() => requireSelection(report, 'install')).toThrow(/no supported agent/i);
    await bare.cleanup();
  });
});
