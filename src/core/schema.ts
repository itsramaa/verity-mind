import { z } from 'zod';

/**
 * Versioned schemas for everything VERITY MIND writes.
 *
 * `zod` is the single source of truth: the same definition produces TypeScript
 * types at compile time, runtime validation at load time, and the JSON Schemas
 * shipped in `assets/schemas` for anything outside this codebase (agents, other
 * tools) that needs to check the files without importing Node code.
 *
 * Every schema is `looseObject`: unknown keys are preserved rather than
 * stripped, so a manifest written by a newer version survives a round-trip
 * through an older one instead of silently losing information.
 */

export const MANIFEST_SCHEMA_VERSION = 1;

export const PRODUCT_NAME = 'verity-mind';

export const InstallScopeSchema = z.enum(['global', 'project']);

export const AdapterRecordSchema = z.looseObject({
  id: z.string().min(1),
  detected: z.boolean(),
  supported: z.boolean(),
  /** Concrete paths or env vars that made the adapter look present. */
  evidence: z.array(z.string()),
  note: z.string().optional(),
});

export const ManagedFileSchema = z.looseObject({
  /** Absolute path of the file VERITY MIND installed. */
  path: z.string().min(1),
  component: z.string().min(1),
  adapter: z.string().min(1),
  /** SHA-256 of the bytes we wrote; the baseline for "user modified this". */
  sha256: z.string().length(64),
  installed_at: z.string().min(1),
  product_version: z.string().min(1),
  /** What kind of file, for agent-configuration files managed by `init`. */
  type: z.enum(['skill', 'rule', 'template', 'hook', 'instructions', 'ignore', 'config']).optional(),
  /** Who owns the file now (PRD extension §6). */
  ownership: z.enum(['verity-mind', 'shared', 'user']).optional(),
});

/**
 * A file we created once and then handed over to the user (project
 * intelligence templates). Recorded so `uninstall` can offer to remove it while
 * still never touching a file the user has since edited.
 */
export const SeedFileSchema = ManagedFileSchema;

export const HookEntrySchema = z.looseObject({
  file: z.string().min(1),
  /** JSON path inside `file`, e.g. `hooks.stop[2]`. */
  where: z.string().min(1),
  id: z.string().min(1),
});

export const IntegrationRecordSchema = z.looseObject({
  managed: z.boolean(),
  detected: z.boolean(),
  detail: z.string().optional(),
});

export const ManifestSchema = z.looseObject({
  schema_version: z.number().int().positive(),
  product: z.literal(PRODUCT_NAME),
  product_version: z.string().min(1),
  scope: InstallScopeSchema,
  installed_at: z.string().min(1),
  updated_at: z.string().min(1),
  adapters: z.array(AdapterRecordSchema),
  managed_files: z.array(ManagedFileSchema),
  seeds: z.array(SeedFileSchema),
  hook_entries: z.array(HookEntrySchema),
  /** Ids of backups taken by this install, newest last. */
  backups: z.array(z.string()),
  integrations: z.record(z.string(), IntegrationRecordSchema),
});

export type Manifest = z.infer<typeof ManifestSchema>;
export type ManagedFile = z.infer<typeof ManagedFileSchema>;
export type AdapterRecord = z.infer<typeof AdapterRecordSchema>;
export type HookEntry = z.infer<typeof HookEntrySchema>;
export type IntegrationRecord = z.infer<typeof IntegrationRecordSchema>;

export const BackupFileSchema = z.looseObject({
  /** Absolute path the copy was taken from. */
  target: z.string().min(1),
  /** Path of the copy, relative to the backup directory, with `/` separators. */
  stored: z.string().min(1),
  sha256: z.string(),
});

export const BackupIndexSchema = z.looseObject({
  schema_version: z.number().int().positive(),
  id: z.string().min(1),
  created_at: z.string().min(1),
  product_version: z.string().min(1),
  scope: InstallScopeSchema,
  files: z.array(BackupFileSchema),
});

export type BackupIndex = z.infer<typeof BackupIndexSchema>;

/** Project intelligence config files seeded from `templates/.engineering`. */
export const EngineeringConfigSchema = z.looseObject({
  version: z.number().int().positive(),
  /**
   * Every fact in a generated intelligence file carries a confidence status, so
   * a seeded placeholder is `unknown` rather than an invented value.
   */
  status: z.enum(['confirmed', 'discovered', 'inferred', 'unknown', 'stale']),
});

export type EngineeringConfig = z.infer<typeof EngineeringConfigSchema>;
