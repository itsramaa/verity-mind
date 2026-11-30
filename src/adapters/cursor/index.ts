import { isDirectory, isFile } from '../../core/fs-atomic.js';
import type { InstallContext, InstallScope } from '../../core/context.js';
import {
  inHome,
  inProject,
  intelligenceTarget,
  type AdapterTargets,
  type AgentAdapter,
  type DetectionResult,
} from '../types.js';

/**
 * Cursor adapter.
 *
 * Paths follow the discovery locations, which list
 * `~/.cursor/skills/` and `.cursor/skills/` as the skill roots. Cursor has
 * changed where it looks for rules and hooks across releases, so those paths are
 * treated as candidates rather than certainties: `doctor` prints the exact
 * resolved paths and whether anything is already there, and the installer only
 * writes after the plan has been shown. Anything that cannot be verified against
 * a specific Cursor version is reported as needing verification.
 */

const DOCS_URL = 'https://cursor.com/docs';
const RULE_EXTENSION = '.mdc';

function scopeRoot(ctx: InstallContext, scope: InstallScope): (parts: string[]) => string {
  return scope === 'global'
    ? (parts) => inHome(ctx, ...parts)
    : (parts) => inProject(ctx, ...parts);
}

async function detect(ctx: InstallContext): Promise<DetectionResult> {
  const evidence: string[] = [];

  if (await isDirectory(inHome(ctx, '.cursor'))) {
    evidence.push(`~/.cursor exists (${inHome(ctx, '.cursor')})`);
  }
  if (await isDirectory(inProject(ctx, '.cursor'))) {
    evidence.push(`.cursor exists in this project (${inProject(ctx, '.cursor')})`);
  }
  const termProgram = ctx.env.TERM_PROGRAM;
  if (typeof termProgram === 'string' && termProgram.toLowerCase() === 'cursor') {
    evidence.push('TERM_PROGRAM=cursor (running inside the Cursor terminal)');
  }
  if (typeof ctx.env.CURSOR_TRACE_ID === 'string' && ctx.env.CURSOR_TRACE_ID.length > 0) {
    evidence.push('CURSOR_TRACE_ID is set (Cursor-injected environment variable)');
  }

  return {
    detected: evidence.length > 0,
    evidence,
    ...(evidence.length === 0
      ? { note: 'No Cursor directory or Cursor-injected environment variable was found.' }
      : {}),
  };
}

function targets(ctx: InstallContext, scope: InstallScope): AdapterTargets {
  const root = scopeRoot(ctx, scope);
  return {
    skillsDir: root(['.cursor', 'skills']),
    rulesDir: root(['.cursor', 'rules']),
    commandsDir: null,
    templatesDir: intelligenceTarget(scope, ctx),
    hooksFile: root(['.cursor', 'hooks.json']),
  };
}

export const cursorAdapter: AgentAdapter = {
  id: 'cursor',
  displayName: 'Cursor',
  docsUrl: DOCS_URL,
  supported: true,
  capabilities: { skills: true, rules: true, templates: true, hooks: true },
  detect,
  targets,
  fileNameFor(kind, baseName) {
    if (kind !== 'rule') return baseName;
    return baseName.toLowerCase().endsWith(RULE_EXTENSION)
      ? baseName
      : `${baseName.replace(/\.md$/i, '')}${RULE_EXTENSION}`;
  },
};

/** Whether the resolved hooks file already exists, for `doctor`. */
export async function cursorHooksFileExists(ctx: InstallContext, scope: InstallScope): Promise<boolean> {
  const file = targets(ctx, scope).hooksFile;
  return file !== null && (await isFile(file));
}
