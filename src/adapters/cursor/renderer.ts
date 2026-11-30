import type { InstallScope } from '../../core/context.js';
import type { AgentRule, InternalConfigModel } from '../../configuration/model.js';
import { renderInstructionSections, renderInstructionSectionsAsMap, renderMdc, type ConfigRenderer, type RenderedFile } from '../../configuration/renderer.js';

/**
 * Cursor configuration renderer.
 *
 * Cursor reads rules as `.mdc` files with frontmatter (`description`, `globs`,
 * `alwaysApply`) and file access from `.cursorignore`. On top of those native
 * files it also gets the agent-neutral `AGENTS.md` baseline every adapter ships,
 * so a project keeps one human-readable instruction file regardless of agent.
 * The `.mdc` rules stay the native, precise form; `AGENTS.md` is the portable
 * summary. User content in `AGENTS.md` is merged, never overwritten.
 *
 * `AGENTS.md` is a project-root convention, so it is emitted for a project
 * install only - a global install must not litter the home directory with a file
 * no Cursor reads there.
 */

export class CursorConfigRenderer implements ConfigRenderer {
  readonly adapterId = 'cursor';
  readonly hasInstructions = true;
  readonly hasIgnore = true;

  constructor(private readonly scope: InstallScope = 'project') {}

  render(model: InternalConfigModel): RenderedFile[] {
    const files: RenderedFile[] = model.rules.map((rule) => ({
      path: `.cursor/rules/${rule.name}.mdc`,
      content: renderMdc(rule),
      kind: 'rule',
      strategy: 'replace-if-ours',
      ownership: 'verity-mind',
    }));
    files.push({
      path: '.cursorignore',
      content: model.ignore.map((entry) => entry.pattern).join('\n'),
      kind: 'ignore',
      strategy: 'merge-union',
      ownership: 'shared',
    });
    if (this.scope === 'project') {
      files.push({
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

export function cursorMdcContent(rule: AgentRule): string {
  return renderMdc(rule);
}
