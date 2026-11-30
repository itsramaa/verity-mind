import type { InstallScope } from '../../core/context.js';
import type { InternalConfigModel } from '../../configuration/model.js';
import { renderInstructionSections, renderInstructionSectionsAsMap, type ConfigRenderer, type RenderedFile } from '../../configuration/renderer.js';

/**
 * OpenCode configuration renderer.
 *
 * OpenCode is registered for detection in this build but is not installable
 * until v0.6, so this renderer exists to be exercised by tests and to make the
 * adapter's native layout explicit: `AGENTS.md` for instructions and `.ignore`
 * for file access. It is not wired into any install path yet.
 *
 * `AGENTS.md` is a project-root convention, so it is emitted for a project
 * install only, like every other adapter.
 */

export class OpenCodeConfigRenderer implements ConfigRenderer {
  readonly adapterId = 'opencode';
  readonly hasInstructions = true;
  readonly hasIgnore = true;

  constructor(private readonly scope: InstallScope = 'project') {}

  render(model: InternalConfigModel): RenderedFile[] {
    const files: RenderedFile[] = [
      {
        path: '.ignore',
        content: model.ignore.map((entry) => entry.pattern).join('\n'),
        kind: 'ignore',
        strategy: 'merge-union',
        ownership: 'shared',
      },
    ];
    if (this.scope === 'project') {
      files.unshift({
        path: 'AGENTS.md',
        content: renderInstructionSections(model), // fallback for legacy
        sections: renderInstructionSectionsAsMap(model),
        kind: 'instructions',
        strategy: 'upsert-section',
        ownership: 'shared',
      });
    }
    return files;
  }
}
