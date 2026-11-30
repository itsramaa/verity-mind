import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { CursorConfigRenderer } from '../../src/adapters/cursor/renderer.js';
import { GenericConfigRenderer } from '../../src/adapters/generic/renderer.js';
import { OpenCodeConfigRenderer } from '../../src/adapters/opencode/renderer.js';
import { parseRuleFile } from '../../src/configuration/builder.js';
import { isNoChange, lineDiff } from '../../src/configuration/diff.js';
import { planConfiguration } from '../../src/configuration/manager.js';
import { mergeIgnore, ownershipAfterMerge, upsertSection, upsertSections } from '../../src/configuration/merge.js';
import { resolveConfigurationManagement } from '../../src/configuration/modes.js';
import { classifyOwnership } from '../../src/configuration/ownership.js';
import { rendererFor } from '../../src/configuration/renderers.js';
import { renderInstructionSectionsAsMap, renderMdc } from '../../src/configuration/renderer.js';
import type { InternalConfigModel } from '../../src/configuration/model.js';
import { validateRenderedConfig, hasBlockingIssues } from '../../src/configuration/validator.js';
import { createContext } from '../../src/core/context.js';
import { repoRoot } from '../helpers.js';

function model(overrides: Partial<InternalConfigModel> = {}): InternalConfigModel {
  return {
    instructions: 'Project rules here.',
    rules: [{ name: 'core', description: 'core discipline', globs: ['**/*'], alwaysApply: true, body: 'Rule body.' }],
    ignore: [
      { pattern: 'node_modules/', source: 'verity-mind' },
      { pattern: 'dist/', source: 'verity-mind' },
    ],
    metadata: { generatedAt: 'now', generator: 'verity-mind', version: '0.1.0' },
    ...overrides,
  };
}

describe('mergeIgnore', () => {
  it('adds our patterns as plain lines and preserves the user lines', () => {
    const merged = mergeIgnore('# mine\nbuild/\n', ['node_modules/', 'dist/']);
    expect(merged).toContain('build/');
    expect(merged).toContain('node_modules/');
    expect(merged).toContain('dist/');
    // Patterns are written plainly so they actually take effect in an ignore file.
    expect(merged).not.toContain('# __verityMind:');
  });

  it('does not duplicate a pattern the user already has', () => {
    const merged = mergeIgnore('node_modules/\n', ['node_modules/', 'dist/']);
    const occurrences = merged.split('\n').filter((line) => line.trim() === 'node_modules/').length;
    expect(occurrences).toBe(1);
    expect(merged).toContain('dist/');
  });

  it('creates the file when it does not exist', () => {
    const merged = mergeIgnore(null, ['dist/']);
    expect(merged).toContain('dist/');
  });

  it('strips legacy commented-out marker lines and re-adds them plainly', () => {
    const legacy = '# __verityMind: node_modules/\n# __verityMind: dist/\n';
    const merged = mergeIgnore(legacy, ['node_modules/', 'dist/', 'build/']);
    expect(merged).not.toContain('# __verityMind:');
    const nodeModulesCount = merged.split('\n').filter((line) => line.trim() === 'node_modules/').length;
    expect(nodeModulesCount).toBe(1);
    expect(merged).toContain('build/');
  });
});

describe('upsertSection', () => {
  it('appends a section to a user document (per-rule fence)', () => {
    const result = upsertSection('# My notes\nkeep me\n', 'core', 'OUR CONTENT');
    expect(result).toContain('keep me');
    expect(result).toContain('OUR CONTENT');
    expect(result).toContain('<!-- __verityMind:start:core v1 -->');
  });

  it('replaces our previous section instead of stacking duplicates', () => {
    const first = upsertSection(null, 'core', 'body-v1');
    const second = upsertSection(first, 'core', 'body-v2');
    expect(second.match(/__verityMind:start/g)).toHaveLength(1);
    expect(second).toContain('body-v2');
    expect(second).not.toContain('body-v1');
  });

  it('creates a per-rule fence with version', () => {
    const result = upsertSection(null, 'core', 'Rule body', '1');
    expect(result).toContain('<!-- __verityMind:start:core v1 -->');
    expect(result).toContain('Rule body');
    expect(result).toContain('<!-- __verityMind:end:core -->');
  });

  it('replaces a specific rule section without affecting others', () => {
    const sections = new Map([
      ['core', { body: 'Core rule', version: '1' }],
      ['verity-verification', { body: 'Verification rule', version: '1' }],
    ]);
    let doc = upsertSections(null, sections);
    expect(doc).toContain('Core rule');
    expect(doc).toContain('Verification rule');
    
    // Replace only core rule
    const newSections = new Map([['core', { body: 'Updated core', version: '2' }]]);
    doc = upsertSections(doc, newSections);
    expect(doc).toContain('Updated core');
    expect(doc).toContain('Verification rule');
    expect(doc).not.toContain('Core rule');
  });

  it('migrates legacy fence to per-rule on first write', () => {
    const legacy = '# My notes\n<!-- __verityMind:start -->\nOld content\n<!-- __verityMind:end -->\n';
    const result = upsertSection(legacy, 'core', 'New core');
    // Legacy section should be replaced
    expect(result).not.toContain('Old content');
    expect(result).toContain('New core');
    expect(result).toContain('<!-- __verityMind:start:core v1 -->');
  });
});

describe('diffs and ownership', () => {
  it('lineDiff reports added and removed lines', () => {
    const diff = lineDiff('a\nb', 'a\nc');
    expect(diff.removed).toEqual(['b']);
    expect(diff.added).toEqual(['c']);
    expect(isNoChange(diff)).toBe(false);
  });

  it('classifyOwnership treats an absent file as ours', () => {
    expect(classifyOwnership(null, false)).toBe('verity-mind');
    expect(classifyOwnership('# user\n', true)).toBe('shared');
  });

  it('ownershipAfterMerge is shared when a file already existed', () => {
    expect(ownershipAfterMerge(null)).toBe('verity-mind');
    expect(ownershipAfterMerge('existing')).toBe('shared');
  });
});

describe('renderers', () => {
  it('cursor renders .mdc with frontmatter, a .cursorignore, and an AGENTS.md baseline', () => {
    const renderer = new CursorConfigRenderer();
    const files = renderer.render(model());
    const mdc = files.find((file) => file.path.endsWith('.mdc'));
    expect(mdc?.content).toContain('description: core discipline');
    expect(mdc?.content).toContain('alwaysApply: true');
    expect(files.find((file) => file.path === '.cursorignore')?.strategy).toBe('merge-union');
    const agents = files.find((file) => file.path === 'AGENTS.md');
    expect(agents?.strategy).toBe('upsert-section');
    expect(renderer.hasInstructions).toBe(true);
  });

  it('generic renders an AGENTS.md and no ignore file', () => {
    const renderer = new GenericConfigRenderer();
    const files = renderer.render(model());
    expect(files.map((file) => file.path)).toEqual(['AGENTS.md']);
    expect(files[0]?.strategy).toBe('upsert-section');
  });

  it('renderMdc collapses the description to one line', () => {
    const content = renderMdc({ name: 'x', description: 'a  b', globs: [], alwaysApply: false, body: 'body' });
    expect(content).toContain('description: a b');
  });
});

describe('AGENTS.md scope gating (P2-H)', () => {
  it('emits AGENTS.md for a project install and omits it for a global one (cursor)', () => {
    const projectPaths = new CursorConfigRenderer('project').render(model()).map((file) => file.path);
    const globalPaths = new CursorConfigRenderer('global').render(model()).map((file) => file.path);
    expect(projectPaths).toContain('AGENTS.md');
    expect(globalPaths).not.toContain('AGENTS.md');
    // The native rules and ignore file are still written at both scopes.
    expect(globalPaths).toContain('.cursorignore');
    expect(globalPaths.some((file) => file.endsWith('.mdc'))).toBe(true);
  });

  it('emits nothing for a global generic install and AGENTS.md for a project one', () => {
    expect(new GenericConfigRenderer('global').render(model())).toEqual([]);
    expect(new GenericConfigRenderer('project').render(model()).map((file) => file.path)).toEqual(['AGENTS.md']);
  });

  it('keeps the ignore file but drops AGENTS.md for a global opencode install', () => {
    expect(new OpenCodeConfigRenderer('global').render(model()).map((file) => file.path)).toEqual(['.ignore']);
    expect(new OpenCodeConfigRenderer('project').render(model()).map((file) => file.path)).toEqual(['AGENTS.md', '.ignore']);
  });

  it('threads the scope through rendererFor for every adapter', () => {
    for (const id of ['cursor', 'trae', 'opencode', 'generic']) {
      const paths = rendererFor(id, 'global').render(model()).map((file) => file.path);
      expect(paths, `${id} must not emit AGENTS.md at global scope`).not.toContain('AGENTS.md');
    }
    expect(rendererFor('cursor', 'project').render(model()).map((file) => file.path)).toContain('AGENTS.md');
  });
});

describe('shipped rule assets (P1-C)', () => {
  const shippedRules = ['verity-core', 'verity-verification', 'verity-ownership'];

  it('marks every shipped rule alwaysApply so it stays active in Cursor and Trae', () => {
    for (const name of shippedRules) {
      const file = path.join(repoRoot(), 'assets', 'rules', `${name}.md`);
      const rule = parseRuleFile(name, readFileSync(file, 'utf8'));
      expect(rule.alwaysApply, `${name} should be alwaysApply: true`).toBe(true);
      expect(rule.globs.length, `${name} should declare globs`).toBeGreaterThan(0);
    }
  });
});

describe('instruction sections (preamble injection)', () => {
  it('carries the preamble as an agent-instructions section plus one per rule', () => {
    const sections = renderInstructionSectionsAsMap(model());
    expect(sections.get('agent-instructions')?.body).toBe('Project rules here.');
    expect([...sections.keys()]).toEqual(['agent-instructions', 'core']);
  });

  it('writes the preamble inside its own fence', () => {
    const doc = upsertSections(null, renderInstructionSectionsAsMap(model()));
    expect(doc).toContain('<!-- __verityMind:start:agent-instructions v1 -->');
    expect(doc).toContain('Project rules here.');
    expect(doc).toContain('<!-- __verityMind:end:agent-instructions -->');
  });

  it('replaces the preamble in place without stacking duplicate fences', () => {
    const first = upsertSections(null, renderInstructionSectionsAsMap(model()));
    const second = upsertSections(first, renderInstructionSectionsAsMap(model({ instructions: 'Updated preamble.' })));
    expect(second.match(/__verityMind:start:agent-instructions/g)).toHaveLength(1);
    expect(second).toContain('Updated preamble.');
    expect(second).not.toContain('Project rules here.');
  });

  it('preserves user content outside the fences', () => {
    const merged = upsertSections('# My notes\nkeep me\n', renderInstructionSectionsAsMap(model()));
    expect(merged).toContain('keep me');
    expect(merged).toContain('Project rules here.');
  });
});

describe('AGENTS.md consent', () => {
  it('merges into an existing user AGENTS.md without overwriting it, and flags consent', async () => {
    const dir = mkdtempSync(path.join(os.tmpdir(), 'vm-agents-'));
    writeFileSync(path.join(dir, 'AGENTS.md'), '# My notes\nkeep me\n');
    const ctx = createContext({ home: dir, projectRoot: dir, packageRoot: repoRoot(), interactive: false, assumeYes: true });
    const outcome = await planConfiguration(ctx, dir, new CursorConfigRenderer(), model(), resolveConfigurationManagement({ mode: 'manual' }), {
      dryRun: false,
      assumeYes: true,
      interactive: false,
    });
    const agents = outcome.proposals.find((proposal) => proposal.relPath === 'AGENTS.md');
    expect(agents?.requiresConsent).toBe(true);
    expect(agents?.destructive).toBe(false);
    expect(agents?.proposed).toContain('keep me');
    expect(agents?.proposed).toContain('__verityMind:start:core');
  });

  it('does not apply a consent file without an explicit yes', async () => {
    const dir = mkdtempSync(path.join(os.tmpdir(), 'vm-agents-'));
    writeFileSync(path.join(dir, 'AGENTS.md'), '# My notes\nkeep me\n');
    const ctx = createContext({ home: dir, projectRoot: dir, packageRoot: repoRoot(), interactive: false, assumeYes: false });
    const outcome = await planConfiguration(ctx, dir, new CursorConfigRenderer(), model(), resolveConfigurationManagement({ mode: 'manual' }), {
      dryRun: false,
      assumeYes: false,
      interactive: false,
    });
    const agents = outcome.proposals.find((proposal) => proposal.relPath === 'AGENTS.md');
    expect(agents?.willApply).toBe(false);
  });
});

describe('validator', () => {
  it('flags an ignore pattern that would exclude source', () => {
    const issues = validateRenderedConfig(model(), ['src', 'node_modules/']);
    expect(hasBlockingIssues(issues)).toBe(true);
  });

  it('accepts a safe configuration', () => {
    const issues = validateRenderedConfig(model(), ['node_modules/', 'dist/']);
    expect(hasBlockingIssues(issues)).toBe(false);
  });

  it('flags a rule with no applicable scope', () => {
    const m = model({ rules: [{ name: 'r', description: 'd', globs: [], alwaysApply: false, body: 'b' }] });
    expect(validateRenderedConfig(m, []).some((issue) => issue.level === 'warning')).toBe(true);
  });
});

describe('parseRuleFile', () => {
  it('splits frontmatter metadata from the body', () => {
    const rule = parseRuleFile('verity-core', '---\ndescription: The core.\nglobs:\n  - "**/*"\nalwaysApply: true\n---\nBody here\n');
    expect(rule.description).toBe('The core.');
    expect(rule.globs).toEqual(['**/*']);
    expect(rule.alwaysApply).toBe(true);
    expect(rule.body).toBe('Body here');
  });

  it('falls back to the file name when there is no frontmatter', () => {
    const rule = parseRuleFile('plain', 'Just a body.');
    expect(rule.name).toBe('plain');
    expect(rule.description).toBe('plain');
    expect(rule.body).toBe('Just a body.');
  });
});
