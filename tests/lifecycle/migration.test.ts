import { describe, expect, it } from 'vitest';
import { createContext, silentLogger } from '../../src/core/context.js';
import { emptyManifest } from '../../src/core/manifest.js';
import { InconsistentStateError } from '../../src/core/errors.js';
import { migrateManifest, pendingMigrations } from '../../src/core/migration.js';
import { MANIFEST_SCHEMA_VERSION, type Manifest } from '../../src/core/schema.js';

function manifest(version: number): Manifest {
  const ctx = createContext({ home: '/h', projectRoot: '/p', logger: silentLogger(), productVersion: '0.1.0' });
  const base = emptyManifest(ctx, 'global', []);
  return { ...base, schema_version: version };
}

describe('manifest migrations', () => {
  it('applies nothing when already at the current version', () => {
    expect(pendingMigrations(MANIFEST_SCHEMA_VERSION)).toEqual([]);
    const original = manifest(MANIFEST_SCHEMA_VERSION);
    const { manifest: result, applied } = migrateManifest(original);
    expect(result).toBe(original); // no work was done, same object
    expect(applied).toHaveLength(0);
  });

  it('refuses a manifest written by a newer version', () => {
    const fresh = manifest(MANIFEST_SCHEMA_VERSION);
    expect(() => migrateManifest({ ...fresh, schema_version: MANIFEST_SCHEMA_VERSION + 1 })).toThrow(InconsistentStateError);
  });

  it('a fresh manifest is schema version 1', () => {
    expect(manifest(MANIFEST_SCHEMA_VERSION).schema_version).toBe(MANIFEST_SCHEMA_VERSION);
  });
});
