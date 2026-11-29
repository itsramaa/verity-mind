import { existsSync, mkdtempSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { withLock } from '../../src/core/lock.js';

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

describe('withLock', () => {
  it('serializes concurrent critical sections and releases afterwards', async () => {
    const dir = mkdtempSync(path.join(os.tmpdir(), 'vm-lock-'));
    let aRunning = false;
    let bWhileA = false;
    const a = withLock(dir, async () => {
      aRunning = true;
      await sleep(150);
      aRunning = false;
    });
    const b = withLock(dir, async () => {
      // b should not run while a holds the lock
      if (aRunning) bWhileA = true;
    });
    await Promise.all([a, b]);
    expect(bWhileA).toBe(false);
    expect(existsSync(path.join(dir, '.lock'))).toBe(false);
  });

  it('reclaims a stale lock that has been held too long', async () => {
    const dir = mkdtempSync(path.join(os.tmpdir(), 'vm-lock-'));
    // Held 10 minutes ago: far past the 60s stale window, so it is reclaimed
    // regardless of the (dead) pid that wrote it.
    writeFileSync(path.join(dir, '.lock'), JSON.stringify({ pid: 999999, takenAt: Date.now() - 10 * 60_000 }));
    const ran = await withLock(dir, async () => true, { staleAfterMs: 60_000 });
    expect(ran).toBe(true);
    expect(existsSync(path.join(dir, '.lock'))).toBe(false);
  });

  it('throws when the lock is held past the timeout', async () => {
    const dir = mkdtempSync(path.join(os.tmpdir(), 'vm-lock-'));
    const holder = withLock(dir, async () => {
      await sleep(800);
    });
    await sleep(50); // let the holder acquire
    const error = await withLock(dir, async () => 'should not run', { timeoutMs: 200 }).catch((err) => err);
    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toContain('lock');
    await holder;
  });
});
