import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createKnowledgeStore } from '../../src/intelligence/knowledge/index.js';
import type { KnowledgeFact } from '../../src/intelligence/index.js';
import { makeEnv, type TempEnv } from '../helpers.js';

let env: TempEnv;
beforeAll(async () => {
  env = await makeEnv();
});
afterAll(async () => {
  await env.cleanup();
});

function fact(key: string, value: string, status: KnowledgeFact['status']): KnowledgeFact {
  return { key, value, status, evidence: [] };
}

describe('knowledge store', () => {
  it('loads facts from .verity-mind/config/*.yml docs', async () => {
    const root = env.project;
    mkdirSync(path.join(root, '.verity-mind', 'config'), { recursive: true });
    writeFileSync(
      path.join(root, '.verity-mind', 'config', 'domains.yml'),
      `version: 1\nstatus: confirmed\ndomains:\n  - name: auth\n  - name: billing\n`,
    );
    const kb = await createKnowledgeStore().load(root);
    const byKey = Object.fromEntries(kb.facts.map((f) => [f.key, f]));
    expect(byKey['domain.auth']?.status).toBe('confirmed');
    expect(byKey['domain.billing']?.status).toBe('confirmed');
    // scanners.yml is runtime config and must not produce facts.
    expect(byKey['config.scanners']).toBeUndefined();
  });

  it('merge preserves confirmed facts, refreshes non-confirmed ones', async () => {
    const base = { version: 1, facts: [fact('domain.auth', 'auth', 'confirmed'), fact('domain.billing', 'billing', 'discovered')] };
    const incoming = { version: 1, facts: [fact('domain.billing', 'billing-updated', 'discovered'), fact('domain.new', 'new', 'discovered')] };
    const merged = await createKnowledgeStore().merge(base, incoming);
    const byKey = Object.fromEntries(merged.facts.map((f) => [f.key, f]));
    expect(byKey['domain.auth']?.status).toBe('confirmed');
    expect(byKey['domain.auth']?.value).toBe('auth');
    expect(byKey['domain.billing']?.status).toBe('discovered');
    expect(byKey['domain.billing']?.value).toBe('billing-updated');
    expect(byKey['domain.new']?.status).toBe('discovered');
  });

  it('merge demotes non-confirmed facts discovery did not re-see to stale', async () => {
    const base = { version: 1, facts: [fact('domain.a', 'a', 'discovered')] };
    const incoming = { version: 1, facts: [] };
    const merged = await createKnowledgeStore().merge(base, incoming);
    expect(merged.facts.find((f) => f.key === 'domain.a')?.status).toBe('stale');
  });

  it('merge keeps confirmed facts that discovery did not re-see', async () => {
    const base = { version: 1, facts: [fact('domain.auth', 'auth', 'confirmed')] };
    const incoming = { version: 1, facts: [] };
    const merged = await createKnowledgeStore().merge(base, incoming);
    expect(merged.facts.find((f) => f.key === 'domain.auth')?.status).toBe('confirmed');
  });

  it('markStale reports stale facts and writes state/update.yml', async () => {
    const root = env.project;
    mkdirSync(path.join(root, '.verity-mind', 'state'), { recursive: true });
    const base = { version: 1, facts: [fact('domain.a', 'a', 'discovered'), fact('domain.auth', 'auth', 'confirmed')] };
    const incoming = { version: 1, facts: [] };
    const report = await createKnowledgeStore().markStale(root, base, incoming, false);
    expect(report.staleKeys).toContain('domain.a');
    expect(report.confirmedKeys).toContain('domain.auth');
    expect(report.updated).toBe(true);
    const written = path.join(root, '.verity-mind', 'state', 'update.yml');
    expect(existsSync(written)).toBe(true);
  });
});
