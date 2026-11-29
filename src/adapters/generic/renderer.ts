import type { InternalConfigModel } from '../../configuration/model.js';
import { renderInstructionSections, renderInstructionSectionsAsMap, type ConfigRenderer, type RenderedFile } from '../../configuration/renderer.js';

/**
 * Generic Agent-Skills renderer.
 *
 * An agent-neutral environment has no native rules or ignore files, so
 * VERITY MIND contributes a single `AGENTS.md` that carries the instructions and
 * every rule as a fenced section. Nothing agent-specific is forced onto the
 * generic format.
 */

export class GenericConfigRenderer implements ConfigRenderer {
  readonly adapterId = 'generic';
  readonly hasInstructions = true;
  readonly hasIgnore = false;

  render(model: InternalConfigModel): RenderedFile[] {
    const files: RenderedFile[] = [
      {
        path: 'AGENTS.md',
        content: renderInstructionSections(model), // fallback for legacy
        sections: renderInstructionSectionsAsMap(model),
        kind: 'instructions',
        strategy: 'upsert-section',
        ownership: 'shared',
      },
    ];
    return files;
  }
}
