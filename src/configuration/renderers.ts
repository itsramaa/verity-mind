import { CursorConfigRenderer } from '../adapters/cursor/renderer.js';
import { GenericConfigRenderer } from '../adapters/generic/renderer.js';
import { OpenCodeConfigRenderer } from '../adapters/opencode/renderer.js';
import { TraeConfigRenderer } from '../adapters/trae/renderer.js';
import type { InstallScope } from '../core/context.js';
import type { ConfigRenderer, RenderedFile } from './renderer.js';
import type { InternalConfigModel } from './model.js';

/**
 * The git-runtime ignore patterns. These are the files the CLI writes into the
 * project's `.verity-mind/` directory at runtime that must never be committed.
 * The scaffold itself (config/, architecture/, ... ) stays committed; only the
 * machine-local runtime artifacts are excluded, and this `.gitignore` sits at
 * the project root so it works even if the scaffold's nested one is missed.
 */
export const GIT_RUNTIME_IGNORE = [
  '.verity-mind/manifest.json',
  '.verity-mind/backups/',
  '.verity-mind/runtime.db',
];

/**
 * Renderer for the project-root `.gitignore`. It has no model of its own; it
 * emits a merge-union ignore file with the runtime patterns, so a user's own
 * `.gitignore` lines are preserved and the three runtime entries are added once
 * (deduplicated on re-run).
 */
export class GitIgnoreRenderer implements ConfigRenderer {
  readonly adapterId = 'git';
  readonly hasInstructions = false;
  readonly hasIgnore = true;
  render(_model: InternalConfigModel): RenderedFile[] {
    return [
      {
        path: '.gitignore',
        content: GIT_RUNTIME_IGNORE.join('\n'),
        kind: 'ignore',
        strategy: 'merge-union',
        ownership: 'shared',
      },
    ];
  }
}

/**
 * The renderer for an agent. One internal model, many native outputs: this is
 * the single place that maps an adapter id to its file layout, so adding an
 * agent means adding a renderer, not touching the manager.
 */
export function rendererFor(adapterId: string, scope: InstallScope): ConfigRenderer {
  switch (adapterId) {
    case 'cursor':
      return new CursorConfigRenderer(scope);
    case 'trae':
      return new TraeConfigRenderer(scope);
    case 'opencode':
      return new OpenCodeConfigRenderer(scope);
    case 'generic':
    default:
      return new GenericConfigRenderer(scope);
  }
}
