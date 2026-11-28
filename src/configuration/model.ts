/**
 * The internal configuration model - the single source that every adapter
 * renderer turns into its native format (PRD extension §3.4).
 *
 * One model, many renderers: the knowledge and intent live here, and each
 * agent's file layout, frontmatter, and ignore syntax is applied by that
 * adapter's renderer. This is what lets the same VERITY MIND configuration
 * behave natively on Cursor, OpenCode, and a generic agent without copying
 * one agent's file layout onto another.
 */

export interface AgentRule {
  /** Stable name, becomes the rule file name (`.mdc` on Cursor). */
  name: string;
  /** Human description rendered into the rule's frontmatter. */
  description: string;
  /** Glob patterns the rule applies to. */
  globs: string[];
  /** Whether the rule applies to every file regardless of globs. */
  alwaysApply: boolean;
  /** The rule body, without any frontmatter. */
  body: string;
}

export interface IgnoreEntry {
  pattern: string;
  /** Where this pattern came from: our default, or preserved from the user. */
  source: 'verity-mind' | 'user';
}

export interface InternalConfigModel {
  /** Content for a general agent-instructions file (AGENTS.md). */
  instructions: string;
  /** Rules rendered per-adapter (`.mdc`, native, or AGENTS.md sections). */
  rules: AgentRule[];
  /** Ignore patterns merged into the agent's ignore file. */
  ignore: IgnoreEntry[];
  metadata: {
    generatedAt: string;
    generator: string;
    /** The product version that produced this model. */
    version: string;
  };
}

export function nowIso(): string {
  return new Date().toISOString();
}
