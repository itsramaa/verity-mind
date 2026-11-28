import type { AgentRule, InternalConfigModel } from '../../configuration/model.js';
import { renderMdc, type ConfigRenderer, type RenderedFile } from '../../configuration/renderer.js';

/**
 * Cursor configuration renderer.
 *
 * Cursor reads rules as `.mdc` files with frontmatter (`description`,
 * `globs`, `alwaysApply`) and file access from `.cursorignore`. It does not read
 * a generic `AGENTS.md`, so this renderer has no instruction file - everything
 * lands where Cursor actually looks.
 */

export class CursorConfigRenderer implements ConfigRenderer {
  readonly adapterId = 'cursor';
  readonly hasInstructions = false;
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
    return files;
  }
}

export function cursorMdcContent(rule: AgentRule): string {
  return renderMdc(rule);
}
