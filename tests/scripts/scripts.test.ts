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
