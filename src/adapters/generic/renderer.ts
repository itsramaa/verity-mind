import type { InstallScope } from '../../core/context.js';
import type { InternalConfigModel } from '../../configuration/model.js';
import { renderInstructionSections, renderInstructionSectionsAsMap, type ConfigRenderer, type RenderedFile } from '../../configuration/renderer.js';

/**
 * Generic Agent-Skills renderer.
 *
 * An agent-neutral environment has no native rules or ignore files, so
 * VERITY MIND contributes a single `AGENTS.md` that carries the instructions and
 * every rule as a fenced section. Nothing agent-specific is forced onto the
 * generic format.
 *
 * `AGENTS.md` is a project-root convention, so it is emitted for a project
 * install only; a global install writes nothing here rather than littering the
 * home directory.
 */

export class GenericConfigRenderer implements ConfigRenderer {
  readonly adapterId = 'generic';
  readonly hasInstructions = true;
  readonly hasIgnore = false;

  constructor(private readonly scope: InstallScope = 'project') {}

  render(model: InternalConfigModel): RenderedFile[] {
    if (this.scope !== 'project') return [];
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
