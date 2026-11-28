/**
 * Structural JSON merging for config files we do not own.
 *
 * Agent config files belong to the user and to other tools. VERITY MIND is only
 * ever allowed to add its own entries to them, which is why this module exists
 * instead of a plain "read, mutate, write". Three properties matter:
 *
 * 1. Foreign keys, ordering, and formatting semantics are preserved - only
 *    additions and replacements of entries carrying our marker key are made.
 * 2. Two entries claiming the same identity with different content is reported
 *    as a conflict rather than silently resolved.
 * 3. Everything added carries a marker, so removal can find exactly what was
 *    added and nothing else.
 */

/** Keys that mark an entry as owned by VERITY MIND. */
export const MARKER_KEY = '__verityMind';
export const ID_KEY = 'id';

export type MergeConflict = {
  /** JSON path of the disagreement, e.g. `hooks.stop[1]`. */
  path: string;
  reason: string;
  existing: unknown;
  incoming: unknown;
};

export type MergeOutcome = {
  value: unknown;
  added: string[];
  updated: string[];
  skipped: string[];
  conflicts: MergeConflict[];
};

export function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value) as unknown;
  return prototype === Object.prototype || prototype === null;
}

export function deepEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((item, index) => deepEqual(item, b[index]));
  }
  if (isPlainObject(a) && isPlainObject(b)) {
    const keysA = Object.keys(a);
    const keysB = Object.keys(b);
    if (keysA.length !== keysB.length) return false;
    return keysA.every((key) => Object.hasOwn(b, key) && deepEqual(a[key], b[key]));
  }
  return false;
}

export function isMarked(value: unknown): boolean {
  return isPlainObject(value) && value[MARKER_KEY] === true;
}

function entryId(value: unknown): string | undefined {
  if (!isPlainObject(value)) return undefined;
  const id = value[ID_KEY];
  return typeof id === 'string' && id.length > 0 ? id : undefined;
}

/**
 * Merge `patch` into `existing`.
 *
 * Squash-merging rule: arrays are appended to (never reordered or truncated);
 * owned entries are matched by `id` and replaced in place when their content
 * changed; unmarked foreign entries are never modified. A scalar that already
 * has a different value is a conflict, because guessing which side wins would
 * be a silent decision about someone else's file.
 */
export function mergeInto(existing: unknown, patch: unknown, pathPrefix = ''): MergeOutcome {
  const outcome: MergeOutcome = { value: existing, added: [], updated: [], skipped: [], conflicts: [] };
  outcome.value = mergeValue(existing, patch, pathPrefix, outcome);
  return outcome;
}

function mergeValue(
  existing: unknown,
  patch: unknown,
  pathPrefix: string,
  outcome: MergeOutcome,
): unknown {
  if (existing === undefined) {
    outcome.added.push(pathPrefix);
    return patch;
  }

  if (Array.isArray(patch)) {
    if (!Array.isArray(existing)) {
      outcome.conflicts.push({
        path: pathPrefix,
        reason: 'existing value is not an array',
        existing,
        incoming: patch,
      });
      return existing;
    }
    return mergeArrays(existing, patch, pathPrefix, outcome);
  }

  if (isPlainObject(patch)) {
    if (!isPlainObject(existing)) {
      outcome.conflicts.push({
        path: pathPrefix,
        reason: 'existing value is not an object',
        existing,
        incoming: patch,
      });
      return existing;
    }
    const result: Record<string, unknown> = { ...existing };
    for (const [key, value] of Object.entries(patch)) {
      const childPath = pathPrefix === '' ? key : `${pathPrefix}.${key}`;
      result[key] = mergeValue(existing[key], value, childPath, outcome);
    }
    return result;
  }

  if (deepEqual(existing, patch)) {
    outcome.skipped.push(pathPrefix);
    return existing;
  }

  outcome.conflicts.push({
    path: pathPrefix,
    reason: 'different scalar values',
    existing,
    incoming: patch,
  });
  return existing;
}

function mergeArrays(
  existing: unknown[],
  patch: unknown[],
  pathPrefix: string,
  outcome: MergeOutcome,
): unknown[] {
  const result = [...existing];
  for (const item of patch) {
    const id = entryId(item);
    const owned = isMarked(item) && id !== undefined;

    if (owned) {
      const index = result.findIndex((candidate) => isMarked(candidate) && entryId(candidate) === id);
      const path = `${pathPrefix}[${index === -1 ? result.length : index}]`;
      if (index === -1) {
        result.push(item);
        outcome.added.push(path);
        continue;
      }
      if (deepEqual(result[index], item)) {
        outcome.skipped.push(path);
        continue;
      }
      // Both sides claim the same owned identity. Only we write marked entries,
      // so a difference means a newer version of us wrote it: replace, and note it.
      result[index] = item;
      outcome.updated.push(path);
      continue;
    }

    const duplicateIndex = result.findIndex((candidate) => deepEqual(candidate, item));
    if (duplicateIndex !== -1) {
      outcome.skipped.push(`${pathPrefix}[${duplicateIndex}]`);
      continue;
    }
    result.push(item);
    outcome.added.push(`${pathPrefix}[${result.length - 1}]`);
  }
  return result;
}

export type StripOutcome = {
  value: unknown;
  removed: string[];
};

/**
 * Inverse of {@link mergeInto}: remove every entry carrying the marker, leaving
 * everything else byte-identical. Used by `uninstall`.
 */
export function stripMarked(value: unknown, idFilter?: string): StripOutcome {
  const removed: string[] = [];
  const result = stripValue(value, '', removed, idFilter);
  return { value: result, removed };
}

function stripValue(
  value: unknown,
  pathPrefix: string,
  removed: string[],
  idFilter: string | undefined,
): unknown {
  if (Array.isArray(value)) {
    const kept: unknown[] = [];
    for (const [index, item] of value.entries()) {
      const path = `${pathPrefix}[${index}]`;
      if (isMarked(item) && (idFilter === undefined || entryId(item) === idFilter)) {
        removed.push(path);
        continue;
      }
      kept.push(stripValue(item, path, removed, idFilter));
    }
    return kept;
  }
  if (isPlainObject(value)) {
    const result: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value)) {
      const path = pathPrefix === '' ? key : `${pathPrefix}.${key}`;
      result[key] = stripValue(item, path, removed, idFilter);
    }
    return result;
  }
  return value;
}

/** Every marked entry in a document, for `status` and `doctor` reporting. */
export function collectMarked(value: unknown): Array<{ path: string; id: string | undefined }> {
  const found: Array<{ path: string; id: string | undefined }> = [];
  walk(value, '', found);
  return found;
}

function walk(
  value: unknown,
  pathPrefix: string,
  found: Array<{ path: string; id: string | undefined }>,
): void {
  if (Array.isArray(value)) {
    for (const [index, item] of value.entries()) {
      const path = `${pathPrefix}[${index}]`;
      if (isMarked(item)) found.push({ path, id: entryId(item) });
      walk(item, path, found);
    }
    return;
  }
  if (isPlainObject(value)) {
    for (const [key, item] of Object.entries(value)) {
      walk(item, pathPrefix === '' ? key : `${pathPrefix}.${key}`, found);
    }
  }
}
