import fs from 'node:fs/promises';
import path from 'node:path';
import { sha256File } from './hash.js';
import { BackupIndexSchema, type BackupIndex } from './schema.js';
import { backupsDir } from './paths.js';
import {
  copyFileTo,
  ensureDir,
  isFile,
  listRelativeFiles,
  readTextIfExists,
  removeDirRecursive,
  writeFileAtomic,
} from './fs-atomic.js';
import type { InstallContext, InstallScope } from './context.js';

/**
 * Backups exist to make one promise keepable: no user file is ever destroyed by
 * an install, update, or uninstall. Anything about to be overwritten or removed
 * is copied here first, keyed by target path, and the copy is recorded in the
 * install manifest so `uninstall` and `doctor` can point at it.
 */

const INDEX_FILE = 'index.json';
const FILES_DIR = 'files';
const DEFAULT_KEEP = 5;

function backupId(now: Date): string {
  const stamp = now.toISOString().replace(/[:.]/g, '-');
  const entropy = Math.random().toString(36).slice(2, 6);
  return `${stamp}-${entropy}`;
}

/** Store one file per target, flattened, with the mapping kept in `index.json`. */
function storedName(index: number, target: string): string {
  const base = path.basename(target).replace(/[^A-Za-z0-9._-]/g, '_');
  return `${index.toString().padStart(4, '0')}-${base || 'file'}`;
}

export type BackupResult = {
  id: string;
  root: string;
  files: BackupIndex['files'];
} | null;

/**
 * Copy every existing path in `targets` into a new backup directory.
 *
 * Returns `null` when there is nothing to back up (a first install onto a clean
 * machine), so callers do not create empty backup directories.
 */
export async function createBackup(
  ctx: InstallContext,
  targets: readonly string[],
  scope: InstallScope,
): Promise<BackupResult> {
  if (!ctx.takeBackup || ctx.dryRun) return null;

  const existing: string[] = [];
  for (const target of [...new Set(targets)].sort()) {
    if (await isFile(target)) existing.push(target);
  }
  if (existing.length === 0) return null;

  const id = backupId(new Date());
  const root = path.join(backupsDir(ctx.home), id);
  const files: BackupIndex['files'] = [];

  for (const [index, target] of existing.entries()) {
    const relative = path.join(FILES_DIR, storedName(index, target));
    const to = path.join(root, relative);
    await copyFileTo(target, to);
    files.push({
      target,
      stored: relative.split(path.sep).join('/'),
      sha256: (await sha256File(target)) ?? '',
    });
  }

  const index: BackupIndex = {
    schema_version: 1,
    id,
    created_at: new Date().toISOString(),
    product_version: ctx.productVersion,
    scope,
    files,
  };
  await ensureDir(root);
  await writeFileAtomic(path.join(root, INDEX_FILE), `${JSON.stringify(index, null, 2)}\n`);

  return { id, root, files };
}

export async function readBackupIndex(root: string): Promise<BackupIndex | null> {
  const text = await readTextIfExists(path.join(root, INDEX_FILE));
  if (text === null) return null;
  return BackupIndexSchema.parse(JSON.parse(text));
}

/** Backup ids present on disk, newest last. Directories without an index are ignored. */
export async function listBackupIds(home: string): Promise<string[]> {
  const root = backupsDir(home);
  let entries: string[];
  try {
    entries = await fs.readdir(root);
  } catch {
    return [];
  }
  const ids: string[] = [];
  for (const entry of entries) {
    const index = await readTextIfExists(path.join(root, entry, INDEX_FILE));
    if (index !== null) ids.push(entry);
  }
  return ids.sort();
}

export async function pruneBackups(home: string, keep = DEFAULT_KEEP): Promise<string[]> {
  const ids = await listBackupIds(home);
  const doomed = ids.slice(0, Math.max(0, ids.length - keep));
  for (const id of doomed) {
    await removeDirRecursive(path.join(backupsDir(home), id));
  }
  return doomed;
}

/** Total number of files across all backups, for `status` and `doctor`. */
export async function countBackedUpFiles(home: string): Promise<number> {
  const ids = await listBackupIds(home);
  let total = 0;
  for (const id of ids) {
    const files = await listRelativeFiles(path.join(backupsDir(home), id, FILES_DIR)).catch(() => []);
    total += files.length;
  }
  return total;
}
