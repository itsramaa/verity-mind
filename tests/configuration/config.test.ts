import { describe, expect, it } from 'vitest';
import { CursorConfigRenderer } from '../../src/adapters/cursor/renderer.js';
import { GenericConfigRenderer } from '../../src/adapters/generic/renderer.js';
import { parseRuleFile } from '../../src/configuration/builder.js';
import { isNoChange, lineDiff } from '../../src/configuration/diff.js';
import { contributedIgnorePatterns, mergeIgnore, ownershipAfterMerge, upsertSection } from '../../src/configuration/merge.js';
import { classifyOwnership } from '../../src/configuration/ownership.js';
import { renderMdc } from '../../src/configuration/renderer.js';
import type { InternalConfigModel } from '../../src/configuration/model.js';
import { validateRenderedConfig, hasBlockingIssues } from '../../src/configuration/validator.js';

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
  it('adds our patterns and preserves the user lines', () => {
    const merged = mergeIgnore('# mine\nbuild/\n', ['node_modules/', 'dist/']);
    expect(merged).toContain('build/');
    expect(merged).toContain('node_modules/');
    expect(contributedIgnorePatterns(merged)).toEqual(['node_modules/', 'dist/']);
  });

  it('does not duplicate a pattern the user already has', () => {
    const merged = mergeIgnore('node_modules/\n', ['node_modules/', 'dist/']);
    expect(contributedIgnorePatterns(merged)).toEqual(['dist/']);
  });

  it('creates the file when it does not exist', () => {
    const merged = mergeIgnore(null, ['dist/']);
    expect(contributedIgnorePatterns(merged)).toEqual(['dist/']);
  });
});

describe('upsertSection', () => {
  it('appends a section to a user document', () => {
    const result = upsertSection('# My notes\nkeep me\n', 'OUR CONTENT');
    expect(result).toContain('keep me');
    expect(result).toContain('OUR CONTENT');
  });

  it('replaces our previous section instead of stacking duplicates', () => {
    const first = upsertSection(null, 'v1');
    const second = upsertSection(first, 'v2');
    expect(second.match(/__verityMind:start/g)).toHaveLength(1);
    expect(second).toContain('v2');
    expect(second).not.toContain('v1');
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
  it('cursor renders .mdc with frontmatter and a .cursorignore', () => {
    const renderer = new CursorConfigRenderer();
    const files = renderer.render(model());
    const mdc = files.find((file) => file.path.endsWith('.mdc'));
    expect(mdc?.content).toContain('description: core discipline');
    expect(mdc?.content).toContain('alwaysApply: true');
    expect(files.find((file) => file.path === '.cursorignore')?.strategy).toBe('merge-union');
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
