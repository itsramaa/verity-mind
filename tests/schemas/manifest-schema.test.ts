import { describe, expect, it } from 'vitest';
import { parseManifest, emptyManifest } from '../../src/core/manifest.js';
import { createContext, silentLogger } from '../../src/core/context.js';
import {
  EngineeringConfigSchema,
  MANIFEST_SCHEMA_VERSION,
  type Manifest,
} from '../../src/core/schema.js';

function sampleManifest(): Manifest {
  const ctx = createContext({ home: '/home', projectRoot: '/proj', logger: silentLogger() });
  const manifest = emptyManifest(ctx, 'global', [{ id: 'cursor', detected: true, supported: true, evidence: [] }]);
  manifest.managed_files = [
    {
      path: '/home/.cursor/skills/verity-mind/SKILL.md',
      component: 'skill:verity-mind',
      adapter: 'cursor',
      sha256: 'a'.repeat(64),
      installed_at: '2026-11-28T00:00:00Z',
      product_version: '0.1.0',
    },
  ];
  return manifest;
}

describe('manifest schema', () => {
  it('accepts a well-formed manifest', () => {
    const parsed = parseManifest(sampleManifest() as unknown as Record<string, unknown>, 'test');
    expect(parsed.schema_version).toBe(MANIFEST_SCHEMA_VERSION);
  });

  it('preserves keys added by a newer version (forward compatibility)', () => {
    const manifest = sampleManifest();
    (manifest as Record<string, unknown>).future_field = { something: 'new' };
    const parsed = parseManifest(manifest as unknown as Record<string, unknown>, 'test');
    expect((parsed as Record<string, unknown>).future_field).toEqual({ something: 'new' });
  });

  it('rejects a wrong product name', () => {
    const bad = sampleManifest();
    (bad as unknown as { product: string }).product = 'other-product';
    expect(() => parseManifest(bad as unknown as Record<string, unknown>, 'test')).toThrow();
  });

  it('rejects a managed file without a 64-char hash', () => {
    const bad = sampleManifest();
    bad.managed_files = [
      {
        path: '/home/.cursor/skills/verity-mind/SKILL.md',
        component: 'skill:verity-mind',
        adapter: 'cursor',
        sha256: 'short',
        installed_at: '2026-11-28T00:00:00Z',
        product_version: '0.1.0',
      },
    ];
    expect(() => parseManifest(bad as unknown as Record<string, unknown>, 'test')).toThrow();
  });
});

describe('engineering config schema', () => {
  it('requires a version and a known status', () => {
    expect(EngineeringConfigSchema.safeParse({ version: 1, status: 'unknown' }).success).toBe(true);
    expect(EngineeringConfigSchema.safeParse({ status: 'unknown' }).success).toBe(false);
    expect(EngineeringConfigSchema.safeParse({ version: 1, status: 'mystery' }).success).toBe(false);
  });
});
