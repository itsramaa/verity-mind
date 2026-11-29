import { confirm, isCancel } from '@clack/prompts';
import { AbortedError, VerityError } from '../../core/errors.js';
import { detectAdapters, requireSelection } from '../../core/discovery.js';
import { applyInstallPlan, buildInstallPlan } from '../../core/installer.js';
import { withScopeLock } from '../../core/lock.js';
import { emptyManifest, loadManifest, manifestFile } from '../../core/manifest.js';
import { componentsFor } from '../../core/registry.js';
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
  hooksMerged: number;
  hookConflicts: number;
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

  const run = async (): Promise<InstallResult> => {
    const existing = await loadManifest(manifestFile(ctx, ctx.scope));
    if (existing !== null) {
      throw new VerityError('ALREADY_INSTALLED', 'VERITY MIND is already installed in this scope.', {
        exitCode: 3,
        hint: `Run \`verity-mind update${ctx.scope === 'project' ? ' --project' : ' --global'}\` instead of a fresh install.`,
      });
    }

    const components = componentsFor(ctx.withHooks);
    const plan = await buildInstallPlan(ctx, adapters, null, components);
    const messages: string[] = [];

    for (const conflict of plan.conflicts) {
      messages.push(`Skipped ${shortenPath(conflict.target, ctx.home)}: ${conflict.reason}`);
    }
    for (const merge of plan.hookMerges) {
      if (merge.conflict) messages.push(`Hook: ${merge.reason}`);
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
        hooksMerged: 0,
        hookConflicts: plan.hookMerges.filter((merge) => merge.conflict).length,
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
      hooksMerged: result.hooksMerged.length,
      hookConflicts: result.hookConflicts.length,
      backupId: result.backupId,
      messages,
    };
  };

  // Two concurrent installs would otherwise both read "no manifest" and both
  // write one. Serialise the manifest read-modify-write; dry runs touch nothing
  // (and would not create the lock directory), so they skip the lock.
  if (ctx.dryRun) return run();
  return withScopeLock(ctx, run);
}

export function shortenPath(target: string, home: string): string {
  if (target.startsWith(home)) return `~${target.slice(home.length)}`;
  return target;
}
