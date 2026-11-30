import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createDiscoveryEngine } from '../../src/intelligence/discovery/index.js';
import { makeEnv, type TempEnv } from '../helpers.js';

let env: TempEnv;
beforeAll(async () => {
  env = await makeEnv();
});
afterAll(async () => {
  await env.cleanup();
});

describe('discovery engine', () => {
  function setupProject(root: string): void {
    mkdirSync(path.join(root, 'src'), { recursive: true });
    writeFileSync(path.join(root, 'package.json'), JSON.stringify({ name: 'test', devDependencies: { vitest: '^1.0.0' } }));
    writeFileSync(path.join(root, 'tsconfig.json'), '{}');
  }

  it('discovers project name, language, and test framework', async () => {
    setupProject(env.project);
    const result = await createDiscoveryEngine().discover(env.project);
    const keys = result.facts.map((f) => f.key);
    expect(keys).toContain('project.name');
    expect(keys).toContain('stack.language.typescript');
    expect(keys).toContain('stack.language.javascript');
    expect(keys).toContain('test.framework.vitest');
  });

  it('returns no facts when there is nothing to detect', async () => {
    const empty = path.join(env.project, 'empty');
    mkdirSync(empty, { recursive: true });
    const result = await createDiscoveryEngine().discover(empty);
    expect(result.facts).toEqual([]);
  });

  it('every fact carries non-empty evidence', async () => {
    setupProject(env.project);
    const result = await createDiscoveryEngine().discover(env.project);
    for (const fact of result.facts) {
      expect(fact.evidence.length, `fact ${fact.key} has no evidence`).toBeGreaterThan(0);
    }
  });
});
