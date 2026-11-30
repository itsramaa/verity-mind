import path from 'node:path';
import { UsageError } from '../../core/errors.js';
import { detectAdapters, requireSelection } from '../../core/discovery.js';
import { emptyManifest, loadManifest, manifestFile } from '../../core/manifest.js';
import { buildConfigModel } from '../../configuration/builder.js';
import {
  applyAgentConfiguration,
  configManagedFiles,
  recordConfigFiles,
  resolveConfigSettings,
} from '../../configuration/agent-config.js';
import { resolveConfigurationManagement, type ManagementMode } from '../../configuration/modes.js';
import { rendererFor, GitIgnoreRenderer } from '../../configuration/renderers.js';
import type { ConfigRenderer } from '../../configuration/renderer.js';
import { validateRenderedConfig, hasBlockingIssues } from '../../configuration/validator.js';
import { ignoreFilePatterns } from '../../configuration/builder.js';
import { applyInstallPlan, buildInstallPlan } from '../../core/installer.js';
import { COMPONENTS } from '../../core/registry.js';
import type { AdapterRecord } from '../../core/schema.js';
import type { AgentAdapter } from '../../adapters/index.js';
import type { InstallContext } from '../../core/context.js';

export interface InitArgs {
  full: boolean;
  mode?: string;
}

export interface InitResult {
  command: 'init';
  exitCode: number;
  scope: string;
  adapters: string[];
  depth: 'full' | 'compact';
  mode: ManagementMode;
  dryRun: boolean;
  proposals: Array<{ path: string; action: string; ownership: string; willApply: boolean; diffSummary: string }>;
  applied: number;
  kept: number;
  backupId: string | null;
  issues: string[];
  messages: string[];
  /** Project-intelligence scaffold seeded by this run (project scope). */
  scaffold: { written: number; present: number };
}

const EXTRA_IGNORE_CANDIDATES = ['build', 'out', 'coverage', 'node_modules', 'target', 'vendor'];

/**
 * `verity-mind init` - generate the agent's configuration from the internal model.
 *
 * Full depth runs the whole pipeline (detect, inspect existing config, build,
 * render, apply, validate). Compact runs only the mandatory stages and skips
 * the inspection of existing files. Either way, user content is preserved and a
 * backup is taken before a shared file is touched.
 */
export async function initCommand(ctx: InstallContext, args: InitArgs): Promise<InitResult> {
  const mode = resolveMode(args.mode);
  const depth: 'full' | 'compact' = args.full ? 'full' : 'compact';

  const report = await detectAdapters(ctx);
  const adapters = requireSelection(report, 'init');
  if (adapters.length === 0) throw new UsageError('No agent to initialize for.', 'Pass --agent <id>.');

  const settings = await resolveConfigSettings(ctx, mode);
  const root = ctx.scope === 'project' ? ctx.projectRoot : ctx.home;

  // Full depth inspects the environment for extra ignore patterns; compact uses
  // the safe defaults only.
  const extraIgnore = depth === 'full' ? await detectExtraIgnore(root) : [];
  const model = await buildConfigModel(ctx, { extraIgnore });

  const issues: string[] = [];
  const validation = validateRenderedConfig(model, ignoreFilePatterns(model));
  for (const issue of validation) {
    if (issue.level === 'error') issues.push(`${issue.file}: ${issue.message}`);
  }
  if (hasBlockingIssues(validation)) {
    throw new UsageError('The generated configuration would exclude project files.', issues.join('; '));
  }

  // `init` initializes the whole project: seed the project-intelligence
  // scaffold (`.verity-mind/`) if it is missing, then generate agent config.
  // Seeding is ownership-aware, so an existing file is never overwritten.
  const scaffold = await seedProjectScaffold(ctx, report.all.map((entry) => entry.record), adapters[0]);

  const applyOptions = { dryRun: ctx.dryRun, assumeYes: ctx.assumeYes, interactive: ctx.interactive };
  let appliedTotal = 0;
  let keptTotal = 0;
  let backupId: string | null = null;
  const allProposals: InitResult['proposals'] = [];

  const renderers: ConfigRenderer[] = adapters.map((a) => rendererFor(a.id, ctx.scope));
  if (ctx.scope === 'project') renderers.push(new GitIgnoreRenderer());

  const outcomes = await applyAgentConfiguration(ctx, root, renderers, model, settings, applyOptions);

  for (const { outcome } of outcomes) {
    for (const proposal of outcome.proposals) {
      allProposals.push({
        path: proposal.relPath,
        action: proposal.action,
        ownership: proposal.ownership,
        willApply: proposal.willApply,
        diffSummary: `${proposal.diff.added.length} added, ${proposal.diff.removed.length} removed`,
      });
    }
    appliedTotal += outcome.applied.length;
    keptTotal += outcome.kept.length;
    if (outcome.backupId !== null) backupId = outcome.backupId;
  }

  await recordConfigFiles(ctx, report.all.map((entry) => entry.record), configManagedFiles(outcomes, ctx));

  return {
    command: 'init',
    exitCode: 0,
    scope: ctx.scope,
    adapters: adapters.map((adapter) => adapter.id),
    depth,
    mode: settings.mode,
    dryRun: ctx.dryRun,
    proposals: allProposals,
    applied: appliedTotal,
    kept: keptTotal,
    backupId,
    issues,
    messages: [
      ...scaffoldMessages(scaffold),
      ...appliedMessages(appliedTotal, keptTotal, settings.mode, ctx.dryRun),
      ...issues.map((issue) => `warning: ${issue}`),
    ],
    scaffold,
  };
}

/**
 * Seed the project-intelligence scaffold (`.verity-mind/`) when it is missing.
 *
 * The scaffold is project state, so it always lands in the project directory
 * (`ctx.projectRoot`) regardless of the agent-config scope. Ownership is `seed`:
 * files are created once if absent, and an existing file is left untouched.
 */
async function seedProjectScaffold(
  ctx: InstallContext,
  adapterRecords: readonly AdapterRecord[],
  adapter: AgentAdapter | undefined,
): Promise<{ written: number; present: number }> {
  const template = COMPONENTS.find((component) => component.id === 'template:engineering');
  const hook = COMPONENTS.find((component) => component.id === 'hook:lifecycle');
  if (template === undefined || adapter === undefined) return { written: 0, present: 0 };

  const projectCtx: InstallContext = { ...ctx, scope: 'project' };
  const file = manifestFile(projectCtx, 'project');
  const manifest = await loadManifest(file);
  const components = [template, ...(hook ? [hook] : [])];
  const plan = await buildInstallPlan(projectCtx, [adapter], manifest, components);
  // `skip` = byte-identical, `seed-skip` = present but user-owned. Both mean the
  // file already exists and is left alone.
  const present = plan.ops.filter((op) => op.action === 'skip' || op.action === 'seed-skip').length;

  if (ctx.dryRun) {
    return { written: plan.ops.filter((op) => op.action === 'create').length, present };
  }

  const result = await applyInstallPlan(
    projectCtx,
    plan,
    manifest ?? emptyManifest(projectCtx, 'project', adapterRecords),
    adapterRecords,
    false,
  );
  return { written: result.written.length, present };
}

function scaffoldMessages(scaffold: { written: number; present: number }): string[] {
  if (scaffold.written > 0) return [`Seeded the .verity-mind/ project scaffold (${scaffold.written} file(s)).`];
  if (scaffold.present > 0) return [`Project scaffold already present (${scaffold.present} file(s) kept).`];
  return [];
}

function resolveMode(cliMode: string | undefined): ManagementMode {
  if (cliMode !== undefined) {
    return resolveConfigurationManagement({ mode: cliMode as ManagementMode }).mode;
  }
  return 'manual';
}

async function detectExtraIgnore(root: string): Promise<string[]> {
  let entries: string[];
  try {
    entries = await (await import('node:fs/promises')).readdir(root);
  } catch {
    return [];
  }
  const { isDirectory } = await import('../../core/fs-atomic.js');
  const found: string[] = [];
  for (const candidate of EXTRA_IGNORE_CANDIDATES) {
    if (entries.includes(candidate) && (await isDirectory(path.join(root, candidate)))) found.push(candidate);
  }
  return found;
}

function appliedMessages(applied: number, kept: number, mode: ManagementMode, dryRun: boolean): string[] {
  if (dryRun) return [`${applied} file(s) would change in mode "${mode}" (dry run).`];
  if (mode === 'off') return ['mode "off": no configuration files were modified.'];
  return [`${applied} file(s) applied, ${kept} kept in mode "${mode}".`];
}
