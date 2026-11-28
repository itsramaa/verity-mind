import { confirm, isCancel } from '@clack/prompts';
import { AbortedError, NotImplementedError, VerityError } from '../../core/errors.js';
import { detectAdapters, requireSelection } from '../../core/discovery.js';
import { applyInstallPlan, buildInstallPlan } from '../../core/installer.js';
import { emptyManifest, loadManifest, manifestFile } from '../../core/manifest.js';
import { DEFAULT_COMPONENTS } from '../../core/registry.js';
import type { InstallContext } from '../../core/context.js';
import type { PlannedOp } from '../../core/installer.js';

export interface InstallResult {
  command: 'install';
  exitCode: number;
  scope: string;
  adapters: string[];
  dryRun: boolean;
  counts: Record<string, number>;
  conflicts: PlannedOp[];
  written: number;
  backupId: string | null;
  messages: string[];
}

/**
 * A fresh install. Refuses to run where a manifest already exists: that is the
 * `update` path, and keeping the two apart is what lets an update preserve a
 * user's edits while an install assumes a clean target.
 */
export async function installCommand(ctx: InstallContext): Promise<InstallResult> {
  const report = await detectAdapters(ctx);
  const adapters = requireSelection(report, 'install');

  const existing = await loadManifest(manifestFile(ctx, ctx.scope));
  if (existing !== null) {
    throw new VerityError('ALREADY_INSTALLED', 'VERITY MIND is already installed in this scope.', {
      exitCode: 3,
      hint: `Run \`verity-mind update${ctx.scope === 'project' ? ' --project' : ' --global'}\` instead of a fresh install.`,
    });
  }

  const plan = await buildInstallPlan(ctx, adapters, null, DEFAULT_COMPONENTS);
  const messages: string[] = [];

  if (ctx.withHooks) {
    // PRD §15.3: a hooks.json must never be rewritten wholesale, and we refuse
    // to guess at a host schema we have not verified. So the flag is accepted
    // for forward compatibility and rejected until v0.5, rather than writing an
    // unvalidated shared config.
    throw new NotImplementedError('Agent hook installation', 'v0.5');
  }

  if (!ctx.dryRun && !ctx.assumeYes && ctx.interactive && plan.mutates) {
    const proceed = await confirm({
      message: `Install ${plan.counts.create + plan.counts.update} file(s) for: ${adapters.map((adapter) => adapter.displayName).join(', ')}`,
      active: 'yes',
      inactive: 'no',
    });
    if (isCancel(proceed)) throw new AbortedError('Prompt cancelled.');
    if (proceed !== true) throw new AbortedError();
  }

  for (const conflict of plan.conflicts) {
    messages.push(`Skipped ${shortenPath(conflict.target, ctx.home)}: ${conflict.reason}`);
  }

  if (ctx.dryRun) {
    return {
      command: 'install',
      exitCode: 0,
      scope: ctx.scope,
      adapters: adapters.map((adapter) => adapter.id),
      dryRun: true,
      counts: plan.counts,
      conflicts: plan.conflicts,
      written: 0,
      backupId: null,
      messages,
    };
  }

  const manifest = emptyManifest(ctx, ctx.scope, report.all.map((entry) => entry.record));
  const result = await applyInstallPlan(ctx, plan, manifest, report.all.map((entry) => entry.record));

  return {
    command: 'install',
    exitCode: result.conflicts.length > 0 && !ctx.force ? 4 : 0,
    scope: ctx.scope,
    adapters: adapters.map((adapter) => adapter.id),
    dryRun: false,
    counts: plan.counts,
    conflicts: result.conflicts,
    written: result.written.length,
    backupId: result.backupId,
    messages,
  };
}

export function shortenPath(target: string, home: string): string {
  if (target.startsWith(home)) return `~${target.slice(home.length)}`;
  return target;
}
