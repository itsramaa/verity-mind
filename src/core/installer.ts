import path from 'node:path';
import type { AgentAdapter } from '../adapters/index.js';
import { createBackup } from './backup.js';
import type { InstallContext, InstallScope } from './context.js';
import { VerityError } from './errors.js';
import { collectMarked, isPlainObject, mergeInto, type MergeOutcome } from './json-merge.js';
import { listRelativeFiles, readTextIfExists, writeFileAtomic } from './fs-atomic.js';
import { sha256File } from './hash.js';
import { manifestFile, ownershipOf, saveManifest, type ManagedFile, type Manifest } from './manifest.js';
import { COMPONENTS, requireComponentSource, type Component } from './registry.js';
import type { AdapterRecord, HookEntry } from './schema.js';

/**
 * Planning and applying file changes.
 *
 * The split matters: `buildInstallPlan` reads and decides but writes nothing, so
 * `--dry-run` and the confirmation prompt both show the truth. `applyInstallPlan`
 * is the only function in the installer that writes into an agent directory, and
 * it only does so for ops the plan already approved.
 */

export type OpAction =
  /** Target is absent; write it. */
  | 'create'
  /** We wrote it before, the user has not touched it, content changed; replace. */
  | 'update'
  /** Already byte-identical. This is what makes a re-run a no-op. */
  | 'skip'
  /** A seed that already exists. Project intelligence is user-owned; leave it. */
  | 'seed-skip'
  /** Something we will not overwrite. Reported, and not fatal. */
  | 'conflict';

export const OP_ACTIONS: readonly OpAction[] = ['create', 'update', 'skip', 'seed-skip', 'conflict'];

export interface PlannedOp {
  action: OpAction;
  componentId: string;
  adapterId: string;
  target: string;
  source?: string;
  existingSha: string | null;
  incomingSha?: string;
  reason: string;
}

export interface InstallPlan {
  scope: InstallScope;
  adapters: AgentAdapter[];
  ops: PlannedOp[];
  /** Hook entries to be merged into agent hooks files. Never overwrites. */
  hookMerges: HookMergeOp[];
  conflicts: PlannedOp[];
  counts: Record<OpAction, number>;
  /** Targets that will be replaced, and therefore need a backup first. */
  backupTargets: string[];
  /** True when at least one op changes something on disk. */
  mutates: boolean;
}

/**
 * A merge into an agent-owned hooks file.
 *
 * Only appended (or replaced, in place, when we own the entry). The result of
 * `mergeInto` is shown in the plan before anything is written, so the user sees
 * exactly what will land in their config.
 */
export interface HookMergeOp {
  componentId: string;
  adapterId: string;
  /** Absolute path of the hooks file to merge into. */
  file: string;
  /** The merged document to write (or `undefined` when the file is absent). */
  merged: unknown;
  /** Every marked entry present after the merge, with its path and id. */
  marked: Array<{ path: string; id: string }>;
  /** True when the merge produced a conflict and nothing will be written. */
  conflict: boolean;
  /** Paths of entries that are new or changed in this merge. */
  changed: string[];
  /** The merge outcome, for the plan preview. */
  outcome: MergeOutcome;
  /** A short human-facing reason, used in dry-run output. */
  reason: string;
}

export type ApplyResult = {
  written: string[];
  skipped: string[];
  conflicts: PlannedOp[];
  /** Hooks files that had entries merged into them. */
  hooksMerged: string[];
  /** Hook merges that were skipped because of a conflict. */
  hookConflicts: HookMergeOp[];
  backupId: string | null;
  backupRoot: string | null;
  manifest: Manifest;
  changed: boolean;
};

function zeroCounts(): Record<OpAction, number> {
  return { create: 0, update: 0, skip: 0, 'seed-skip': 0, conflict: 0 };
}

type EnumeratedFile = { source: string; target: string };

type Enumeration = {
  files: EnumeratedFile[];
  /** Set when the adapter has no location for this component kind. */
  unavailableReason?: string;
};

function targetDirectory(adapter: AgentAdapter, ctx: InstallContext, component: Component): string | null {
  const targets = adapter.targets(ctx, ctx.scope);
  switch (component.kind) {
    case 'skill':
      return targets.skillsDir;
    case 'rule':
      return targets.rulesDir;
    case 'command':
      return targets.commandsDir;
    case 'template':
      return targets.templatesDir;
    case 'hook':
      return targets.hooksFile === null ? null : path.dirname(targets.hooksFile);
  }
}

async function enumerate(
  ctx: InstallContext,
  adapter: AgentAdapter,
  component: Component,
): Promise<Enumeration> {
  const directory = targetDirectory(adapter, ctx, component);
  if (directory === null) {
    const scopeNote =
      component.kind === 'template' ? ' and project intelligence is only seeded in project scope' : '';
    return {
      files: [],
      unavailableReason: `${adapter.displayName} has no ${component.kind} location${scopeNote}`,
    };
  }

  const source = await requireComponentSource(ctx, component);

  if (component.layout === 'file') {
    // A file component contributes a single file directly inside the target
    // directory. The install name is the file's base name, not a subdirectory.
    const fileName = adapter.fileNameFor(component.kind, component.installName);
    return { files: [{ source, target: path.join(directory, fileName) }] };
  }

  // A tree component either nests under a named child of the target directory
  // (a skill) or fills the directory itself (the intelligence scaffold).
  const root = component.nests ? path.join(directory, component.installName) : directory;
  const relativeFiles = await listRelativeFiles(source);
  return {
    files: relativeFiles.map((relative) => {
      const parts = relative.split('/');
      return { source: path.join(source, ...parts), target: path.join(root, ...parts) };
    }),
  };
}

/** The decision table, in one place, so install and update cannot drift apart. */
async function decide(
  ctx: InstallContext,
  component: Component,
  adapterId: string,
  manifest: Manifest | null,
  file: EnumeratedFile,
  incomingSha: string,
): Promise<PlannedOp> {
  const existingSha = await sha256File(file.target);
  const base = {
    componentId: component.id,
    adapterId,
    target: file.target,
    source: file.source,
    existingSha,
    incomingSha,
  };

  if (existingSha === null) {
    return { ...base, action: 'create', reason: 'not present' };
  }
  if (existingSha === incomingSha) {
    return { ...base, action: 'skip', reason: 'already identical' };
  }

  const owned = ownershipOf(manifest, file.target, adapterId);

  if (component.ownership === 'seed') {
    if (ctx.force && owned.managed && owned.record?.sha256 === existingSha) {
      return { ...base, action: 'update', reason: 'seed refreshed because --force was given' };
    }
    return {
      ...base,
      action: 'seed-skip',
      reason: 'already present; project intelligence belongs to you, so it was left alone',
    };
  }

  if (owned.managed && owned.record?.sha256 === existingSha) {
    return { ...base, action: 'update', reason: 'installed by verity-mind and unmodified since' };
  }

  if (ctx.force) {
    return {
      ...base,
      action: 'update',
      reason: owned.managed
        ? 'modified since install; replaced because --force was given'
        : 'not installed by verity-mind; replaced because --force was given',
    };
  }

  return {
    ...base,
    action: 'conflict',
    reason: owned.managed
      ? 'modified since install, so it was not replaced'
      : 'already exists and was not installed by verity-mind',
  };
}

/**
 * Reduce the shipped hook patch to the live payload for one adapter.
 *
 * The patch file is a single asset shared by every adapter, but each agent
 * consumes hooks in its own schema. A per-adapter subtree under `__<adapterId>`
 * (e.g. `__trae`) wins when present; otherwise the Cursor-style `hooks` document
 * is used. Human-readable metadata (`__status`, `__note`) never leaves the
 * package, and one adapter's subtree is never written into another's config.
 */
function extractHookPatch(raw: unknown, adapterId: string): unknown {
  if (!isPlainObject(raw)) return raw ?? {};
  const perAdapter = raw[`__${adapterId}`];
  if (isPlainObject(perAdapter)) return perAdapter;
  if (isPlainObject(raw.hooks)) return { hooks: raw.hooks };
  return raw;
}

/**
 * Plan the merge of a hook patch into an adapter's hooks file.
 *
 * This never rewrites a foreign config: it reads the current file (or treats an
 * absent file as empty), runs `mergeInto` on our marked entries, and records the
 * outcome. A conflict means the merge cannot be expressed without dropping
 * something the user owns, in which case nothing is written.
 */
async function buildHookMerge(
  ctx: InstallContext,
  adapter: AgentAdapter,
  component: Component,
): Promise<HookMergeOp | null> {
  const hooksFile = adapter.targets(ctx, ctx.scope).hooksFile;
  const base = { componentId: component.id, adapterId: adapter.id };

  if (hooksFile === null) {
    ctx.logger.debug(`${component.id} / ${adapter.id}: no hooks file, hook entries skipped.`);
    return null;
  }

  const source = await requireComponentSource(ctx, component);
  const patchText = await readTextIfExists(source);
  if (patchText === null) {
    throw new VerityError('ASSET_UNREADABLE', `Packaged hook patch ${source} could not be read.`, {
      hint: 'Reinstall verity-mind, then retry.',
    });
  }
  let patch: unknown;
  try {
    patch = JSON.parse(patchText);
  } catch (error) {
    throw new VerityError('ASSET_INVALID', `Packaged hook patch ${source} is not valid JSON.`, {
      cause: error,
    });
  }
  const livePatch = extractHookPatch(patch, adapter.id);

  const existingText = await readTextIfExists(hooksFile);
  let existing: unknown;
  if (existingText === null) {
    existing = undefined; // no file yet -> create it from the patch
  } else {
    try {
      existing = JSON.parse(existingText);
    } catch {
      existing = {}; // not JSON: never clobber; treat as empty and append our tree
    }
  }

  const outcome = mergeInto(existing, livePatch, '');
  const merged = outcome.value;
  const marked = collectMarked(merged).filter((entry) => entry.id !== undefined).map((entry) => ({
    path: entry.path,
    id: entry.id as string,
  }));

  const conflict = outcome.conflicts.length > 0;
  const changed = [...outcome.added, ...outcome.updated];

  return {
    ...base,
    file: hooksFile,
    merged,
    marked,
    conflict,
    changed,
    outcome,
    reason: conflict
      ? `merging into ${hooksFile} hit a conflict; nothing was changed.`
      : changed.length > 0
        ? `will add ${changed.length} hook entry(ies) to ${hooksFile}.`
        : `${hooksFile} already carries these hook entries; no change.`,
  };
}

export async function buildInstallPlan(
  ctx: InstallContext,
  adapters: readonly AgentAdapter[],
  manifest: Manifest | null,
  components: readonly Component[] = COMPONENTS,
): Promise<InstallPlan> {
  const ops: PlannedOp[] = [];
  const hookMerges: HookMergeOp[] = [];

  for (const adapter of adapters) {
    for (const component of components) {
      if (component.kind === 'hook') {
        const merge = await buildHookMerge(ctx, adapter, component);
        if (merge !== null) hookMerges.push(merge);
        continue;
      }

      const enumeration = await enumerate(ctx, adapter, component);
      if (enumeration.unavailableReason !== undefined) {
        ctx.logger.debug(`${component.id} / ${adapter.id}: ${enumeration.unavailableReason}`);
        continue;
      }

      for (const file of enumeration.files) {
        const incomingSha = await sha256File(file.source);
        if (incomingSha === null) {
          throw new VerityError('ASSET_UNREADABLE', `Packaged file ${file.source} could not be read.`, {
            hint: 'The package installation looks incomplete. Reinstall verity-mind, then retry.',
          });
        }
        ops.push(await decide(ctx, component, adapter.id, manifest, file, incomingSha));
      }
    }
  }

  const counts = zeroCounts();
  for (const op of ops) counts[op.action] += 1;

  const backupTargets = [
    ...new Set(
      ops
        .filter((op) => op.action === 'update' && op.existingSha !== null)
        .map((op) => op.target),
    ),
  ].sort();
  // Hooks are backed up too, because a merge rewrites a shared file.
  for (const merge of hookMerges) {
    if (!merge.conflict && merge.changed.length > 0) backupTargets.push(merge.file);
  }
  const uniqueBackupTargets = [...new Set(backupTargets)].sort();

  return {
    scope: ctx.scope,
    adapters: [...adapters],
    ops,
    hookMerges,
    conflicts: ops.filter((op) => op.action === 'conflict'),
    counts,
    backupTargets: uniqueBackupTargets,
    mutates:
      ops.some((op) => op.action === 'create' || op.action === 'update') ||
      hookMerges.some((merge) => !merge.conflict && merge.changed.length > 0),
  };
}

/**
 * Execute an approved plan.
 *
 * Order is deliberate: back up, then write, then record. A crash between writing
 * and recording leaves files on disk that `doctor` reports as untracked, which
 * is recoverable; the reverse order would leave a manifest claiming files that
 * were never written.
 */
export async function applyInstallPlan(
  ctx: InstallContext,
  plan: InstallPlan,
  manifest: Manifest,
  adapterRecords: readonly AdapterRecord[],
  /** Persist the manifest even when nothing was written (e.g. after a migration). */
  forceSave = true,
): Promise<ApplyResult> {
  const written: string[] = [];
  const skipped: string[] = [];
  const hooksMerged: string[] = [];
  const hookConflicts: HookMergeOp[] = [];

  const backup = await createBackup(ctx, plan.backupTargets, plan.scope);

  for (const op of plan.ops) {
    if (op.action === 'create' || op.action === 'update') {
      if (op.source === undefined) {
        throw new VerityError('PLAN_INVALID', `Plan entry for ${op.target} has no source file.`);
      }
      const contents = await readTextIfExists(op.source);
      if (contents === null) {
        throw new VerityError('ASSET_UNREADABLE', `Packaged file ${op.source} disappeared during install.`, {
          hint: 'Reinstall verity-mind, then retry.',
        });
      }
      await writeFileAtomic(op.target, contents);
      written.push(op.target);
      continue;
    }
    skipped.push(op.target);
  }

  for (const merge of plan.hookMerges) {
    if (merge.conflict) {
      hookConflicts.push(merge);
      continue;
    }
    if (merge.changed.length === 0) continue; // already present, nothing to do
    await writeFileAtomic(merge.file, `${JSON.stringify(merge.merged, null, 2)}\n`);
    hooksMerged.push(merge.file);
  }

  const next = recordOwnership(manifest, plan, adapterRecords, ctx, backup?.id ?? null);

  const changed = written.length > 0 || hooksMerged.length > 0;
  if (changed || forceSave) {
    await saveManifest(manifestFile(ctx, plan.scope), next);
  }

  return {
    written,
    skipped,
    conflicts: plan.conflicts,
    hooksMerged,
    hookConflicts,
    backupId: backup?.id ?? null,
    backupRoot: backup?.root ?? null,
    manifest: next,
    changed,
  };
}

/**
 * Fold this run's results into the manifest.
 *
 * Entries for targets this run did not look at are carried over rather than
 * dropped: running `update --agent generic` must not make `uninstall` forget
 * about the Cursor files installed earlier.
 */
export function recordOwnership(
  previous: Manifest,
  plan: InstallPlan,
  adapterRecords: readonly AdapterRecord[],
  ctx: InstallContext,
  backupId: string | null,
): Manifest {
  const now = new Date().toISOString();
  const componentById = new Map(COMPONENTS.map((component) => [component.id, component]));

  const managed = new Map<string, ManagedFile>(
    previous.managed_files.map((record) => [path.resolve(record.path), record]),
  );
  const seeds = new Map<string, ManagedFile>(
    previous.seeds.map((record) => [path.resolve(record.path), record]),
  );

  for (const op of plan.ops) {
    if (op.action !== 'create' && op.action !== 'update') continue;
    const component = componentById.get(op.componentId);
    if (component === undefined) continue;

    const record: ManagedFile = {
      path: op.target,
      component: op.componentId,
      adapter: op.adapterId,
      sha256: op.incomingSha ?? '',
      installed_at: now,
      product_version: ctx.productVersion,
    };
    if (component.ownership === 'seed') {
      seeds.set(path.resolve(op.target), record);
    } else {
      managed.set(path.resolve(op.target), record);
    }
  }

  const changed = plan.ops.some((op) => op.action === 'create' || op.action === 'update');

  const hookEntries = new Map<string, HookEntry>(
    previous.hook_entries.map((entry) => [`${entry.file}::${entry.id}`, entry]),
  );
  for (const merge of plan.hookMerges) {
    if (merge.conflict) continue; // a conflicted merge wrote nothing; keep what was there
    for (const marked of merge.marked) {
      hookEntries.set(`${merge.file}::${marked.id}`, {
        file: merge.file,
        where: marked.path,
        id: marked.id,
      });
    }
  }

  return {
    ...previous,
    product_version: ctx.productVersion,
    updated_at: changed ? now : previous.updated_at,
    adapters: mergeAdapterRecords(previous.adapters, adapterRecords),
    managed_files: [...managed.values()].sort((a, b) => compare(a.path, b.path)),
    seeds: [...seeds.values()].sort((a, b) => compare(a.path, b.path)),
    hook_entries: [...hookEntries.values()].sort(
      (a, b) => compare(a.file, b.file) || compare(a.id, b.id),
    ),
    backups: backupId === null || previous.backups.includes(backupId)
      ? previous.backups
      : [...previous.backups, backupId],
  };
}

function compare(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function mergeAdapterRecords(
  previous: readonly AdapterRecord[],
  next: readonly AdapterRecord[],
): AdapterRecord[] {
  const byId = new Map(previous.map((record) => [record.id, record]));
  for (const record of next) byId.set(record.id, record);
  return [...byId.values()].sort((a, b) => compare(a.id, b.id));
}

