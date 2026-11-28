import { sha256File } from './hash.js';
import type { Manifest } from './schema.js';

/**
 * Read-only status. This is the "what did we install, and is it still true"
 * view. It hashes nothing it does not own and writes nothing at all.
 */

export type StatusReport = {
  productVersion: string;
  scope: string;
  installedAt: string;
  updatedAt: string;
  adapters: Manifest['adapters'];
  integrations: Array<{ name: string; managed: boolean; detected: boolean; detail?: string }>;
  managedFiles: number;
  seedFiles: number;
  /** Installed files whose bytes no longer match what VERITY MIND wrote. */
  modified: string[];
  /** Install-recorded files that are no longer on disk. */
  missing: string[];
  backups: string[];
};

export async function buildStatus(manifest: Manifest): Promise<StatusReport> {
  const modified: string[] = [];
  const missing: string[] = [];

  for (const record of [...manifest.managed_files, ...manifest.seeds]) {
    const current = await sha256File(record.path);
    if (current === null) missing.push(record.path);
    else if (current !== record.sha256) modified.push(record.path);
  }

  return {
    productVersion: manifest.product_version,
    scope: manifest.scope,
    installedAt: manifest.installed_at,
    updatedAt: manifest.updated_at,
    adapters: manifest.adapters,
    integrations: Object.entries(manifest.integrations).map(([name, record]) => ({
      name,
      managed: record.managed,
      detected: record.detected,
      ...(record.detail === undefined ? {} : { detail: record.detail }),
    })),
    managedFiles: manifest.managed_files.length,
    seedFiles: manifest.seeds.length,
    modified,
    missing,
    backups: manifest.backups,
  };
}
