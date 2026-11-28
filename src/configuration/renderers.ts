import { CursorConfigRenderer } from '../adapters/cursor/renderer.js';
import { GenericConfigRenderer } from '../adapters/generic/renderer.js';
import { OpenCodeConfigRenderer } from '../adapters/opencode/renderer.js';
import type { ConfigRenderer } from './renderer.js';

/**
 * The renderer for an agent. One internal model, many native outputs: this is
 * the single place that maps an adapter id to its file layout, so adding an
 * agent means adding a renderer, not touching the manager.
 */
export function rendererFor(adapterId: string): ConfigRenderer {
  switch (adapterId) {
    case 'cursor':
      return new CursorConfigRenderer();
    case 'opencode':
      return new OpenCodeConfigRenderer();
    case 'generic':
    default:
      return new GenericConfigRenderer();
  }
}
