import { z } from 'zod';
import type { InstallContext } from './context.js';
import { SchemaError } from './errors.js';
import { readTextIfExists, writeFileAtomic } from './fs-atomic.js';
import { runtimeDir } from './paths.js';

/**
 * VERITY MIND's own preferences, kept separately from the ownership manifest.
 *
 * The manifest answers "what did we install"; this file answers "how should we
 * behave" - how many backups to keep, for instance. Keeping them apart means a
 * corrupt preference never costs the record of what owns which file.
 */

export const ConfigSchema = z.looseObject({
  schema_version: z.number().int().positive(),
  /** How many backup directories to keep per machine. */
  backup_retention: z.number().int().min(0).max(100),
  /**
   * Agent-configuration management preferences (PRD extension §2). Stored as a
   * loose object; the full default shape lives in `configuration/modes.ts` so
   * this module does not depend on it.
   */
  configuration_management: z.looseObject({
    mode: z.enum(['auto', 'manual', 'off']),
  }).optional(),
});

export type VerityConfig = z.infer<typeof ConfigSchema>;

export const DEFAULT_CONFIG: VerityConfig = {
  schema_version: 1,
  backup_retention: 5,
};

export function configFile(home: string): string {
  return `${runtimeDir(home)}/config.json`;
}

export async function loadConfig(ctx: InstallContext): Promise<VerityConfig> {
  const file = configFile(ctx.home);
  const text = await readTextIfExists(file);
  if (text === null) return { ...DEFAULT_CONFIG };
  try {
    return ConfigSchema.parse(JSON.parse(text));
  } catch (error) {
    throw new SchemaError(`${file} is not a valid VERITY MIND config file.`, {
      cause: error,
      hint: 'Delete the file to fall back to defaults, or fix the reported field.',
    });
  }
}

export async function saveConfig(ctx: InstallContext, config: VerityConfig): Promise<void> {
  await writeFileAtomic(configFile(ctx.home), `${JSON.stringify(ConfigSchema.parse(config), null, 2)}\n`);
}
