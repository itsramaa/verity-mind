import { isDirectory } from '../../core/fs-atomic.js';
import type { InstallContext, InstallScope } from '../../core/context.js';
import {
  keepFileName,
  type AdapterTargets,
  type AgentAdapter,
  type DetectionResult,
} from '../types.js';

/**
 * OpenCode adapter - recognition only.
 *
 * The roadmap places the OpenCode adapter in v0.6, so this adapter detects
 * the environment and reports it, but refuses to install. Registering it this
 * way means `doctor` can tell the user "OpenCode was found, VERITY MIND cannot
 * install for it yet" and `--agent opencode` fails with that reason, instead of
 * silently doing nothing or writing files OpenCode may not read.
 *
 * The target paths below are placeholders for that future work and are not used
 * by any install path in this version.
 */

const DOCS_URL = 'https://opencode.ai/docs';

async function detect(ctx: InstallContext): Promise<DetectionResult> {
  const evidence: string[] = [];

  if (await isDirectory(`${ctx.home}/.config/opencode`)) {
    evidence.push(`~/.config/opencode exists (${ctx.home}/.config/opencode)`);
  }
  if (await isDirectory(`${ctx.projectRoot}/.opencode`)) {
    evidence.push(`.opencode exists in this project (${ctx.projectRoot}/.opencode)`);
  }

  return {
    detected: evidence.length > 0,
    evidence,
    note: 'Detected for reporting only. Installing for OpenCode is planned for v0.6 and is not implemented.',
  };
}

function targets(_ctx: InstallContext, _scope: InstallScope): AdapterTargets {
  return { skillsDir: null, rulesDir: null, commandsDir: null, templatesDir: null, hooksFile: null };
}

export const opencodeAdapter: AgentAdapter = {
  id: 'opencode',
  displayName: 'OpenCode',
  docsUrl: DOCS_URL,
  supported: false,
  unsupportedReason: 'The OpenCode adapter is planned for v0.6 (roadmap §19) and is not implemented in v0.1.',
  capabilities: { skills: false, rules: false, templates: false, hooks: false },
  detect,
  targets,
  fileNameFor: keepFileName,
};
