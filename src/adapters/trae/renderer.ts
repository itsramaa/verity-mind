import type { AgentRule, InternalConfigModel } from '../../configuration/model.js';
import {
  renderInstructionSections,
  renderInstructionSectionsAsMap,
  type ConfigRenderer,
  type RenderedFile,
} from '../../configuration/renderer.js';
import type { InstallScope } from '../../core/context.js';

/**
 * Trae IDE configuration renderer.
 *
 * Trae reads rules as Markdown files with YAML frontmatter (`description`,
 * `globs`, `alwaysApply`) and imports a project-root `AGENTS.md`. There is no
 * native ignore file, so nothing is forced into a role Trae does not read.
 *
 * The rules directory depends on scope: project rules live in `.trae/rules/`,
 * but global rules live in `.trae/user_rules/` (the names differ in Trae's
 * documentation). `AGENTS.md` is only emitted for a project install - Trae
 * imports it from the project root, so a global install must not litter the
 * home directory with a file nothing reads.
 */

export class TraeConfigRenderer implements ConfigRenderer {
  readonly adapterId = 'trae';
  readonly hasInstructions = true;
  readonly hasIgnore = false;

  constructor(private readonly scope: InstallScope = 'project') {}

  render(model: InternalConfigModel): RenderedFile[] {
    const rulesDir = this.scope === 'global' ? '.trae/user_rules' : '.trae/rules';
    const files: RenderedFile[] = model.rules.map((rule) => ({
      path: `${rulesDir}/${rule.name}.md`,
      content: renderTraeRule(rule),
      kind: 'rule',
      strategy: 'replace-if-ours',
      ownership: 'verity-mind',
    }));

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

/**
 * Render one rule into Trae's Markdown + YAML frontmatter.
 *
 * Globs are written as a quoted YAML list, matching the rule assets Trae itself
 * generates, so a recursive glob is never misread as a YAML alias.
 */
export function renderTraeRule(rule: AgentRule): string {
  const globs = rule.alwaysApply ? ['**/*'] : rule.globs;
  const frontmatter = [
    '---',
    `description: ${oneLine(rule.description)}`,
    'globs:',
    ...(globs.length > 0 ? globs.map((glob) => `  - "${glob}"`) : ['  - "**/*"']),
    `alwaysApply: ${rule.alwaysApply}`,
    '---',
  ].join('\n');
  return `${frontmatter}\n\n${rule.body.trim()}\n`;
}

function oneLine(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}
