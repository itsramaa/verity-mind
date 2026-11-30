import { confirm, isCancel } from '@clack/prompts';
import type { AgentAdapter } from '../../adapters/index.js';
import { buildConfigModel } from '../../configuration/builder.js';
import {
  applyAgentConfiguration,
  configManagedFiles,
  instructionsOnly,
  recordConfigFiles,
  resolveConfigSettings,
} from '../../configuration/agent-config.js';
import { rendererFor } from '../../configuration/renderers.js';
import { AbortedError, UsageError, VerityError } from '../../core/errors.js';
import { detectAdapters, requireSelection } from '../../core/discovery.js';
import { applyInstallPlan, buildInstallPlan, type PlannedOp } from '../../core/installer.js';
import { withScopeLock } from '../../core/lock.js';
import { loadManifest, manifestFile, emptyManifest } from '../../core/manifest.js';
import { COMPONENTS, componentsFor, type Component } from '../../core/registry.js';
import type { AdapterRecord } from '../../core/schema.js';
import type { InstallContext } from '../../core/context.js';
import { promptAgents, promptComponents, promptScope } from './install-prompt.js';

export interface InstallFlags {
  /** True when the user explicitly passed `--global` or `--project`. */
  scopeExplicit?: boolean;
  /** True when the user explicitly passed `--agent`. */
  agentExplicit?: boolean;
  /** A comma-separated component id list from `--components`. */
  components?: string;
}

export interface InstallResult {
  command: 'install';
  exitCode: number;
  scope: string;
  adapters: string[];
  /** The component ids that were installed. */
  components: string[];
  dryRun: boolean;
  counts: Record<string, number>;
  conflicts: PlannedOp[];
  written: number;
  /** Absolute paths of the files actually written this run. */
  writtenPaths: string[];
  hooksMerged: number;
  hookConflicts: number;
  backupId: string | null;
  messages: string[];
}

/**
 * A fresh install. Refuses to run where a manifest already exists: that is the
 * `update` path, and keeping the two apart is what lets an update preserve a
 * user's edits while an install assumes a clean target.
 *
 * On an interactive TTY the user chooses the scope, the agent(s), and the
 * components before anything is written; otherwise the detected defaults apply.
 */
export async function installCommand(ctx: InstallContext, flags?: InstallFlags): Promise<InstallResult> {
  const interactive = ctx.interactive && !ctx.assumeYes && !ctx.dryRun;

  let active = ctx;
  let report = await detectAdapters(active);
  let adapters: AgentAdapter[];
  let components: readonly Component[];

  if (interactive) {
    // Scope can move the detection and manifest target, so ask for it first
    // unless a flag already pinned it.
    if (!flags?.scopeExplicit) {
      active = { ...active, scope: await promptScope(active.scope) };
      report = await detectAdapters(active);
    }
    adapters = flags?.agentExplicit ? requireSelection(report, 'install') : await promptAgents(report);
    components =
      flags?.components !== undefined
        ? resolveComponents(flags.components)
        : await promptComponents(active.withHooks);
  } else {
    adapters = requireSelection(report, 'install');
    components =
      flags?.components !== undefined ? resolveComponents(flags.components) : componentsFor(active.withHooks);
  }

  const run = async (): Promise<InstallResult> => {
    const existing = await loadManifest(manifestFile(active, active.scope));
    if (existing !== null) {
      throw new VerityError('ALREADY_INSTALLED', 'VERITY MIND is already installed in this scope.', {
        exitCode: 3,
        hint: `Run \`verity-mind update${active.scope === 'project' ? ' --project' : ' --global'}\` instead of a fresh install.`,
      });
    }

    const plan = await buildInstallPlan(active, adapters, null, components);
    const messages: string[] = [];

    for (const conflict of plan.conflicts) {
      messages.push(`Skipped ${shortenPath(conflict.target, active.home)}: ${conflict.reason}`);
    }
    for (const merge of plan.hookMerges) {
      if (merge.conflict) messages.push(`Hook: ${merge.reason}`);
    }

    const adapterNames = adapters.map((adapter) => adapter.displayName).join(', ');
    const componentNames = components.map((component) => componentLabel(component)).join(', ');
    if (!active.dryRun && !active.assumeYes && active.interactive && plan.mutates) {
      const proceed = await confirm({
        message: `Install ${plan.counts.create + plan.counts.update} file(s) for ${adapterNames} [${componentNames}]?`,
        active: 'install',
        inactive: 'cancel',
      });
      if (isCancel(proceed)) throw new AbortedError('Prompt cancelled, nothing was installed.');
      if (proceed !== true) throw new AbortedError('Install cancelled.');
    }

    if (active.dryRun) {
      return {
        command: 'install',
        exitCode: 0,
        scope: active.scope,
        adapters: adapters.map((adapter) => adapter.id),
        components: components.map((component) => component.id),
        dryRun: true,
        counts: plan.counts,
        conflicts: plan.conflicts,
        written: 0,
        writtenPaths: [],
        hooksMerged: 0,
        hookConflicts: plan.hookMerges.filter((merge) => merge.conflict).length,
        backupId: null,
        messages,
      };
    }

    const manifest = emptyManifest(active, active.scope, report.all.map((entry) => entry.record));
    const result = await applyInstallPlan(active, plan, manifest, report.all.map((entry) => entry.record));

    await writeInstructions(active, adapters, report.all.map((entry) => entry.record));

    return {
      command: 'install',
      exitCode: result.conflicts.length > 0 && !active.force ? 4 : 0,
      scope: active.scope,
      adapters: adapters.map((adapter) => adapter.id),
      components: components.map((component) => component.id),
      dryRun: false,
      counts: plan.counts,
      conflicts: result.conflicts,
      written: result.written.length,
      writtenPaths: result.written,
      hooksMerged: result.hooksMerged.length,
      hookConflicts: result.hookConflicts.length,
      backupId: result.backupId,
      messages,
    };
  };

  // Two concurrent installs would otherwise both read "no manifest" and both
  // write one. Serialise the manifest read-modify-write; dry runs touch nothing
  // (and would not create the lock directory), so they skip the lock.
  if (active.dryRun) return run();
  return withScopeLock(active, run);
}

export function shortenPath(target: string, home: string): string {
  if (target.startsWith(home)) return `~${target.slice(home.length)}`;
  return target;
}

/**
 * Write the shared instruction file (`AGENTS.md`) for a fresh install.
 *
 * `install` copies the raw components itself, so only the `instructions` kind
 * is rendered here - rendering rules again would collide with that copy and
 * make a following `update` report conflicts. This mirrors `init` so a single
 * command leaves the agent with the mandate it is supposed to follow.
 */
async function writeInstructions(
  ctx: InstallContext,
  adapters: readonly AgentAdapter[],
  adapterRecords: readonly AdapterRecord[],
): Promise<void> {
  const root = ctx.scope === 'project' ? ctx.projectRoot : ctx.home;
  const model = await buildConfigModel(ctx);
  const settings = await resolveConfigSettings(ctx);
  const renderers = adapters.map((adapter) => instructionsOnly(rendererFor(adapter.id, ctx.scope)));
  const options = { dryRun: ctx.dryRun, assumeYes: ctx.assumeYes, interactive: ctx.interactive };
  const outcomes = await applyAgentConfiguration(ctx, root, renderers, model, settings, options);
  await recordConfigFiles(ctx, adapterRecords, configManagedFiles(outcomes, ctx));
}

/** Resolve a comma-separated `--components` list, or fail with the valid ids. */
function resolveComponents(spec: string): Component[] {
  const ids = spec
    .split(',')
    .map((id) => id.trim())
    .filter((id) => id.length > 0);
  const valid = COMPONENTS.map((component) => component.id).join(', ');
  if (ids.length === 0) {
    throw new UsageError('--components was empty.', `Valid ids: ${valid}.`);
  }
  const resolved: Component[] = [];
  for (const id of ids) {
    const component = COMPONENTS.find((entry) => entry.id === id);
    if (component === undefined) {
      throw new UsageError(`Unknown component "${id}".`, `Valid ids: ${valid}.`);
    }
    resolved.push(component);
  }
  return resolved;
}

/** Compact name for use in the confirm prompt. */
function componentLabel(component: Component): string {
  if (component.kind === 'skill') return 'skill';
  if (component.kind === 'rule') return `rule:${component.installName.replace(/\.[a-z]+$/i, '')}`;
  if (component.kind === 'command') return `command:${component.installName.replace(/\.[a-z]+$/i, '')}`;
  if (component.kind === 'template') return 'scaffold';
  if (component.kind === 'hook') return 'hooks';
  return component.id;
}
