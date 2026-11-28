import path from 'node:path';
import type { InstallScope } from './context.js';

/**
 * Where VERITY MIND keeps its own state. Never inside the user's project unless
 * the user asked for project scope, and never mixed with the agent's own files.
 */
export const RUNTIME_DIR_NAME = '.verity-mind';

/** The project-relative directory that holds committed project intelligence. */
export const INTELLIGENCE_DIR_NAME = '.engineering';

/** Root of VERITY MIND's per-machine state and backups. */
export function runtimeDir(home: string): string {
  return path.join(home, RUNTIME_DIR_NAME);
}

export function backupsDir(home: string): string {
  return path.join(runtimeDir(home), 'backups');
}

/**
 * Ownership manifest location.
 *
 * Global installs share one manifest at the machine level. Project installs get
 * their own, so a project can be installed, inspected, and removed without
 * touching the machine-wide install.
 */
export function manifestPath(scope: InstallScope, home: string, projectRoot: string): string {
  return scope === 'global'
    ? path.join(runtimeDir(home), 'manifest.json')
    : path.join(projectRoot, RUNTIME_DIR_NAME, 'manifest.json');
}

/** Committed project intelligence directory (`<project>/.engineering`). */
export function intelligenceDir(projectRoot: string): string {
  return path.join(projectRoot, INTELLIGENCE_DIR_NAME);
}
