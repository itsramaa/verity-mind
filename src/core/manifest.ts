import path from 'node:path';
import { SchemaError } from './errors.js';
import { readTextIfExists, writeFileAtomic } from './fs-atomic.js';
import { manifestPath } from './paths.js';
import type { InstallContext, InstallScope } from './context.js';
import {
  MANIFEST_SCHEMA_VERSION,
  ManifestSchema,
  PRODUCT_NAME,
  type AdapterRecord,
  type ManagedFile,
  type Manifest,
} from './schema.js';

export { MANIFEST_SCHEMA_VERSION, PRODUCT_NAME };
export type { ManagedFile, Manifest };

export function manifestFile(ctx: InstallContext, scope: InstallScope = ctx.scope): string {
  return manifestPath(scope, ctx.home, ctx.projectRoot);
}

/** Parse and validate a manifest, reporting every issue with its exact path. */
export function parseManifest(raw: unknown, source: string): Manifest {
  const result = ManifestSchema.safeParse(raw);
  if (result.success) return result.data;

  const issues = result.error.issues
    .map((issue) => `  - ${issue.path.join('.') || '<root>'}: ${issue.message}`)
    .join('\n');
  throw new SchemaError(`${source} does not match manifest schema (expected schema_version ${MANIFEST_SCHEMA_VERSION}):\n${issues}`, {
    hint: 'Inspect the file, or remove it and re-run `verity-mind install`.',
  });
}

export async function loadManifest(file: string): Promise<Manifest | null> {
  const text = await readTextIfExists(file);
  if (text === null) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch (error) {
    throw new SchemaError(`${file} is not valid JSON.`, { cause: error });
  }
  return parseManifest(parsed, file);
}

export async function saveManifest(file: string, manifest: Manifest): Promise<void> {
  // Validating on the way out too: writing state that the next run cannot read
  // would turn a bug into a locked-out user.
  const validated = ManifestSchema.parse(manifest);
  await writeFileAtomic(file, `${JSON.stringify(validated, null, 2)}\n`);
}

export function emptyManifest(
  ctx: InstallContext,
  scope: InstallScope,
  adapters: readonly AdapterRecord[],
): Manifest {
  const now = new Date().toISOString();
  return {
    schema_version: MANIFEST_SCHEMA_VERSION,
    product: PRODUCT_NAME,
    product_version: ctx.productVersion,
    scope,
    installed_at: now,
    updated_at: now,
    adapters: [...adapters],
    managed_files: [],
    seeds: [],
    hook_entries: [],
    backups: [],
    integrations: {},
  };
}

/** True when the manifest claims ownership of `target`, for the given adapter. */
export function ownershipOf(
  manifest: Manifest | null,
  target: string,
  adapter?: string,
): { managed: boolean; record?: Manifest['managed_files'][number] } {
  if (!manifest) return { managed: false };
  const normalized = path.resolve(target);
  const record = manifest.managed_files.find(
    (entry) =>
      path.resolve(entry.path) === normalized && (adapter === undefined || entry.adapter === adapter),
  );
  return record ? { managed: true, record } : { managed: false };
}

/**
 * Remove manifest entries pointing at files that are no longer managed, so the
 * manifest never grows into a list of paths VERITY MIND does not actually own.
 */
export function pruneManagedFiles(manifest: Manifest, keep: ReadonlySet<string>): Manifest {
  const normalizedKeep = new Set([...keep].map((entry) => path.resolve(entry)));
  return {
    ...manifest,
    managed_files: manifest.managed_files.filter((entry) => normalizedKeep.has(path.resolve(entry.path))),
  };
}
