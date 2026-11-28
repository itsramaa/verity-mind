import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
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
