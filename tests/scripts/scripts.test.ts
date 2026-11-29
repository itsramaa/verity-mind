import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { repoRoot } from '../helpers.js';

const script = (name: string) => path.join(repoRoot(), 'assets', 'skills', 'verity-mind', 'scripts', name);

function run(name: string, args: string[] = [], cwd?: string) {
  const result = spawnSync(process.execPath, [script(name), ...args], {
    encoding: 'utf8',
    cwd: cwd ?? repoRoot(),
    timeout: 30_000,
  });
  let parsed: Record<string, unknown> | null = null;
  try {
    parsed = JSON.parse(result.stdout);
  } catch {
    parsed = null;
  }
  return { status: result.status, parsed, stdout: result.stdout, stderr: result.stderr };
}

/** Write a set of files under a fresh temp root, keyed by relative path. */
function makeTree(files: Record<string, string>): string {
  const root = mkdtempSync(path.join(os.tmpdir(), 'vm-hyg-'));
  for (const [rel, content] of Object.entries(files)) {
    const full = path.join(root, rel);
    mkdirSync(path.dirname(full), { recursive: true });
    writeFileSync(full, content);
  }
  return root;
}

describe('skill scripts', () => {
  it('environment-detector reports a working environment', () => {
    const { status, parsed } = run('environment-detector.mjs');
    expect(status).toBe(0);
    expect(parsed?.script).toBe('environment-detector');
    expect(parsed?.ok).toBe(true);
  });

  it('project-scanner reports structure and exits 0', () => {
    const { status, parsed } = run('project-scanner.mjs');
    expect(status).toBe(0);
    expect(parsed?.script).toBe('project-scanner');
    expect(parsed?.package_name).toBe('verity-mind');
  });

  it('verification-runner captures a passing command as VERIFIED', () => {
    const { status, parsed } = run('verification-runner.mjs', ['node -e process.exitCode=0']);
    expect(status).toBe(0);
    expect(parsed?.status).toBe('VERIFIED');
  });

  it('verification-runner reports a failing command as FAILED', () => {
    const { status, parsed } = run('verification-runner.mjs', ['node -e process.exitCode=3']);
    expect(status).toBe(1);
    expect(parsed?.status).toBe('FAILED');
    expect(parsed?.exitCode).toBe(3);
  });

  it('completion-checker endorses COMPLETE only with verified evidence for every criterion', () => {
    const dir = mkdtempSync(path.join(os.tmpdir(), 'vm-cc-'));
    const input = path.join(dir, 'evidence.json');
    writeFileSync(input, JSON.stringify({
      acceptanceCriteria: ['c1', 'c2'],
      evidence: [{ criterion: 'c1', status: 'VERIFIED' }, { criterion: 'c2', status: 'VERIFIED' }],
    }));

    const pass = run('completion-checker.mjs', [input], dir);
    expect(pass.status).toBe(0);
    expect(pass.parsed?.status).toBe('COMPLETE');

    const missing = path.join(dir, 'partial.json');
    writeFileSync(missing, JSON.stringify({
      acceptanceCriteria: ['c1', 'c2'],
      evidence: [{ criterion: 'c1', status: 'VERIFIED' }],
    }));
    const partial = run('completion-checker.mjs', [missing], dir);
    expect(partial.status).toBe(1);
    expect(partial.parsed?.status).toBe('PARTIAL');
  });
});

describe('value checkers', () => {
  function writeSpec(dir: string, name: string, spec: unknown) {
    const p = path.join(dir, name);
    writeFileSync(p, JSON.stringify(spec));
    return p;
  }

  it('calc-assert verifies an exact value and rejects an off-by-one', () => {
    const dir = mkdtempSync(path.join(os.tmpdir(), 'vm-calc-'));
    const ok = writeSpec(dir, 'ok.json', { kind: 'calculation', name: 'n', expected: 42, actual: 42 });
    const off = writeSpec(dir, 'off.json', { kind: 'calculation', name: 'n', expected: 42, actual: 43 });
    expect(run('calc-assert.mjs', [ok], dir).parsed?.status).toBe('VERIFIED');
    expect(run('calc-assert.mjs', [off], dir).parsed?.status).toBe('FAILED');
  });

  it('calc-assert uses a float tolerance for derived values', () => {
    const dir = mkdtempSync(path.join(os.tmpdir(), 'vm-calc-'));
    const inTol = writeSpec(dir, 'in.json', { kind: 'calculation', name: 'f', expected: 0.3, actual: 0.30000000000000004, tolerance: 0.001 });
    const outTol = writeSpec(dir, 'out.json', { kind: 'calculation', name: 'f', expected: 0.3, actual: 0.5, tolerance: 0.001 });
    expect(run('calc-assert.mjs', [inTol], dir).parsed?.status).toBe('VERIFIED');
    expect(run('calc-assert.mjs', [outTol], dir).parsed?.status).toBe('FAILED');
  });

  it('state-assert keeps the falsy states distinct', () => {
    const dir = mkdtempSync(path.join(os.tmpdir(), 'vm-state-'));
    const match = writeSpec(dir, 'm.json', { kind: 'state', name: 's', expected: 'active', actual: 'active' });
    const conflated = writeSpec(dir, 'c.json', { kind: 'state', name: 's', expected: '', actual: 0 });
    expect(run('state-assert.mjs', [match], dir).parsed?.status).toBe('VERIFIED');
    expect(run('state-assert.mjs', [conflated], dir).parsed?.status).toBe('FAILED');
  });
});

describe('completion-checker value/state gating', () => {
  function writeDoc(dir: string, name: string, doc: unknown) {
    const p = path.join(dir, name);
    writeFileSync(p, JSON.stringify(doc));
    return p;
  }

  it('refuses a calculation claim without a calc-assert verdict', () => {
    const dir = mkdtempSync(path.join(os.tmpdir(), 'vm-gate-'));
    const noVerdict = writeDoc(dir, 'a.json', {
      acceptanceCriteria: [{ id: 'calc', claim: 'calculation' }],
      evidence: [{ criterion: 'calc', status: 'VERIFIED' }],
    });
    expect(run('completion-checker.mjs', [noVerdict], dir).parsed?.status).toBe('PARTIAL');

    const withVerdict = writeDoc(dir, 'b.json', {
      acceptanceCriteria: [{ id: 'calc', claim: 'calculation' }],
      evidence: [{ criterion: 'calc', status: 'VERIFIED', checker: 'calc-assert' }],
    });
    expect(run('completion-checker.mjs', [withVerdict], dir).parsed?.status).toBe('COMPLETE');
  });

  it('requires a state-assert verdict for a state claim', () => {
    const dir = mkdtempSync(path.join(os.tmpdir(), 'vm-gate-'));
    const doc = writeDoc(dir, 'c.json', {
      acceptanceCriteria: [{ id: 'st', claim: 'state' }],
      evidence: [{ criterion: 'st', status: 'VERIFIED', checker: 'state-assert' }],
    });
    expect(run('completion-checker.mjs', [doc], dir).parsed?.status).toBe('COMPLETE');
  });

  it('still treats plain-string criteria as behavioral (backward compatible)', () => {
    const dir = mkdtempSync(path.join(os.tmpdir(), 'vm-gate-'));
    const doc = writeDoc(dir, 'd.json', {
      acceptanceCriteria: ['c1'],
      evidence: [{ criterion: 'c1', status: 'VERIFIED' }],
    });
    expect(run('completion-checker.mjs', [doc], dir).parsed?.status).toBe('COMPLETE');
  });
});

describe('hygiene scanners', () => {
  it('dead-code-scanner flags an unused stub as a candidate, not a verdict', () => {
    const root = makeTree({
      'src/used.ts': 'export const alpha = 1;\n',
      'src/consumer.ts': "import { alpha } from './used.js';\nconsole.log(alpha);\n",
      'src/dead.ts': "export function neverCalled() {\n  throw new NotImplementedError('x');\n}\n",
    });
    const { status, parsed } = run('dead-code-scanner.mjs', [], root);
    expect(status).toBe(1);
    expect(parsed?.status).toBe('FINDINGS');
    expect(parsed?.confidence).toBe('heuristic');
    const candidates = parsed?.candidates as Array<{ symbol: string; suspected_intent: string }>;
    expect(candidates.find((c) => c.symbol === 'neverCalled')?.suspected_intent).toBe('unimplemented');
    expect(candidates.some((c) => c.symbol === 'alpha')).toBe(false);
  });

  it('duplication-scanner finds a repeated block', () => {
    const block =
      [
        'const total = compute();',
        'const doubled = total * 2;',
        'const label = format(doubled);',
        'log(label);',
        'cache.set(label, doubled);',
        'return doubled;',
      ].join('\n') + '\n';
    const root = makeTree({ 'src/a.ts': block, 'src/b.ts': block });
    const { status, parsed } = run('duplication-scanner.mjs', [], root);
    expect(status).toBe(1);
    expect(parsed?.status).toBe('FINDINGS');
    const clusters = parsed?.clusters as Array<{ occurrences: unknown[] }>;
    expect(clusters.length).toBeGreaterThan(0);
    expect(clusters[0]?.occurrences.length).toBeGreaterThanOrEqual(2);
  });

  it('stale-test-checker flags only the import that no longer resolves', () => {
    const root = makeTree({
      'src/used.ts': 'export const alpha = 1;\n',
      'tests/ok.test.ts': "import { alpha } from '../src/used.js';\n",
      'tests/bad.test.ts': "import { gone } from '../src/missing.js';\n",
    });
    const { status, parsed } = run('stale-test-checker.mjs', [], root);
    expect(status).toBe(1);
    expect(parsed?.status).toBe('FINDINGS');
    const stale = parsed?.stale as Array<{ file: string }>;
    expect(stale.some((entry) => entry.file === 'tests/bad.test.ts')).toBe(true);
    expect(stale.some((entry) => entry.file === 'tests/ok.test.ts')).toBe(false);
  });
});

describe('scanner config (block-sequence scanners.yml)', () => {
  // Written in block-sequence form, the same shape `verity update` produces via
  // yaml.stringify. This is the form the old hand-rolled parser could not read.
  const configYaml = [
    'version: 1',
    'stale-test-checker:',
    '  testPatterns:',
    "    - '**/*.test.{ts,tsx,js,jsx}'",
    "    - '**/*.spec.{ts,tsx,js,jsx}'",
    '  resolveExtensions:',
    "    - '.ts'",
    "    - '.tsx'",
    '  excludePatterns:',
    "    - '**/fixtures/**'",
    'dead-code-scanner:',
    '  extensions:',
    "    - '.ts'",
    "    - '.tsx'",
    '  excludePatterns:',
    "    - '**/*.test.ts'",
    "    - '**/*.d.ts'",
    '',
  ].join('\n');

  it('stale-test-checker reads a block-sequence config and still flags the stale import', () => {
    const root = makeTree({
      '.verity-mind/config/scanners.yml': configYaml,
      'src/used.ts': 'export const alpha = 1;\n',
      'tests/ok.test.ts': "import { alpha } from '../src/used.js';\n",
      'tests/nested/deep.test.ts': "import { alpha } from '../../src/used.js';\n",
      'tests/bad.test.ts': "import { gone } from '../src/missing.js';\n",
    });
    const { status, parsed } = run('stale-test-checker.mjs', [], root);
    expect(parsed?.status).toBe('FINDINGS');
    expect(status).toBe(1);
    const stale = parsed?.stale as Array<{ file: string }>;
    expect(stale.some((entry) => entry.file === 'tests/bad.test.ts')).toBe(true);
    // Nested test files must match the ** pattern against their relative path.
    expect(stale.some((entry) => entry.file === 'tests/nested/deep.test.ts')).toBe(false);
    expect(stale.some((entry) => entry.file === 'tests/ok.test.ts')).toBe(false);
  });

  it('reports UNVERIFIED, not a false VERIFIED, when no test files matched', () => {
    const root = makeTree({
      '.verity-mind/config/scanners.yml': configYaml,
      'src/used.ts': 'export const alpha = 1;\n',
    });
    const { status, parsed } = run('stale-test-checker.mjs', [], root);
    expect(parsed?.status).toBe('UNVERIFIED');
    expect(status).toBe(1);
  });

  it('dead-code-scanner reads a block-sequence config without crashing', () => {
    const root = makeTree({
      '.verity-mind/config/scanners.yml': configYaml,
      'src/used.ts': 'export const alpha = 1;\n',
      'src/consumer.ts': "import { alpha } from './used.js';\nconsole.log(alpha);\n",
      'src/dead.ts': 'export function neverCalled() {\n  throw new Error("not implemented");\n}\n',
    });
    const { parsed } = run('dead-code-scanner.mjs', [], root);
    expect(parsed?.status).toBe('FINDINGS');
    const candidates = parsed?.candidates as Array<{ symbol: string }>;
    expect(candidates.some((c) => c.symbol === 'neverCalled')).toBe(true);
    expect(candidates.some((c) => c.symbol === 'alpha')).toBe(false);
  });
});
