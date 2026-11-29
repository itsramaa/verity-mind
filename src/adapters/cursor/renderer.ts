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
 */

export class CursorConfigRenderer implements ConfigRenderer {
  readonly adapterId = 'cursor';
  readonly hasInstructions = true;
  readonly hasIgnore = true;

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
    files.push({
      path: 'AGENTS.md',
      content: renderInstructionSections(model), // fallback for legacy
      sections: renderInstructionSectionsAsMap(model),
      kind: 'instructions',
      strategy: 'upsert-section',
      ownership: 'shared',
    });
    return files;
  }
}

export function cursorMdcContent(rule: AgentRule): string {
  return renderMdc(rule);
}
