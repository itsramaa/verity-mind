import type { AgentRule, InternalConfigModel } from './model.js';
import type { Ownership } from './ownership.js';

/**
 * An adapter-native configuration renderer.
 *
 * A renderer takes the single internal model and turns it into the concrete
 * files that one agent actually reads, in that agent's own syntax. Cursor gets
 * `.mdc` rules; a generic agent gets an `AGENTS.md`. The model never knows
 * about any of that.
 */

export type RenderStrategy = 'replace-if-ours' | 'merge-union' | 'upsert-section';

export interface RenderedFile {
  /** Path relative to the target root (home or project). */
  path: string;
  /** The VERITY MIND content this file contributes. */
  content: string;
  /**
   * Per-rule sections for the `upsert-section` strategy.
   * When present, each entry is merged independently with its own fence.
   */
  sections?: Map<string, { body: string; version: string }>;
  kind: 'rule' | 'instructions' | 'ignore';
  /** How it combines with content that is already there. */
  strategy: RenderStrategy;
  /** How the file is expected to be owned after writing. */
  ownership: Ownership;
}

export interface ConfigRenderer {
  readonly adapterId: string;
  /** Whether this adapter reads a general instructions file. */
  readonly hasInstructions: boolean;
  /** Whether this adapter reads a native ignore file. */
  readonly hasIgnore: boolean;
  /**
   * Produce every file this adapter needs for the model.
   *
   * Paths are relative; the manager joins them onto the target root. Content
   * is what VERITY MIND contributes - the manager is responsible for merging
   * it with anything the user already wrote.
   */
  render(model: InternalConfigModel): RenderedFile[];
}

/** Render one rule into Cursor's `.mdc` frontmatter + body. */
export function renderMdc(rule: AgentRule): string {
  const globs = rule.alwaysApply ? '**/*' : rule.globs.join(', ');
  return `---\ndescription: ${oneLine(rule.description)}\nglobs: ${globs}\nalwaysApply: ${rule.alwaysApply}\n---\n\n${rule.body.trim()}\n`;
}

/** Render a generic agent-instruction section (fenced by the caller). */
export function renderInstructionSections(model: InternalConfigModel): string {
  const parts: string[] = [model.instructions.trim()];
  for (const rule of model.rules) {
    parts.push(`## Rule: ${rule.name}`, rule.body.trim());
  }
  return parts.join('\n\n');
}

/**
 * The stable section name that carries `model.instructions` (the mandate
 * preamble) in a shared instruction file. It is not a rule, so it sits apart
 * from the per-rule fences and is updated in place like any other section.
 */
export const INSTRUCTION_SECTION_NAME = 'agent-instructions';

/**
 * Build the fence sections map for the instructions file.
 *
 * The preamble is the first section so an untouched file starts with the
 * mandate, then each rule follows in its own fence.
 */
export function renderInstructionSectionsAsMap(model: InternalConfigModel): Map<string, { body: string; version: string }> {
  const sections = new Map<string, { body: string; version: string }>();
  sections.set(INSTRUCTION_SECTION_NAME, { body: model.instructions.trim(), version: '1' });
  for (const rule of model.rules) {
    sections.set(rule.name, { body: rule.body.trim(), version: '1' });
  }
  return sections;
}

function oneLine(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}
