import type { InternalConfigModel } from './model.js';

/**
 * Post-render validation (PRD extension CFG-11).
 *
 * A rendered configuration is not trusted until it is checked: every rule must
 * carry the metadata its adapter needs, and the ignore set must not silently
 * exclude the project's source, so the agent would stop seeing the code it is
 * supposed to work on.
 */

export interface ConfigIssue {
  level: 'error' | 'warning';
  file: string;
  message: string;
}

/** Directory names that must never be added to the agent ignore list. */
const PROTECTED = new Set(['src', 'lib', 'app', 'packages', 'domains', 'tests', 'test', 'config', '.verity-mind']);

export function validateRenderedConfig(model: InternalConfigModel, ignore: string[]): ConfigIssue[] {
  const issues: ConfigIssue[] = [];

  for (const rule of model.rules) {
    if (rule.description.trim().length === 0) {
      issues.push({ level: 'error', file: `rule:${rule.name}`, message: 'rule is missing a description' });
    }
    if (rule.body.trim().length === 0) {
      issues.push({ level: 'error', file: `rule:${rule.name}`, message: 'rule body is empty' });
    }
    if (!rule.alwaysApply && rule.globs.length === 0) {
      issues.push({
        level: 'warning',
        file: `rule:${rule.name}`,
        message: 'rule has neither alwaysApply nor globs, so it applies nowhere',
      });
    }
  }

  for (const pattern of ignore) {
    const bare = pattern.replace(/^[/\\]+/, '').replace(/[/\\]+$/, '');
    if (PROTECTED.has(bare) || PROTECTED.has(pattern.replace(/^[/\\]+/i, '').replace(/[/\\]+$/i, ''))) {
      issues.push({
        level: 'error',
        file: 'ignore',
        message: `ignore pattern "${pattern}" would exclude source or project files`,
      });
    }
  }

  if (model.instructions.trim().length === 0) {
    issues.push({ level: 'warning', file: 'instructions', message: 'no agent instructions provided' });
  }

  return issues;
}

export function hasBlockingIssues(issues: ConfigIssue[]): boolean {
  return issues.some((issue) => issue.level === 'error');
}
