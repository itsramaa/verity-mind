// @ts-nocheck
/**
 * Safe merge for files VERITY MIND shares with the user.
 *
 * These helpers add or replace only VERITY MIND's own content and never touch
 * lines the user wrote. Two patterns are used:
 *
 * - **Union merge** for ignore files: add our patterns if missing, keep the
 *   user's untouched, remove nothing.
 * - **Fenced section** for instruction files: our content lives between two
 *   marker fences; we replace the section in place, leaving the rest untouched.
 *
 * The new per-rule fence format is:
 *   <!-- __verityMind:start:rule-name v1 -->
 *   ... rule content ...
 *   <!-- __verityMind:end:rule-name -->
 *
 * This allows each rule to be updated independently without clobbering others.
 * Backward compatible with the old single fence format.
 */

import { classifyOwnership, type Ownership } from './ownership.js';

/** Our lines in an ignore file are prefixed so they can be found and removed later. */
export const IGNORE_MARKER = '# __verityMind:';

/** Merge our ignore patterns into an existing ignore file, preserving user lines.
 *
 * Writes plain patterns (no comment prefix) so they take effect in .gitignore/
 * .cursorignore. Legacy marker-prefixed lines from old versions are stripped.
 * Duplicate patterns are not re-added.
 */
export function mergeIgnore(existing: string | null, ours: string[]): string {
  const lines = (existing ?? '').split('\n').map((l) => l.replace(/\r$/, ''));
  // Strip legacy marker lines (old versions prefixed patterns with a comment,
  // which disabled them in ignore files). We now write plain patterns.
  const userLines = lines.filter((line) => {
    const t = line.trim();
    if (t.length === 0) return false;
    if (t.startsWith(IGNORE_MARKER)) return false;
    return true;
  });
  const present = new Set(userLines.map((l) => l.trim()));
  const add = ours.filter((p) => !present.has(p.trim()));

  const parts = [...userLines];
  if (add.length > 0) {
    if (parts.length > 0) parts.push('');
    parts.push(...add);
  }
  return parts.join('\n').replace(/\n{3,}/g, '\n\n') + '\n';
}

/** The ignore patterns we contributed, read back from a file.
 *
 * With plain patterns this can no longer distinguish our patterns from user
 * lines. Kept for backward compatibility but returns an empty array.
 * @deprecated
 */
export function contributedIgnorePatterns(_content: string | null): string[] {
  return [];
}

/**
 * Fence markers for the per-rule section format.
 *
 * Format:
 *   <!-- __verityMind:start:rule-name v1 -->
 *   ... content ...
 *   <!-- __verityMind:end:rule-name -->
 */
export const SECTION_START_PREFIX = '<!-- __verityMind:start:';
export const SECTION_END_PREFIX = '<!-- __verityMind:end:';
export const SECTION_START_LEGACY = '<!-- __verityMind:start -->';
export const SECTION_END_LEGACY = '<!-- __verityMind:end -->';

/** Build the start fence for a rule. */
export function makeSectionStart(ruleName: string, version?: string): string {
  return `${SECTION_START_PREFIX}${ruleName} v${version ?? '1'} -->`;
}

/** Build the end fence for a rule. */
export function makeSectionEnd(ruleName: string): string {
  return `${SECTION_END_PREFIX}${ruleName} -->`;
}

/** Parse a fence line to extract rule name and version. Returns null if not a valid fence. */
export function parseFence(line: string): { type: 'start' | 'end'; ruleName: string; version: string } | null {
  const startMatch = line.match(/^<!--\s*__verityMind:start:([^\s]+)\s+v?(\d+)?\s*-->/);
  if (startMatch) {
    const ruleName = startMatch[1]!;
    const version = startMatch[2] ?? '1';
    return { type: 'start', ruleName, version };
  }
  const endMatch = line.match(/^<!--\s*__verityMind:end:([^\s]+)\s*-->/);
  if (endMatch) {
    return { type: 'end', ruleName: endMatch[1]!, version: '1' };
  }
  return null;
}

/** True if the line is a legacy fence (no rule name). */
export function isLegacyFence(line: string): boolean {
  return line.includes(SECTION_START_LEGACY) || line.includes(SECTION_END_LEGACY);
}

/**
 * Replace (or append) a VERITY MIND fenced section for a specific rule.
 *
 * If a section for this rule already exists, it is replaced in place.
 * If not, the new section is appended at the end of the document.
 * Legacy single-fence format is migrated to per-rule on first write.
 */
export function upsertSection(existing: string | null, ruleName: string, body: string, version?: string): string {
  const base = existing ?? '';
  const lines = base.split('\n');
  const newLines: string[] = [];
  let i = 0;
  let found = false;
  let legacyFound = false;
  const ver: string = version ?? '1';

  // First pass: check for legacy fence
  for (const line of lines) {
    if (line.includes(SECTION_START_LEGACY) || line.includes(SECTION_END_LEGACY)) {
      legacyFound = true;
      break;
    }
  }

  // If legacy format exists, strip it entirely and treat as fresh
  let workingLines = lines;
  if (legacyFound) {
    workingLines = stripLegacySection(lines);
  }

  // Second pass: find and replace the rule's section
  while (i < workingLines.length) {
    const line = workingLines[i];
    const fence = parseFence(line);

    if (fence && fence.type === 'start' && fence.ruleName === ruleName) {
      // Found our rule's start fence - replace until end fence
      found = true;
      newLines.push(makeSectionStart(ruleName, ver));
      newLines.push(body);
      // Skip to end fence
      i++;
      while (i < workingLines.length) {
        const endFence = parseFence(workingLines[i]);
        if (endFence && endFence.type === 'end' && endFence.ruleName === ruleName) {
          newLines.push(makeSectionEnd(ruleName));
          i++;
          break;
        }
        i++;
      }
      continue;
    }
    newLines.push(line);
    i++;
  }

  // If not found, append new section at the end
  if (!found) {
    // Remove trailing empty lines
    while (newLines.length > 0 && newLines[newLines.length - 1].trim() === '') {
      newLines.pop();
    }
    if (newLines.length > 0 && newLines[newLines.length - 1].trim() !== '') {
      newLines.push('');
    }
    newLines.push(makeSectionStart(ruleName, ver));
    newLines.push(body);
    newLines.push(makeSectionEnd(ruleName));
  }

  // Collapse trailing newlines to exactly one so a re-run over our own output
  // is byte-identical (an ever-growing tail would make every run a "change").
  return `${newLines.join('\n').replace(/\n+$/, '')}\n`;
}

/** Strip the legacy single-fence format entirely. */
function stripLegacySection(lines: string[]): string[] {
  const result: string[] = [];
  let inSection = false;
  for (const line of lines) {
    if (line.includes(SECTION_START_LEGACY)) {
      inSection = true;
      continue;
    }
    if (line.includes(SECTION_END_LEGACY)) {
      inSection = false;
      continue;
    }
    if (!inSection) result.push(line);
  }
  return result;
}

/** Strip a specific rule's section (used for removal). */
export function stripSection(base: string, ruleName: string): string {
  const lines = base.split('\n');
  const result: string[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    const fence = parseFence(line);
    if (fence && fence.type === 'start' && fence.ruleName === ruleName) {
      // Skip until end fence
      i++;
      while (i < lines.length) {
        const endFence = parseFence(lines[i]);
        if (endFence && endFence.type === 'end' && endFence.ruleName === ruleName) {
          i++;
          break;
        }
        i++;
      }
      continue;
    }
    result.push(line);
    i++;
  }
  return result.join('\n');
}

/** True when a document already carries a VERITY MIND section (legacy or per-rule). */
export function hasSection(content: string | null): boolean {
  if (content === null) return false;
  return content.includes(SECTION_START_LEGACY) || content.includes(SECTION_START_PREFIX);
}

/**
 * Replace all per-rule sections in a document at once.
 *
 * Takes a map of ruleName -> { body, version } and replaces each section.
 * Sections for rules not in the map are preserved. Legacy sections are stripped.
 */
export function upsertSections(existing: string | null, sections: Map<string, { body: string; version: string }>): string {
  let result = existing ?? '';
  // First, strip any legacy section
  if (hasSection(result)) {
    const lines = result.split('\n');
    let hasLegacy = false;
    for (const line of lines) {
      if (isLegacyFence(line)) {
        hasLegacy = true;
        break;
      }
    }
    if (hasLegacy) {
      result = stripLegacySection(lines).join('\n');
    }
  }
  // Replace each rule's section
  for (const [ruleName, { body, version }] of sections) {
    result = upsertSection(result, ruleName, body, version as string);
  }
  return result;
}

/**
 * Ownership for a file after writing our content into it: a file that existed
 * with user content we did not author is `shared`; a file we created from
 * scratch is `verity-mind`.
 */
export function ownershipAfterMerge(existing: string | null): Ownership {
  return classifyOwnership(existing, existing !== null);
}