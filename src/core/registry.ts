import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { FilesystemError } from './errors.js';
import { pathExists } from './fs-atomic.js';
import type { InstallContext } from './context.js';

/**
 * The catalogue of things the installer can put on a machine.
 *
 * This is a code-level registry rather than a scanned directory because every
 * component needs decisions attached that a filename cannot express: which
 * agent target it belongs to, whether VERITY MIND keeps managing it or hands it
 * over, and whether it is safe to enable by default.
 */

export type ComponentKind = 'skill' | 'rule' | 'command' | 'template' | 'hook';

export type ComponentOwnership =
  /** VERITY MIND keeps this file in sync on `update`. */
  | 'owned'
  /** Created once if absent, then owned by the user; never overwritten. */
  | 'seed';

export type ComponentLayout = 'tree' | 'file';

export interface Component {
  id: string;
  kind: ComponentKind;
  /** Path under the package root, e.g. `assets/skills/verity-mind`. */
  source: string;
  layout: ComponentLayout;
  /** Name of the installed entry inside the adapter's target directory. */
  installName: string;
  /**
   * `true` when the component becomes a named child of the target directory
   * (`skills/verity-mind/...`); `false` when it fills the target directory
   * itself, which is how the intelligence scaffold lands exactly on `.verity-mind`.
   */
  nests: boolean;
  ownership: ComponentOwnership;
  /** On by default. Anything experimental is off and needs an explicit flag. */
  enabledByDefault: boolean;
  description: string;
}

export const COMPONENTS: readonly Component[] = [
  {
    id: 'skill:verity-mind',
    kind: 'skill',
    source: 'assets/skills/verity-mind',
    layout: 'tree',
    installName: 'verity-mind',
    nests: true,
    ownership: 'owned',
    enabledByDefault: true,
    description: 'The /verity skill: workflow routing, risk levels, evidence and completion rules.',
  },
  {
    id: 'rule:verity-core',
    kind: 'rule',
    source: 'assets/rules/verity-core.md',
    layout: 'file',
    installName: 'verity-core.md',
    nests: true,
    ownership: 'owned',
    enabledByDefault: true,
    description: 'Short always-apply rules: evidence, reuse, and honesty constraints.',
  },
  {
    id: 'rule:verity-verification',
    kind: 'rule',
    source: 'assets/rules/verity-verification.md',
    layout: 'file',
    installName: 'verity-verification.md',
    nests: true,
    ownership: 'owned',
    enabledByDefault: true,
    description: 'Rule requiring a verification status before any completion claim.',
  },
  {
    id: 'rule:verity-ownership',
    kind: 'rule',
    source: 'assets/rules/verity-ownership.md',
    layout: 'file',
    installName: 'verity-ownership.md',
    nests: true,
    ownership: 'owned',
    enabledByDefault: true,
    description: 'Rule: never destroy user content or unused code without asking (unused is not dead).',
  },
  {
    id: 'command:verity',
    kind: 'command',
    source: 'assets/commands/verity.md',
    layout: 'file',
    installName: 'verity.md',
    nests: true,
    ownership: 'owned',
    enabledByDefault: true,
    description: 'Slash command /verity, for agents that read a commands directory (Trae: .trae/commands).',
  },
  {
    id: 'template:engineering',
    kind: 'template',
    source: 'templates/.verity-mind',
    layout: 'tree',
    installName: '.verity-mind',
    nests: false,
    ownership: 'seed',
    enabledByDefault: true,
    description: 'Project intelligence scaffold (.verity-mind), seeded once and then user-owned.',
  },
  {
    id: 'hook:lifecycle',
    kind: 'hook',
    source: 'assets/hooks/lifecycle.patch.json',
    layout: 'file',
    installName: 'lifecycle.patch.json',
    nests: true,
    ownership: 'owned',
    enabledByDefault: true,
    description:
      'Checkpoint hook entries, merged into the agent hooks file (never overwritten, only appended; backed up first).',
  },
];

export const DEFAULT_COMPONENTS: readonly Component[] = COMPONENTS.filter(
  (component) => component.enabledByDefault,
);

/**
 * The component set for a single invocation.
 *
 * Every component is enabled by default - including the hooks, whose merge is
 * append-only and backed up, so enabling them cannot drop user content. The
 * `--with-hooks` flag is kept for backwards compatibility and is now a no-op.
 */
export function componentsFor(_withHooks: boolean): readonly Component[] {
  return COMPONENTS.filter((component) => component.enabledByDefault);
}

export function findComponent(id: string): Component | undefined {
  return COMPONENTS.find((component) => component.id === id);
}

/**
 * Locate the installed package root from a module URL.
 *
 * Both `dist/core/registry.js` and `src/core/registry.ts` sit two levels below
 * the package root, so the same expression works in development, in tests, and
 * from an npm install - and it never depends on `process.cwd()`, which would
 * break the moment the CLI is run from inside the user's own project.
 */
export function packageRootFromModule(moduleUrl: string = import.meta.url): string {
  return path.resolve(fileURLToPath(new URL('.', moduleUrl)), '..', '..');
}

export function resolvePackageRoot(ctx: InstallContext): string {
  return path.resolve(ctx.packageRoot);
}

export function componentSourcePath(ctx: InstallContext, component: Component): string {
  return path.join(resolvePackageRoot(ctx), component.source);
}

export type AssetCheck = {
  component: Component;
  source: string;
  present: boolean;
};

/** Verify every shipped component is actually on disk, as `doctor` does. */
export async function verifyAssets(ctx: InstallContext): Promise<AssetCheck[]> {
  const checks: AssetCheck[] = [];
  for (const component of COMPONENTS) {
    const source = componentSourcePath(ctx, component);
    checks.push({ component, source, present: await pathExists(source) });
  }
  return checks;
}

export async function requireComponentSource(ctx: InstallContext, component: Component): Promise<string> {
  const source = componentSourcePath(ctx, component);
  if (await pathExists(source)) return source;
  throw new FilesystemError(`Packaged component "${component.id}" is missing at ${source}.`, {
    hint: 'The package installation looks incomplete. Reinstall verity-mind, then retry.',
  });
}
