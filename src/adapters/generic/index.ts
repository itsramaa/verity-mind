import path from 'node:path';
import { isDirectory } from '../../core/fs-atomic.js';
import type { InstallContext, InstallScope } from '../../core/context.js';
import { intelligenceDir } from '../../core/paths.js';
import {
  inHome,
  inProject,
  keepFileName,
  type AdapterTargets,
  type AgentAdapter,
  type DetectionResult,
} from '../types.js';

/**
 * Generic Agent Skills adapter.
 *
 * Reads the remaining discovery locations - `~/.agents/skills/` and
 * `.agents/skills/` - which are the agent-neutral locations rather than any one
 * product's. It has no rules directory of its own and no hooks file, so those
 * capabilities are reported as absent instead of guessed at.
 *
 * Deliberately not "always detected": creating `~/.agents/` on a machine where
 * nothing reads it would be litter. The installer fails with a clear message
 * when no adapter is detected, and `--agent generic` forces this one.
 */

async function detect(ctx: InstallContext): Promise<DetectionResult> {
  const evidence: string[] = [];

  if (await isDirectory(inHome(ctx, '.agents'))) {
    evidence.push(`~/.agents exists (${inHome(ctx, '.agents')})`);
  }
  if (await isDirectory(inProject(ctx, '.agents'))) {
    evidence.push(`.agents exists in this project (${inProject(ctx, '.agents')})`);
  }

  return {
    detected: evidence.length > 0,
    evidence,
    ...(evidence.length === 0
      ? { note: 'Neither ~/.agents nor ./.agents exists, so there is no agent-neutral skill root here.' }
      : {}),
  };
}

function targets(ctx: InstallContext, scope: InstallScope): AdapterTargets {
  const base = scope === 'global' ? inHome(ctx, '.agents') : inProject(ctx, '.agents');
  return {
    skillsDir: path.join(base, 'skills'),
    rulesDir: path.join(base, 'rules'),
    commandsDir: null,
    templatesDir: scope === 'project' ? intelligenceDir(ctx.projectRoot) : null,
    hooksFile: null,
  };
}

export const genericAdapter: AgentAdapter = {
  id: 'generic',
  displayName: 'Agent Skills (agent-neutral locations)',
  docsUrl: 'https://agents.md',
  supported: true,
  capabilities: { skills: true, rules: true, templates: true, hooks: false },
  detect,
  targets,
  fileNameFor: keepFileName,
};
