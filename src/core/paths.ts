import path from 'node:path';
import type { InstallScope } from './context.js';

/**
 * The one directory name VERITY MIND owns, wherever it lives.
 *
 * Under the home directory it holds per-machine runtime state (manifest,
 * backups, task database). Under a project it holds committed project
 * intelligence (the scaffold) plus that project's runtime manifest. Both are
 * `.verity-mind/`; only the base directory differs, so there is a single source
 * of truth for the name rather than two constants that must be kept equal.
 */
export const VERITY_DIR_NAME = '.verity-mind';

/** Root of VERITY MIND's per-machine state and backups. */
export function runtimeDir(home: string): string {
  return path.join(home, VERITY_DIR_NAME);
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
    : path.join(projectRoot, VERITY_DIR_NAME, 'manifest.json');
}

/**
 * Committed project intelligence directory (`<project>/.verity-mind`).
 *
 * Unified with the per-project runtime state (manifest.json, backups): both live
 * under the same `.verity-mind/` directory. The scaffold is committed; the
 * runtime files are excluded by the scaffold's `.gitignore`.
 */
export function intelligenceDir(projectRoot: string): string {
  return path.join(projectRoot, VERITY_DIR_NAME);
}

/** Directory that holds VERITY MIND's advisory lock for a scope. */
export function lockDir(scope: InstallScope, home: string, projectRoot: string): string {
  return scope === 'global' ? runtimeDir(home) : intelligenceDir(projectRoot);
}
