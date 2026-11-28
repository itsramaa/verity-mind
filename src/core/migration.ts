import { InconsistentStateError } from './errors.js';
import { MANIFEST_SCHEMA_VERSION, type Manifest } from './schema.js';

/**
 * Manifest migrations.
 *
 * A migration is a pure function from the on-disk shape of one schema version to
 * the next. `update` runs the chain before planning, so a manifest written by an
 * older release is upgraded in memory and then rewritten in the current shape.
 *
 * v0.1 ships exactly one schema version and therefore an empty list. The
 * machinery exists now because retrofitting migrations after users have data is
 * the failure mode the PRD calls out under "update merusak knowledge"; adding an
 * entry later is cheap, recovering without one is not.
 */

export interface ManifestMigration {
  from: number;
  to: number;
  describe: string;
  apply: (manifest: Record<string, unknown>) => Record<string, unknown>;
}

export const MANIFEST_MIGRATIONS: readonly ManifestMigration[] = [];

export type MigrationOutcome = {
  manifest: Manifest;
  applied: ManifestMigration[];
};

export function pendingMigrations(version: number): ManifestMigration[] {
  const pending: ManifestMigration[] = [];
  let current = version;
  while (current < MANIFEST_SCHEMA_VERSION) {
    const next = MANIFEST_MIGRATIONS.find((migration) => migration.from === current);
    if (next === undefined) {
      throw new InconsistentStateError(
        `No migration path from manifest schema ${current} to ${MANIFEST_SCHEMA_VERSION}.`,
        'This manifest was written by a newer VERITY MIND, or by a build with a missing migration. Reinstall the matching version.',
      );
    }
    pending.push(next);
    current = next.to;
  }
  return pending;
}

export function migrateManifest(
  manifest: Manifest,
  onApply?: (migration: ManifestMigration) => void,
): MigrationOutcome {
  if (manifest.schema_version > MANIFEST_SCHEMA_VERSION) {
    throw new InconsistentStateError(
      `Manifest schema ${manifest.schema_version} is newer than this build understands (${MANIFEST_SCHEMA_VERSION}).`,
      'Upgrade verity-mind with `npx verity-mind@latest update` instead of running an older copy.',
    );
  }

  let mutable: Manifest = manifest;
  const applied: ManifestMigration[] = [];
  for (const migration of pendingMigrations(manifest.schema_version)) {
    const upgraded = migration.apply(mutable as unknown as Record<string, unknown>);
    mutable = { ...(upgraded as unknown as Manifest), schema_version: migration.to };
    applied.push(migration);
    onApply?.(migration);
  }

  return { manifest: mutable, applied };
}

export { MANIFEST_SCHEMA_VERSION };
