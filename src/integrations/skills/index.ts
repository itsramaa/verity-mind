import path from 'node:path';
import { readdir } from 'node:fs/promises';
import { isDirectory, isFile } from '../../core/fs-atomic.js';
import type { InstallContext } from '../../core/context.js';

/**
 * Existing global skills, discovery only.
 *
 * PRD §10: find the skills a user already has, never copy them, never overwrite
 * them, never delete them. This module only reads. The registry it returns is
 * what gets recorded in the install state so a later run can spot a conflict
 * before writing anything.
 */

export type SkillRecord = {
  id: string;
  source: 'cursor-global' | 'cursor-project' | 'agents-global' | 'agents-project';
  path: string;
  detected: boolean;
};

const DISCOVERY_ROOTS: ReadonlyArray<{ source: SkillRecord['source']; make: (ctx: InstallContext) => string }> = [
  { source: 'cursor-global', make: (ctx) => path.join(ctx.home, '.cursor', 'skills') },
  { source: 'cursor-project', make: (ctx) => path.join(ctx.projectRoot, '.cursor', 'skills') },
  { source: 'agents-global', make: (ctx) => path.join(ctx.home, '.agents', 'skills') },
  { source: 'agents-project', make: (ctx) => path.join(ctx.projectRoot, '.agents', 'skills') },
];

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
      found.push({
        id: entry,
        source: root.source,
        path: skillFile,
        detected: present,
      });
    }
  }
  return found;
}
