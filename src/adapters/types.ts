import path from 'node:path';
import type { InstallContext, InstallScope } from '../core/context.js';
import { intelligenceDir } from '../core/paths.js';
import type { ComponentKind } from '../core/registry.js';

/**
 * An adapter translates "VERITY MIND has a skill and two rules" into the
 * concrete file paths one specific agent reads. Everything agent-specific is
 * confined to this interface, so adding an agent never touches the installer.
 */

export interface DetectionResult {
  detected: boolean;
  /** What was actually found: paths that exist, env vars that are set. */
  evidence: string[];
  note?: string;
}

export interface AdapterCapabilities {
  skills: boolean;
  rules: boolean;
  templates: boolean;
  hooks: boolean;
}

export interface AdapterTargets {
  /** Directory that receives one subdirectory per skill. */
  skillsDir: string | null;
  /** Directory that receives one file per rule. */
  rulesDir: string | null;
  /** Directory that receives one file per slash command, if the agent has them. */
  commandsDir: string | null;
  /** Directory that receives the seeded project intelligence tree. */
  templatesDir: string | null;
  /** JSON config file that hook entries are merged into, if the agent has one. */
  hooksFile: string | null;
}

export interface AgentAdapter {
  id: string;
  displayName: string;
  docsUrl: string;
  /**
   * `false` means the agent is recognised (so `doctor` can tell the user it was
   * seen) but cannot be installed for by this version. Nothing pretends to
   * support an agent it does not.
   */
  supported: boolean;
  unsupportedReason?: string;
  capabilities: AdapterCapabilities;
  detect(ctx: InstallContext): Promise<DetectionResult>;
  targets(ctx: InstallContext, scope: InstallScope): AdapterTargets;
  /** Final installed file name for a rule or hook patch. */
  fileNameFor(kind: ComponentKind, baseName: string): string;
}

/** Home-relative path helper so adapters read as documentation. */
export function inHome(ctx: InstallContext, ...parts: string[]): string {
  return path.join(ctx.home, ...parts);
}

/** Project-relative path helper. */
export function inProject(ctx: InstallContext, ...parts: string[]): string {
  return path.join(ctx.projectRoot, ...parts);
}

export function intelligenceTarget(scope: InstallScope, ctx: InstallContext): string | null {
  return scope === 'project' ? intelligenceDir(ctx.projectRoot) : null;
}

/** Identity `fileNameFor`: used by adapters that do not rename anything. */
export function keepFileName(_kind: ComponentKind, baseName: string): string {
  return baseName;
}
