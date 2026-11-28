/**
 * A small, dependency-free line diff for showing the user exactly what a
 * configuration change will do (PRD extension §2.3, CFG-03).
 *
 * This is not a full LCS engine; it reports which lines are removed from the
 * current content and which are added, which is what the approval prompt needs.
 * Ordering within each bucket is preserved.
 */

export interface LineDiff {
  added: string[];
  removed: string[];
  /** A compact unified-style rendering of the two buckets. */
  rendered: string;
}

export function lineDiff(existing: string, proposed: string): LineDiff {
  const existingLines = splitLines(existing);
  const proposedLines = splitLines(proposed);

  const existingCounts = countLines(existingLines);
  const proposedCounts = countLines(proposedLines);

  // Cancel out the lines that are common to both (accounting for multiplicity),
  // then whatever is left on each side is, respectively, removed and added.
  const remainingRemoved = new Map<string, number>();
  const remainingAdded = new Map<string, number>();
  for (const [line, count] of existingCounts) {
    const common = Math.min(count, proposedCounts.get(line) ?? 0);
    remainingRemoved.set(line, count - common);
  }
  for (const [line, count] of proposedCounts) {
    const common = Math.min(count, existingCounts.get(line) ?? 0);
    remainingAdded.set(line, count - common);
  }

  const removed: string[] = [];
  for (const line of existingLines) {
    const left = remainingRemoved.get(line) ?? 0;
    if (left > 0) {
      removed.push(line);
      remainingRemoved.set(line, left - 1);
    }
  }
  const added: string[] = [];
  for (const line of proposedLines) {
    const left = remainingAdded.get(line) ?? 0;
    if (left > 0) {
      added.push(line);
      remainingAdded.set(line, left - 1);
    }
  }

  const rendered = [...removed.map((line) => `- ${line}`), ...added.map((line) => `+ ${line}`)].join('\n');

  return { added, removed, rendered };
}

export function isNoChange(diff: LineDiff): boolean {
  return diff.added.length === 0 && diff.removed.length === 0;
}

function splitLines(text: string): string[] {
  return text.length === 0 ? [] : text.split('\n');
}

function countLines(lines: string[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const line of lines) counts.set(line, (counts.get(line) ?? 0) + 1);
  return counts;
}
