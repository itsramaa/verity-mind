import path from 'node:path';
import { confirm, isCancel } from '@clack/prompts';
import { loadConfig } from '../core/config-manager.js';
import type { InstallContext } from '../core/context.js';
import { AbortedError } from '../core/errors.js';
import { sha256 } from '../core/hash.js';
import { emptyManifest, loadManifest, manifestFile, saveManifest, type ManagedFile } from '../core/manifest.js';
import type { AdapterRecord } from '../core/schema.js';
import { applyConfiguration, planConfiguration, type ApplyOptions, type ConfigurationOutcome } from './manager.js';
import { resolveConfigurationManagement, type ConfigurationManagementSettings, type ManagementMode } from './modes.js';
import type { InternalConfigModel } from './model.js';
import type { ConfigRenderer, RenderedFile } from './renderer.js';

/**
 * The shared agent-configuration apply loop.
 *
 * Both `init` and `install` must produce the same instruction file and the same
 * manifest records for it; keeping the plan -> consent -> apply loop and the
 * manifest recording here is what stops the two commands from drifting apart.
 */

export interface AgentConfigOutcome {
  adapterId: string;
  outcome: ConfigurationOutcome;
}

/**
 * Render, plan, confirm, and apply the model for every renderer.
 *
 * Returns the per-renderer outcome so the caller can build its report and the
 * manifest records from exactly what was written.
 */
export async function applyAgentConfiguration(
  ctx: InstallContext,
  root: string,
  renderers: readonly ConfigRenderer[],
  model: InternalConfigModel,
  settings: ConfigurationManagementSettings,
  options: ApplyOptions,
): Promise<AgentConfigOutcome[]> {
  const results: AgentConfigOutcome[] = [];
  for (const renderer of renderers) {
    const outcome = await planConfiguration(ctx, root, renderer, model, settings, options);
    await confirmConsentPoints(ctx, outcome, settings);
    const applied = await applyConfiguration(ctx, outcome, settings);
    results.push({ adapterId: renderer.adapterId, outcome: applied });
  }
  return results;
}

/**
 * Wrap a renderer so it only contributes its instruction file.
 *
 * `install` copies the raw rule components itself, so rendering rules again
 * would collide with that copy and make a following `update` report conflicts.
 */
export function instructionsOnly(renderer: ConfigRenderer): ConfigRenderer {
  return {
    adapterId: renderer.adapterId,
    hasInstructions: renderer.hasInstructions,
    hasIgnore: renderer.hasIgnore,
    render: (model: InternalConfigModel): RenderedFile[] =>
      renderer.render(model).filter((file) => file.kind === 'instructions'),
  };
}

/**
 * Ask before touching a file the user already has (AGENTS.md today).
 *
 * The manager never auto-applies a consent-point file, so this is where the
 * explicit yes comes from. Non-interactive runs leave the file untouched.
 */
export async function confirmConsentPoints(
  ctx: InstallContext,
  outcome: ConfigurationOutcome,
  settings: ConfigurationManagementSettings,
): Promise<void> {
  if (settings.mode === 'off' || ctx.dryRun || ctx.assumeYes || !ctx.interactive) return;
  for (const proposal of outcome.proposals) {
    if (!proposal.requiresConsent || proposal.action === 'unchanged') continue;
    const yes = await confirm({
      message: `${proposal.relPath} already exists. Merge VERITY MIND's section into it?`,
      initialValue: true,
    });
    if (isCancel(yes)) throw new AbortedError('Prompt cancelled.');
    proposal.willApply = yes === true;
  }
}

/** Resolve the stored management settings, optionally pinned to a CLI mode. */
export async function resolveConfigSettings(
  ctx: InstallContext,
  mode?: ManagementMode,
): Promise<ConfigurationManagementSettings> {
  const config = await loadConfig(ctx);
  const stored = config.configuration_management;
  return resolveConfigurationManagement(mode === undefined ? stored : { ...stored, mode });
}

/** Build the manifest records for the config files a run actually wrote. */
export function configManagedFiles(
  outcomes: readonly AgentConfigOutcome[],
  ctx: InstallContext,
): ManagedFile[] {
  const managed: ManagedFile[] = [];
  for (const { adapterId, outcome } of outcomes) {
    for (const appliedPath of outcome.applied) {
      const current = outcome.proposals.find((entry) => entry.path === appliedPath);
      if (current === undefined) continue;
      managed.push({
        path: current.path,
        component: `config:${current.kind}`,
        adapter: adapterId,
        sha256: sha256(current.proposed),
        installed_at: new Date().toISOString(),
        product_version: ctx.productVersion,
        type: current.kind,
        ownership: current.ownership,
      });
    }
  }
  return managed;
}

/** Record the config files we wrote so status/doctor/uninstall can see them. */
export async function recordConfigFiles(
  ctx: InstallContext,
  adapterRecords: readonly AdapterRecord[],
  managed: readonly ManagedFile[],
): Promise<void> {
  if (managed.length === 0) return;
  const file = manifestFile(ctx, ctx.scope);
  const manifest = (await loadManifest(file)) ?? emptyManifest(ctx, ctx.scope, adapterRecords);

  const byPath = new Map(manifest.managed_files.map((entry) => [path.resolve(entry.path), entry]));
  for (const record of managed) {
    byPath.set(path.resolve(record.path), record);
  }
  manifest.managed_files = [...byPath.values()].sort((a, b) => a.path.localeCompare(b.path));
  manifest.updated_at = new Date().toISOString();
  if (ctx.dryRun) return;
  await saveManifest(file, manifest);
}
