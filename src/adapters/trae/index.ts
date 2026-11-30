import path from 'node:path';
import { isDirectory, isFile } from '../../core/fs-atomic.js';
import type { InstallContext, InstallScope } from '../../core/context.js';
import {
  inHome,
  inProject,
  intelligenceTarget,
  keepFileName,
  type AdapterTargets,
  type AgentAdapter,
  type DetectionResult,
} from '../types.js';

/**
 * Trae IDE adapter.
 *
 * Trae keeps everything agent-specific under a single `.trae/` directory, and
 * the layout is documented, not guessed:
 *
 * - Skills:   `.trae/skills/<name>/SKILL.md` (project), `~/.trae/skills` (global).
 * - Rules:    `.trae/rules/*.md` (project), `~/.trae/user_rules` (global) - note
 *             the global rules directory has a different name from the project one.
 * - Commands: `.trae/commands/*.md` (project), `~/.trae/commands` (global).
 * - Hooks:    `.trae/hooks.json` (project and global), in Trae's own schema.
 *
 * Rules and commands are plain Markdown with YAML frontmatter, so they keep
 * their `.md` extension. Trae also imports a project-root `AGENTS.md` and a
 * `.agents/skills/` directory; those are handled by the renderer and the generic
 * adapter respectively, not by renaming anything here.
 */

const DOCS_URL = 'https://docs.trae.ai/ide/skills';

/** Root of the `.trae/` directory for the active scope. */
function traeRoot(ctx: InstallContext, scope: InstallScope): string {
  return scope === 'global' ? inHome(ctx, '.trae') : inProject(ctx, '.trae');
}

async function detect(ctx: InstallContext): Promise<DetectionResult> {
  const evidence: string[] = [];

  if (await isDirectory(inHome(ctx, '.trae'))) {
    evidence.push(`~/.trae exists (${inHome(ctx, '.trae')})`);
  }
  if (await isDirectory(inProject(ctx, '.trae'))) {
    evidence.push(`.trae exists in this project (${inProject(ctx, '.trae')})`);
  }

  return {
    detected: evidence.length > 0,
    evidence,
    ...(evidence.length === 0
      ? { note: 'Neither ~/.trae nor ./.trae exists, so there is no Trae environment here.' }
      : {}),
  };
}

function targets(ctx: InstallContext, scope: InstallScope): AdapterTargets {
  const root = traeRoot(ctx, scope);
  return {
    skillsDir: path.join(root, 'skills'),
    // Global Trae rules live under `user_rules`, not `rules`; project rules use
    // `.trae/rules`. Both are documented paths, so the directory name follows scope.
    rulesDir: path.join(root, scope === 'global' ? 'user_rules' : 'rules'),
    commandsDir: path.join(root, 'commands'),
    templatesDir: intelligenceTarget(scope, ctx),
    hooksFile: path.join(root, 'hooks.json'),
  };
}

export const traeAdapter: AgentAdapter = {
  id: 'trae',
  displayName: 'Trae IDE',
  docsUrl: DOCS_URL,
  supported: true,
  capabilities: { skills: true, rules: true, templates: true, hooks: true },
  detect,
  targets,
  fileNameFor: keepFileName,
};

/** Whether the resolved hooks file already exists, for `doctor`. */
export async function traeHooksFileExists(ctx: InstallContext, scope: InstallScope): Promise<boolean> {
  const file = targets(ctx, scope).hooksFile;
  return file !== null && (await isFile(file));
}

/** The directory slate commands land in, exposed for tests and diagnostics. */
export function traeCommandsDir(ctx: InstallContext, scope: InstallScope): string {
  const dir = targets(ctx, scope).commandsDir;
  if (dir === null) throw new Error('Trae always has a commands directory.');
  return dir;
}
