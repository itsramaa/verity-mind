import path from 'node:path';
import YAML from 'yaml';
import type { InstallContext } from '../core/context.js';
import { VerityError } from '../core/errors.js';
import { listRelativeFiles, readTextIfExists } from '../core/fs-atomic.js';
import { componentSourcePath, findComponent, resolvePackageRoot } from '../core/registry.js';

/**
 * The knowledge-base file lifecycle policy, machine-readable.
 *
 * One source of truth for what the create/read/update/delete contract is for
 * each class of files under `.verity-mind/`. `update` consumes it to decide how
 * to refresh, merge, and mark-stale each class; `doctor` checks it; tests use it
 * to prove every shipped template file is accounted for exactly once.
 *
 * The policy file ships with the skill (an asset, not part of the seeded
 * knowledge base): it governs how the knowledge base is managed, which is a
 * tooling concern, not project knowledge.
 */

export type LifecycleCreate = 'seed' | 'owned';

export interface LifecycleFileClass {
  /** Stable id, e.g. `config-scanners`, `architecture`. */
  id: string;
  /**
   * Paths relative to `.verity-mind/`. A trailing `/` means a directory class
   * that covers everything beneath it; a bare name means an exact file match.
   */
  paths: string[];
  /** The component that seeds this class on install. */
  componentId: string;
  /** create: `seed` (once, then user-owned) or `owned` (kept in sync). */
  create: LifecycleCreate;
  /** R: commands/scripts that read this class. */
  readers: string[];
  /** U: how this class is refreshed on `update` and what triggers it. */
  update: string;
  /** D: whether VERITY MIND may remove this class. */
  delete: string;
}

export interface LifecyclePolicy {
  version: number;
  fileClasses: LifecycleFileClass[];
  /** Applied to any file not covered by a listed class. */
  default?: { create: LifecycleCreate; delete: string };
}

export interface CoverageReport {
  /** Shipped template files that no class claims. */
  uncovered: string[];
  /** Shipped template files claimed by more than one class. */
  overlaps: string[];
}

/** Absolute path of the shipped lifecycle policy file. */
export function lifecyclePolicyPath(ctx: InstallContext): string {
  return path.join(resolvePackageRoot(ctx), 'assets', 'skills', 'verity-mind', 'lifecycle.yml');
}

/**
 * Load and validate the lifecycle policy.
 *
 * A policy that is not a versioned object with a file-class list is a hard error:
 * the engine must not run on a policy it cannot trust.
 */
export async function loadLifecyclePolicy(ctx: InstallContext): Promise<LifecyclePolicy> {
  const source = lifecyclePolicyPath(ctx);
  const text = await readTextIfExists(source);
  if (text === null) {
    throw new VerityError(
      'ASSET_MISSING',
      `Lifecycle policy not found at ${source}.`,
      { hint: 'The package installation looks incomplete. Reinstall verity-mind, then retry.' },
    );
  }

  let parsed: unknown;
  try {
    parsed = YAML.parse(text);
  } catch (error) {
    throw new VerityError(
      'ASSET_INVALID',
      `Lifecycle policy ${source} is not valid YAML.`,
      { cause: error, hint: 'Reinstall verity-mind, then retry.' },
    );
  }

  const policy = parsePolicy(parsed);
  return policy;
}

function parsePolicy(parsed: unknown): LifecyclePolicy {
  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new VerityError('ASSET_INVALID', 'Lifecycle policy must be a mapping with version and fileClasses.');
  }
  const candidate = parsed as Record<string, unknown>;
  if (typeof candidate.version !== 'number') {
    throw new VerityError('ASSET_INVALID', 'Lifecycle policy is missing a numeric version.');
  }
  if (!Array.isArray(candidate.fileClasses)) {
    throw new VerityError('ASSET_INVALID', 'Lifecycle policy is missing a fileClasses list.');
  }

  const fileClasses = (candidate.fileClasses as unknown[]).map((entry, index) => parseFileClass(entry, index));
  const policy: LifecyclePolicy = {
    version: candidate.version,
    fileClasses,
  };
  if (candidate.default !== undefined) policy.default = parseDefault(candidate.default, policy);
  return policy;
}

function parseFileClass(entry: unknown, index: number): LifecycleFileClass {
  if (entry === null || typeof entry !== 'object' || Array.isArray(entry)) {
    throw new VerityError('ASSET_INVALID', `fileClasses[${index}] is not a mapping.`);
  }
  const record = entry as Record<string, unknown>;
  if (typeof record.id !== 'string' || record.id === '') {
    throw new VerityError('ASSET_INVALID', `fileClasses[${index}] is missing an id.`);
  }
  if (!Array.isArray(record.paths)) {
    throw new VerityError('ASSET_INVALID', `fileClasses[${index}] is missing a paths list.`);
  }
  const create = record.create;
  if (create !== 'seed' && create !== 'owned') {
    throw new VerityError('ASSET_INVALID', `fileClasses[${index}].create must be seed or owned.`);
  }
  return {
    id: record.id,
    paths: (record.paths as unknown[]).map((value) => String(value)),
    componentId: typeof record.componentId === 'string' ? record.componentId : '',
    create,
    readers: Array.isArray(record.readers) ? (record.readers as unknown[]).map((value) => String(value)) : [],
    update: typeof record.update === 'string' ? record.update : '',
    delete: typeof record.delete === 'string' ? record.delete : '',
  };
}

function parseDefault(entry: unknown, policy: LifecyclePolicy): { create: LifecycleCreate; delete: string } {
  if (entry === null || typeof entry !== 'object' || Array.isArray(entry)) {
    throw new VerityError('ASSET_INVALID', 'default must be a mapping.');
  }
  const record = entry as Record<string, unknown>;
  const create = record.create;
  if (create !== 'seed' && create !== 'owned') {
    throw new VerityError('ASSET_INVALID', 'default.create must be seed or owned.');
  }
  return { create, delete: typeof record.delete === 'string' ? record.delete : policy.fileClasses[0]?.delete ?? '' };
}

/** Does a path relative to `.verity-mind/` belong to this class? */
export function matchesPath(relativePath: string, pattern: string): boolean {
  const normalized = relativePath.replace(/\\/g, '/');
  if (pattern.endsWith('/')) return normalized.startsWith(pattern);
  return normalized === pattern;
}

/** The class that claims a path relative to `.verity-mind/`, or undefined. */
export function classForPath(policy: LifecyclePolicy, relativePath: string): LifecycleFileClass | undefined {
  for (const fileClass of policy.fileClasses) {
    if (fileClass.paths.some((pattern) => matchesPath(relativePath, pattern))) return fileClass;
  }
  return undefined;
}

/**
 * Prove that every shipped template file is claimed by exactly one class.
 *
 * This is the check that the policy is not "a lie": a file the engine knows how
 * to manage, and a file no class covers, are both surfaced here.
 */
export async function validateLifecycleCoverage(ctx: InstallContext): Promise<CoverageReport> {
  const policy = await loadLifecyclePolicy(ctx);
  const component = findComponent('template:engineering');
  if (component === undefined) {
    throw new VerityError('ASSET_MISSING', 'The template:engineering component is not registered.');
  }
  const source = componentSourcePath(ctx, component);
  const files = await listRelativeFiles(source);

  const claims = new Map<string, string[]>();
  for (const relative of files) {
    const normalized = relative.replace(/\\/g, '/');
    const owners = policy.fileClasses
      .filter((fileClass) => fileClass.paths.some((pattern) => matchesPath(normalized, pattern)))
      .map((fileClass) => fileClass.id);
    claims.set(normalized, owners);
  }

  const uncovered = [...claims.entries()].filter(([, owners]) => owners.length === 0).map(([file]) => file);
  const overlaps = [...claims.entries()].filter(([, owners]) => owners.length > 1).map(([file]) => file);
  return { uncovered, overlaps };
}
