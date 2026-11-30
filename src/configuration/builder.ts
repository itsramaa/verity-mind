import path from 'node:path';
import YAML from 'yaml';
import type { InstallContext } from '../core/context.js';
import { COMPONENTS, componentSourcePath } from '../core/registry.js';
import { readTextIfExists } from '../core/fs-atomic.js';
import type { AgentRule, InternalConfigModel } from './model.js';
import { nowIso } from './model.js';

/**
 * Build the internal configuration model.
 *
 * The model is the single source that every renderer consumes. Rules come from
 * the shipped rule assets, instructions are a starter `AGENTS.md` body, and the
 * ignore set is a small safe default that never excludes source.
 */

export interface BuildOptions {
  /** Additional ignore patterns discovered in a `full` run. */
  extraIgnore?: string[];
}

export async function buildConfigModel(ctx: InstallContext, options: BuildOptions = {}): Promise<InternalConfigModel> {
  const rules: AgentRule[] = [];

  for (const component of COMPONENTS.filter((entry) => entry.kind === 'rule')) {
    const file = componentSourcePath(ctx, component);
    const text = await readTextIfExists(file);
    if (text === null) continue;
    rules.push(parseRuleFile(ruleName(component.installName), text));
  }

  const ignore = [
    'node_modules/',
    'dist/',
    '.verity-mind/state/',
    '.verity-mind/manifest.json',
    '.verity-mind/backups/',
    ...(options.extraIgnore ?? []),
  ];

  return {
    instructions: defaultInstructions(),
    rules,
    ignore: ignore.map((pattern) => ({ pattern, source: 'verity-mind' })),
    metadata: { generatedAt: nowIso(), generator: 'verity-mind', version: ctx.productVersion },
  };
}

function ruleName(installName: string): string {
  return installName.replace(/\.(mdc|md)$/i, '');
}

/** Split a rule file into frontmatter metadata and body. */
export function parseRuleFile(name: string, text: string): AgentRule {
  const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  let description = name;
  let globs: string[] = [];
  let alwaysApply = false;
  let body = text;

  if (match !== null && match[1] !== undefined) {
    const frontmatter = match[1];
    body = text.slice(match[0].length);
    const parsed = YAML.parse(frontmatter) as Record<string, unknown> | null;
    if (parsed !== null) {
      if (typeof parsed.description === 'string') description = parsed.description;
      const globsValue = parsed.globs;
      if (Array.isArray(globsValue)) globs = globsValue.map(String);
      else if (typeof globsValue === 'string') globs = globsValue.split(',').map((value) => value.trim()).filter(Boolean);
      if (typeof parsed.alwaysApply === 'boolean') alwaysApply = parsed.alwaysApply;
    }
  }

  return { name, description, globs, alwaysApply, body: body.trim() };
}

function defaultInstructions(): string {
  const generated = new Date().toISOString();
  return [
    '# Agent instructions',
    '',
    'These instructions come from VERITY MIND and apply to all engineering work in this project.',
    '',
    '## Working rules',
    '',
    '1. Understand the existing code and its contracts before changing them.',
    '2. Reuse what already exists; do not duplicate a tool, rule, or integration.',
    '3. Attach evidence to important claims, or label a claim a hypothesis.',
    '4. Never destroy or overwrite user content without asking; unused is not dead.',
    '',
    '## Project knowledge base (.verity-mind/)',
    '',
    'VERITY MIND keeps a structured knowledge base under `.verity-mind/` (config, architecture, domains, contracts, testing, decisions, knowledge). It is **user-owned** - tooling may seed and refresh it but must never clobber files you edit.',
    '',
    '- `verity-mind init` seeds it once.',
    '- `verity-mind update` refreshes it and marks what has gone stale (recorded in `.verity-mind/state/update.yml`); it never deletes your files.',
    '- `verity-mind doctor` validates the knowledge base and the test suite before you trust the machine.',
    '- The create/read/update/delete contract for each `.verity-mind/` file class is `lifecycle.yml`, shipped with the `/verity` skill - read it before touching those files.',
    '',
    '## Before you call work complete',
    '',
    'A task is done only when its checks have actually run and passed. Run the two gate checks and attach a status (`VERIFIED`, `FAILED`, `BLOCKED`, `UNVERIFIED`, `NOT_APPLICABLE`):',
    '- `knowledge-validator` - the `.verity-mind/` knowledge docs are well-formed.',
    '- `stale-test-checker` - the test suite still matches its source.',
    '',
    '`verity-mind doctor` runs both and fails loudly if the knowledge base is broken. **A check you did not run is not evidence - claiming completion without running it makes the claim a lie.**',
    '',
    'These checks are only as real as their enforcement: the agent rules mandate them, the installed `/verity` skill ships the `scripts/` and `lifecycle.yml`, and `verity-mind doctor` / `update` run them. If one of those links is missing, say the work is `UNVERIFIED`, not complete.',
    '',
    `Generated by verity-mind on ${generated}.`,
  ].join('\n');
}

export function defaultIgnorePatterns(): string[] {
  return ['node_modules/', 'dist/', '.verity-mind/state/', '.verity-mind/manifest.json', '.verity-mind/backups/'];
}

export function ignoreFilePatterns(model: InternalConfigModel): string[] {
  return model.ignore.map((entry) => entry.pattern);
}

export function rulePaths(model: InternalConfigModel): string[] {
  return model.rules.map((rule) => path.posix.join('rules', `${rule.name}.mdc`));
}
