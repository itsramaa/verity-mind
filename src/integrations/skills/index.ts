import path from 'node:path';
import { readdir, readFile } from 'node:fs/promises';
import { isDirectory, isFile } from '../../core/fs-atomic.js';
import type { InstallContext } from '../../core/context.js';

/**
 * Existing global skills, discovery only.
 *
 * Find the skills a user already has, never copy them, never overwrite
 * them, never delete them. This module only reads. The registry it returns is
 * what gets recorded in the install state so a later run can spot a conflict
 * before writing anything.
 */

export type SkillRecord = {
  id: string;
  source:
    | 'cursor-global'
    | 'cursor-project'
    /** Cursor's built-in skills, shipped under the user's `~/.cursor/skills-cursor`. */
    | 'cursor-builtin'
    | 'trae-global'
    | 'trae-project'
    | 'agents-global'
    | 'agents-project';
  path: string;
  detected: boolean;
  /** Capabilities declared in SKILL.md frontmatter (e.g., "discovery", "workflow"). */
  capabilities: string[];
};

const DISCOVERY_ROOTS: ReadonlyArray<{ source: SkillRecord['source']; make: (ctx: InstallContext) => string }> = [
  { source: 'cursor-global', make: (ctx) => path.join(ctx.home, '.cursor', 'skills') },
  { source: 'cursor-project', make: (ctx) => path.join(ctx.projectRoot, '.cursor', 'skills') },
  { source: 'cursor-builtin', make: (ctx) => path.join(ctx.home, '.cursor', 'skills-cursor') },
  { source: 'trae-global', make: (ctx) => path.join(ctx.home, '.trae', 'skills') },
  { source: 'trae-project', make: (ctx) => path.join(ctx.projectRoot, '.trae', 'skills') },
  { source: 'agents-global', make: (ctx) => path.join(ctx.home, '.agents', 'skills') },
  { source: 'agents-project', make: (ctx) => path.join(ctx.projectRoot, '.agents', 'skills') },
];

function extractCapabilities(text: string): string[] {
  const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!match || !match[1]) return [];
  const frontmatter = match[1];
  const capsMatch = frontmatter.match(/capabilities:\s*\[([^\]]*)\]/);
  if (!capsMatch || !capsMatch[1]) return [];
  return capsMatch[1].split(',').map((s) => s.trim().replace(/['"]/g, '')).filter(Boolean);
}

export async function discoverSkills(ctx: InstallContext): Promise<SkillRecord[]> {
  const found: SkillRecord[] = [];
  for (const root of DISCOVERY_ROOTS) {
    const base = root.make(ctx);
    if (!(await isDirectory(base))) continue;
    let entries: string[];
    try {
      entries = await readdir(base);
    } catch {
      continue;
    }
    for (const entry of entries.sort()) {
      const skillDir = path.join(base, entry);
      const skillFile = path.join(skillDir, 'SKILL.md');
      const present = (await isFile(skillFile)) || (await isFile(path.join(skillDir, 'skill.md')));
      let capabilities: string[] = [];
      if (present) {
        try {
          const text = await readFile(skillFile, 'utf8');
          capabilities = extractCapabilities(text);
        } catch {
          // SKILL.md not readable, leave empty
        }
      }
      found.push({
        id: entry,
        source: root.source,
        path: skillFile,
        detected: present,
        capabilities,
      });
    }
  }
  return found;
}

/** Filter skills by capability. */
export function filterSkillsByCapability(skills: SkillRecord[], capability: string): SkillRecord[] {
  return skills.filter((s) => s.capabilities.includes(capability));
}