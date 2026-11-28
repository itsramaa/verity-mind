/**
 * Safe merge for files VERITY MIND shares with the user (PRD extension §6.2).
 *
 * These helpers add or replace only VERITY MIND's own content and never touch
 * lines the user wrote. Two patterns are used:
 *
 * - **Union merge** for ignore files: add our patterns if missing, keep the
 *   user's untouched, remove nothing.
 * - **Fenced section** for instruction files: our content lives between two
 *   marker fences; we replace the section in place, leaving the rest untouched.
 */

import { classifyOwnership, type Ownership } from './ownership.js';

/** Our lines in an ignore file are prefixed so they can be found and removed later. */
export const IGNORE_MARKER = '# __verityMind:';

/** Merge our ignore patterns into an existing ignore file, preserving user lines. */
export function mergeIgnore(existing: string | null, ours: string[]): string {
  const userLines = (existing ?? '')
    .split('\n')
    .filter((line) => line.trim().length > 0 && !line.trimStart().startsWith(IGNORE_MARKER));
  const present = new Set(userLines.map((line) => line.trim()));
  const add = ours.filter((pattern) => !present.has(pattern.trim()));

  const marked = add.map((pattern) => `${IGNORE_MARKER} ${pattern}`);
  const parts = [userLines.join('\n').trimEnd()];
  if (marked.length > 0) parts.push('', marked.join('\n'));
  return parts.filter((part) => part !== undefined).join('\n').replace(/\n{3,}/g, '\n\n') + '\n';
}

/** The ignore patterns we contributed, read back from a file. */
export function contributedIgnorePatterns(content: string | null): string[] {
  return (content ?? '')
    .split('\n')
    .filter((line) => line.trimStart().startsWith(IGNORE_MARKER))
    .map((line) => line.replace(new RegExp(`^\\s*${IGNORE_MARKER} `), '').trim());
}

/**
 * Replace (or append) a VERITY MIND fenced section in a document.
 *
 * A re-run finds and replaces our previous section instead of stacking
 * duplicates; a user edit to anything outside the fence is preserved.
 */
export const SECTION_START = '<!-- __verityMind:start -->';
export const SECTION_END = '<!-- __verityMind:end -->';

export function upsertSection(existing: string | null, body: string): string {
  const base = stripSection(existing ?? '');
  const trimmed = base.replace(/\n+$/, '');
  return `${trimmed.length > 0 ? `${trimmed}\n\n` : ''}${SECTION_START}\n${body}\n${SECTION_END}\n`;
}

function stripSection(content: string): string {
  const start = content.indexOf(SECTION_START);
  const end = content.indexOf(SECTION_END);
  if (start === -1 || end === -1) return content;
  return `${content.slice(0, start)}${content.slice(end + SECTION_END.length)}`;
}

/** True when a document already carries a VERITY MIND section. */
export function hasSection(content: string | null): boolean {
  return content !== null && content.includes(SECTION_START) && content.includes(SECTION_END);
}

/**
 * Ownership for a file after writing our content into it: a file that existed
 * with user content we did not author is `shared`; a file we created from
 * scratch is `verity-mind`.
 */
export function ownershipAfterMerge(existing: string | null): Ownership {
  return classifyOwnership(existing, existing !== null);
}
