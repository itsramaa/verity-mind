import { open, readFile, unlink, mkdir } from 'node:fs/promises';
import { constants } from 'node:fs';
import path from 'node:path';
import { isErrnoException } from './errors.js';
import type { InstallContext } from './context.js';
import { lockDir } from './paths.js';

/**
 * Serialise a single VERITY MIND write cycle for a scope.
 *
 * Convenience wrapper around `withLock` that picks the scope's lock directory
 * (`<project>/.verity-mind` or `~/.verity-mind`), so command code never spells
 * the path out.
 */
export function withScopeLock<T>(ctx: InstallContext, fn: () => Promise<T>): Promise<T> {
  return withLock(lockDir(ctx.scope, ctx.home, ctx.projectRoot), fn);
}

interface LockRecord {
  pid: number;
  takenAt: number;
}

/** Max time a lock is considered valid before it is reclaimed as stale. */
const STALE_AFTER_MS = 5 * 60_000;

/**
 * An advisory lock for VERITY MIND's own write cycles.
 *
 * It protects the manifest and the per-scope runtime directory from being
 * clobbered by two CLI processes running at the same time. It is advisory by
 * design: it serialises VERITY MIND's own writes, it does not reach beyond the
 * scope directory. The lock file lives in the scope directory
 * (`<project>/.verity-mind/.lock` or `~/.verity-mind/.lock`), so the lock
 * scope matches the data it protects.
 */
export async function withLock<T>(
  lockDir: string,
  fn: () => Promise<T>,
  options: { timeoutMs?: number; staleAfterMs?: number } = {},
): Promise<T> {
  await mkdir(lockDir, { recursive: true });
  const lockPath = path.join(lockDir, '.lock');
  const timeoutMs = options.timeoutMs ?? 30_000;
  const staleAfterMs = options.staleAfterMs ?? STALE_AFTER_MS;
  const deadline = Date.now() + timeoutMs;
  const pid = process.pid;

  for (;;) {
    if (await tryAcquire(lockPath, pid, staleAfterMs)) {
      try {
        return await fn();
      } finally {
        await release(lockPath, pid).catch(() => undefined);
      }
    }
    if (Date.now() >= deadline) {
      throw new Error(`Could not acquire the VERITY MIND lock at ${lockPath}; another process holds it.`);
    }
    await sleep(200);
  }
}

async function tryAcquire(lockPath: string, pid: number, staleAfterMs: number): Promise<boolean> {
  // Reclaim a stale lock if present.
  const existing = await readRecord(lockPath);
  if (existing !== null && isStale(existing, staleAfterMs)) {
    await unlink(lockPath).catch(() => undefined);
  }

  try {
    const handle = await open(lockPath, constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL, 0o644);
    await handle.write(JSON.stringify({ pid, takenAt: Date.now() }));
    await handle.close();
    return true;
  } catch (error) {
    if (isErrnoException(error) && error.code === 'EEXIST') return false;
    throw error;
  }
}

function isStale(record: LockRecord, staleAfterMs: number): boolean {
  if (Date.now() - record.takenAt > staleAfterMs) return true;
  return pidDead(record.pid);
}

function pidDead(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return false;
  } catch (error) {
    // ESRCH = no such process -> definitely dead.
    // EPERM = exists but we cannot signal it -> alive (not our pid).
    return isErrnoException(error) && error.code === 'ESRCH';
  }
}

async function readRecord(lockPath: string): Promise<LockRecord | null> {
  try {
    const text = await readFile(lockPath, 'utf8');
    const parsed = JSON.parse(text);
    if (typeof parsed.pid === 'number' && typeof parsed.takenAt === 'number') return parsed;
    // Malformed content: treat as stale so we reclaim it.
    return { pid: -1, takenAt: 0 };
  } catch {
    return null; // no lock file
  }
}

async function release(lockPath: string, pid: number): Promise<void> {
  const record = await readRecord(lockPath);
  if (record === null || record.pid !== pid) return; // not ours (stale-reclaimed or replaced)
  await unlink(lockPath).catch(() => undefined);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}