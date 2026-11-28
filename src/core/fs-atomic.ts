import { randomBytes } from 'node:crypto';
import { constants } from 'node:fs';
import fs from 'node:fs/promises';
import path from 'node:path';
import { FilesystemError, isErrnoException } from './errors.js';
import { sha256 } from './hash.js';

export async function pathExists(target: string): Promise<boolean> {
  try {
    await fs.access(target, constants.F_OK);
    return true;
  } catch {
    return false;
  }
}

export async function isDirectory(target: string): Promise<boolean> {
  try {
    return (await fs.stat(target)).isDirectory();
  } catch {
    return false;
  }
}

export async function isFile(target: string): Promise<boolean> {
  try {
    return (await fs.stat(target)).isFile();
  } catch {
    return false;
  }
}

export async function ensureDir(dir: string): Promise<void> {
  await fs.mkdir(dir, { recursive: true });
}

export async function readTextIfExists(file: string): Promise<string | null> {
  try {
    return await fs.readFile(file, 'utf8');
  } catch (error) {
    if (isErrnoException(error) && error.code === 'ENOENT') return null;
    if (isErrnoException(error) && error.code === 'EISDIR') return null;
    throw error;
  }
}

export async function removeFileIfExists(file: string): Promise<boolean> {
  try {
    await fs.unlink(file);
    return true;
  } catch (error) {
    if (isErrnoException(error) && error.code === 'ENOENT') return false;
    throw error;
  }
}

export async function removeDirRecursive(dir: string): Promise<boolean> {
  try {
    await fs.rm(dir, { recursive: true, force: true });
    return true;
  } catch (error) {
    if (isErrnoException(error) && error.code === 'ENOENT') return false;
    throw error;
  }
}

const RENAME_RETRY_DELAYS_MS = [20, 50, 120];

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Rename `from` onto `to`, replacing an existing `to`.
 *
 * POSIX `rename` overwrites atomically, but Windows fails with `EEXIST`,
 * `EPERM` or `EACCES` when the destination already exists - and `EPERM` also
 * shows up transiently when an indexer or antivirus holds a handle. So: try the
 * plain rename, then unlink the destination and retry, with a few short backoff
 * rounds before giving up.
 */
export async function renameOverwrite(from: string, to: string): Promise<void> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= RENAME_RETRY_DELAYS_MS.length; attempt += 1) {
    try {
      await fs.rename(from, to);
      return;
    } catch (error) {
      lastError = error;
      if (!isErrnoException(error)) break;
      if (error.code === 'ENOENT') break;
      if (error.code !== 'EEXIST' && error.code !== 'EPERM' && error.code !== 'EACCES') break;
    }

    // Destination almost certainly exists; clear it and retry.
    try {
      await fs.unlink(to);
    } catch {
      // Missing destination is the normal case on a first write.
    }

    const wait = RENAME_RETRY_DELAYS_MS[attempt];
    if (wait !== undefined) await delay(wait);
  }

  await removeFileIfExists(from);
  throw new FilesystemError(`Could not write ${to}: ${describeError(lastError)}`, {
    cause: lastError,
    hint: 'Close programs that may be locking the file (editor, indexer, antivirus) and try again.',
  });
}

/**
 * Write a file so readers never observe a partial result.
 *
 * Content goes to a sibling temp file, is flushed to disk, and is then renamed
 * over the destination.
 */
export async function writeFileAtomic(file: string, data: string | Uint8Array): Promise<void> {
  await ensureDir(path.dirname(file));
  const tmp = `${file}.verity-tmp-${process.pid.toString(36)}-${randomBytes(4).toString('hex')}`;
  const handle = await fs.open(tmp, 'w');
  try {
    await handle.writeFile(data);
    await handle.sync();
  } catch (error) {
    await handle.close().catch(() => undefined);
    await removeFileIfExists(tmp).catch(() => undefined);
    throw new FilesystemError(`Could not stage ${file}: ${describeError(error)}`, { cause: error });
  }
  await handle.close();
  await renameOverwrite(tmp, file);
}

/** Recursively copy a directory tree, creating the destination if needed. */
export async function copyTree(source: string, destination: string): Promise<void> {
  await ensureDir(path.dirname(destination));
  await fs.cp(source, destination, { recursive: true, force: true, errorOnExist: false });
}

/** Copy a single file, creating parent directories. */
export async function copyFileTo(source: string, destination: string): Promise<void> {
  await ensureDir(path.dirname(destination));
  await fs.copyFile(source, destination);
}

/**
 * Every regular file under `root`, as paths relative to `root` with `/`
 * separators, sorted, so plans and diffs are stable across platforms.
 */
export async function listRelativeFiles(root: string, prefix = ''): Promise<string[]> {
  const entries = await fs.readdir(path.join(root, prefix), { withFileTypes: true });
  const found: string[] = [];
  for (const entry of entries) {
    const relative = prefix === '' ? entry.name : `${prefix}/${entry.name}`;
    if (entry.isDirectory()) {
      found.push(...(await listRelativeFiles(root, relative)));
    } else if (entry.isFile()) {
      found.push(relative);
    }
  }
  return found.sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
}

/** Empty directories up to (but never including) `stopAt`, bottom-up. */
export async function removeEmptyDirsUpTo(dir: string, stopAt: string): Promise<string[]> {
  const stop = path.resolve(stopAt);
  const removed: string[] = [];
  let current = path.resolve(dir);
  while (isStrictlyInside(current, stop)) {
    let entries: string[];
    try {
      entries = await fs.readdir(current);
    } catch {
      return removed;
    }
    if (entries.length > 0) return removed;
    try {
      await fs.rmdir(current);
      removed.push(current);
    } catch {
      return removed;
    }
    current = path.dirname(current);
  }
  return removed;
}

/** True when `candidate` is `ancestor` or lives below it, without prefix tricks. */
export function isStrictlyInside(candidate: string, ancestor: string): boolean {
  const relative = path.relative(ancestor, candidate);
  return relative !== '' && !relative.startsWith('..') && !path.isAbsolute(relative);
}

/**
 * Cheap content signature of a directory tree: sorted `relative-path:sha256`
 * lines. Used to prove a dry run changed nothing and that a re-run is a no-op.
 */
export async function treeSignature(root: string): Promise<string> {
  const files = await listRelativeFiles(root);
  const lines: string[] = [];
  for (const relative of files) {
    lines.push(`${relative}:${sha256(await fs.readFile(path.join(root, relative)))}`);
  }
  return lines.join('\n');
}

function describeError(error: unknown): string {
  if (error instanceof Error) return error.message;
  return String(error);
}
