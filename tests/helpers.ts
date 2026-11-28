import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { cursorAdapter } from '../src/adapters/cursor/index.js';
import { ADAPTERS } from '../src/adapters/index.js';
import { createContext, type InstallContext } from '../src/core/context.js';

/**
 * Test scaffolding.
 *
 * Every test gets a throwaway home directory and a throwaway project directory
 * under the OS temp folder. The installer never sees the real home directory,
 * which is what makes the "never overwrite external files" tests possible.
 */

export function repoRoot(): string {
  return process.cwd();
}

export type TempEnv = {
  base: string;
  home: string;
  project: string;
  cleanup: () => Promise<void>;
};

export async function makeEnv(): Promise<TempEnv> {
  const base = await mkdtemp(path.join(os.tmpdir(), 'verity-mind-test-'));
  const home = path.join(base, 'home');
  const project = path.join(base, 'project');
  await mkdir(home, { recursive: true });
  await mkdir(project, { recursive: true });
  // Presence of the Cursor home directory makes the Cursor adapter detectable,
  // which is the precondition every install test needs.
  await mkdir(path.join(home, '.cursor'), { recursive: true });
  return {
    base,
    home,
    project,
    cleanup: () => rm(base, { recursive: true, force: true }),
  };
}

/** A non-interactive context aimed at a temp home and project. */
export function makeContext(
  env: TempEnv,
  overrides: Partial<Record<string, unknown>> = {},
): InstallContext {
  return createContext({
    home: env.home,
    projectRoot: env.project,
    packageRoot: repoRoot(),
    interactive: false,
    assumeYes: true,
    json: true,
    takeBackup: true,
    productVersion: '0.1.0-test',
    ...(overrides as Record<string, never>),
  });
}

export function cursorOnly(): Array<(typeof ADAPTERS)[number]> {
  return [cursorAdapter];
}
