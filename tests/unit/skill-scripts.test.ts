import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { createContext } from '../../src/core/context.js';
import { VerityError } from '../../src/core/errors.js';
import {
  SCRIPT_REGISTRY,
  SCRIPT_NAMES,
  isKnownScript,
  bundledScriptPath,
  launchScript,
  runScript,
} from '../../src/core/shared/skill-scripts.js';
import { repoRoot } from '../helpers.js';

const ctx = createContext({
  home: repoRoot(),
  projectRoot: repoRoot(),
  packageRoot: repoRoot(),
  interactive: false,
});

function thrown(fn: () => unknown): VerityError {
  try {
    fn();
  } catch (error) {
    return error as VerityError;
  }
  throw new Error('expected the call to throw a VerityError');
}

describe('SCRIPT_REGISTRY', () => {
  it('covers the twelve shipped skill scripts', () => {
    expect(SCRIPT_NAMES).toHaveLength(12);
    for (const name of [
      'environment-detector',
      'project-scanner',
      'change-detector',
      'knowledge-validator',
      'verification-runner',
      'git-safety-checker',
      'calc-assert',
      'state-assert',
      'completion-checker',
      'dead-code-scanner',
      'duplication-scanner',
      'stale-test-checker',
    ]) {
      expect(SCRIPT_REGISTRY[name]).toBeTypeOf('string');
      expect(isKnownScript(name)).toBe(true);
    }
  });

  it('rejects a name that is not in the registry', () => {
    expect(isKnownScript('rm-rf-everything')).toBe(false);
  });
});

describe('launchScript / bundledScriptPath', () => {
  it('launches a script under node and resolves its source from the package root', () => {
    const scriptPath = bundledScriptPath(ctx, 'environment-detector');
    expect(scriptPath).toBe(
      path.join(path.resolve(repoRoot()), 'assets', 'skills', 'verity-mind', 'scripts', 'environment-detector.mjs'),
    );
    const launch = launchScript('environment-detector', scriptPath, ['x']);
    expect(launch.command).toBe('node');
    expect(launch.args).toEqual([scriptPath, 'x']);
    expect(launch.note).toContain('environment-detector');
  });
});

describe('runScript', () => {
  it('runs a read-only script and reports its verdict', () => {
    const result = runScript(ctx, 'environment-detector');
    expect(result.name).toBe('environment-detector');
    expect(result.exitCode).toBe(0);
    expect(result.parsed?.script).toBe('environment-detector');
    expect(result.ok).toBe(true);
  });

  it('reports a passing check as VERIFIED', () => {
    const result = runScript(ctx, 'verification-runner', ['node -e process.exitCode=0']);
    expect(result.ok).toBe(true);
    expect(result.parsed?.status).toBe('VERIFIED');
  });

  it('reports a failing check as FAILED, not ok', () => {
    const result = runScript(ctx, 'verification-runner', ['node -e process.exitCode=3']);
    expect(result.ok).toBe(false);
    expect(result.exitCode).toBe(1);
    expect(result.parsed?.status).toBe('FAILED');
    expect(result.parsed?.exitCode).toBe(3);
  });

  it('throws for a script that is not in the registry', () => {
    expect(thrown(() => runScript(ctx, 'nope')).code).toBe('UNKNOWN_SCRIPT');
  });

  it('throws when the script source is missing from the package', () => {
    const broken = createContext({
      home: repoRoot(),
      projectRoot: repoRoot(),
      packageRoot: path.join(repoRoot(), 'does-not-exist'),
      interactive: false,
    });
    expect(thrown(() => runScript(broken, 'environment-detector')).code).toBe('SCRIPT_MISSING');
  });
});
