import { beforeAll, describe, expect, it } from 'vitest';
import type { LifecyclePolicy } from '../../src/intelligence/lifecycle.js';
import { classForPath, loadLifecyclePolicy, matchesPath, validateLifecycleCoverage } from '../../src/intelligence/lifecycle.js';
import { makeContext, makeEnv } from '../helpers.js';

describe('knowledge-base lifecycle policy', () => {
  let ctx: ReturnType<typeof makeContext>;

  beforeAll(async () => {
    const env = await makeEnv();
    ctx = makeContext(env);
  });

  it('loads a versioned policy with file classes', async () => {
    const policy = await loadLifecyclePolicy(ctx);
    expect(policy.version).toBeGreaterThanOrEqual(1);
    expect(policy.fileClasses.length).toBeGreaterThan(0);
    for (const fileClass of policy.fileClasses) {
      expect(fileClass.create).toMatch(/^(seed|owned)$/);
      expect(fileClass.id.length).toBeGreaterThan(0);
    }
  });

  it('maps a concrete config file to its class', async () => {
    const policy = await loadLifecyclePolicy(ctx);
    expect(classForPath(policy, 'config/scanners.yml')?.id).toBe('config-scanners');
    expect(classForPath(policy, 'architecture/overview.md')?.id).toBe('architecture');
    expect(classForPath(policy, 'testing/strategy.md')?.id).toBe('testing');
    expect(classForPath(policy, 'no-such-dir/x.yml')).toBeUndefined();
  });

  it('matches directory classes by prefix and files exactly', () => {
    expect(matchesPath('contracts/api.yml', 'contracts/')).toBe(true);
    expect(matchesPath('contracts', 'contracts/')).toBe(false);
    expect(matchesPath('.gitignore', '.gitignore')).toBe(true);
    expect(matchesPath('README.md', '.gitignore')).toBe(false);
  });

  it('covers every shipped template file exactly once', async () => {
    const report = await validateLifecycleCoverage(ctx);
    expect(report.uncovered, JSON.stringify(report.uncovered)).toEqual([]);
    expect(report.overlaps, JSON.stringify(report.overlaps)).toEqual([]);
  });

  it('returns the first matching class when two classes claim the same path', async () => {
    const policy: LifecyclePolicy = {
      version: 1,
      fileClasses: [
        {
          id: 'alpha',
          paths: ['config/scanners.yml'],
          componentId: 'template:engineering',
          create: 'seed',
          readers: [],
          update: '',
          delete: '',
        },
        {
          id: 'beta',
          paths: ['config/scanners.yml'],
          componentId: 'template:engineering',
          create: 'seed',
          readers: [],
          update: '',
          delete: '',
        },
      ],
    };
    expect(classForPath(policy, 'config/scanners.yml')?.id).toBe('alpha');
  });
});
