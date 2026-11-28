import path from 'node:path';
import { createBackup } from './backup.js';
import type { InstallContext } from './context.js';
import { removeEmptyDirsUpTo, removeFileIfExists } from './fs-atomic.js';
import { sha256File } from './hash.js';
import { manifestFile, type ManagedFile, type Manifest } from './manifest.js';

/**
 * Removal, with the same guarantee as install: nothing the user has touched is
 * deleted.
 *
 * The rule is simple and checkable - a file is removed only when its current
 * bytes still match the hash recorded when VERITY MIND wrote it. A single edit
 * by the user makes it theirs, and uninstall reports it as kept rather than
 * silently discarding it. Seeded project intelligence is never removed unless
 * `--force` is given, because it holds the user's own recorded knowledge.
 */

export type UninstallAction = 'remove' | 'keep' | 'missing';

export interface UninstallOp {
  action: UninstallAction;
  path: string;
  componentId: string;
  adapterId: string;
  reason: string;
}

export interface UninstallPlan {
  ops: UninstallOp[];
  counts: Record<UninstallAction, number>;
  backupTargets: string[];
  includesSeeds: boolean;
  mutates: boolean;
}

export type UninstallResult = {
  removed: string[];
  kept: UninstallOp[];
  missing: UninstallOp[];
  backupId: string | null;
  backupRoot: string | null;
  prunedDirs: string[];
  manifestRemoved: boolean;
};

function zeroCounts(): Record<UninstallAction, number> {
  return { remove: 0, keep: 0, missing: 0 };
}

async function classify(
  ctx: InstallContext,
  record: ManagedFile,
  kind: 'managed' | 'seed',
): Promise<UninstallOp> {
  const base = {
    path: record.path,
    componentId: record.component,
    adapterId: record.adapter,
  };

  const currentSha = await sha256File(record.path);
  if (currentSha === null) {
    return { ...base, action: 'missing', reason: 'already gone' };
  }

  if (kind === 'seed') {
    if (ctx.force && currentSha === record.sha256) {
      return { ...base, action: 'remove', reason: 'seed removed because --force was given' };
    }
    return {
      ...base,
      action: 'keep',
      reason: 'project intelligence is yours; remove it yourself, or re-run with --force',
    };
  }

  if (currentSha === record.sha256) {
    return { ...base, action: 'remove', reason: 'unchanged since install' };
  }
  if (ctx.force) {
    return { ...base, action: 'remove', reason: 'modified, but removed because --force was given' };
  }
  return { ...base, action: 'keep', reason: 'modified since install' };
}

export async function buildUninstallPlan(
  ctx: InstallContext,
  manifest: Manifest,
  options: { includeSeeds?: boolean } = {},
): Promise<UninstallPlan> {
  const includeSeeds = options.includeSeeds ?? false;
  const ops: UninstallOp[] = [];

  for (const record of manifest.managed_files) {
    ops.push(await classify(ctx, record, 'managed'));
  }
  if (includeSeeds) {
    for (const record of manifest.seeds) {
      ops.push(await classify(ctx, record, 'seed'));
    }
  }

  const counts = zeroCounts();
  for (const op of ops) counts[op.action] += 1;

  return {
    ops,
    counts,
    backupTargets: ops.filter((op) => op.action === 'remove').map((op) => op.path).sort(),
    includesSeeds: includeSeeds,
    mutates: ops.some((op) => op.action === 'remove'),
  };
}

export async function applyUninstallPlan(
  ctx: InstallContext,
  plan: UninstallPlan,
): Promise<UninstallResult> {
  const backup = await createBackup(ctx, plan.backupTargets, ctx.scope);

  const removed: string[] = [];
  const prunedDirs = new Set<string>();

  for (const op of plan.ops) {
    if (op.action !== 'remove') continue;
    if (await removeFileIfExists(op.path)) removed.push(op.path);
    for (const dir of await removeEmptyDirsUpTo(path.dirname(op.path), ctx.home)) {
      prunedDirs.add(dir);
    }
    for (const dir of await removeEmptyDirsUpTo(path.dirname(op.path), ctx.projectRoot)) {
      prunedDirs.add(dir);
    }
  }

  const manifestPath = manifestFile(ctx);
  const manifestRemoved = await removeFileIfExists(manifestPath);
  // Clear VERITY MIND's own directories only while they are empty. Backups live
  // under the home directory and are deliberately kept after an uninstall.
  for (const dir of await removeEmptyDirsUpTo(path.dirname(manifestPath), ctx.projectRoot)) {
    prunedDirs.add(dir);
  }
  for (const dir of await removeEmptyDirsUpTo(path.dirname(manifestPath), ctx.home)) {
    prunedDirs.add(dir);
  }

  return {
    removed,
    kept: plan.ops.filter((op) => op.action === 'keep'),
    missing: plan.ops.filter((op) => op.action === 'missing'),
    backupId: backup?.id ?? null,
    backupRoot: backup?.root ?? null,
    prunedDirs: [...prunedDirs].sort(),
    manifestRemoved,
  };
}
