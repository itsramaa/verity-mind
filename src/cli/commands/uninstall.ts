import { confirm, isCancel } from '@clack/prompts';
import { AbortedError, VerityError } from '../../core/errors.js';
import { applyUninstallPlan, buildUninstallPlan } from '../../core/uninstaller.js';
import { withScopeLock } from '../../core/lock.js';
import { loadManifest, manifestFile } from '../../core/manifest.js';
import type { InstallContext } from '../../core/context.js';
import { shortenPath } from './install.js';

export interface UninstallResult {
  command: 'uninstall';
  exitCode: number;
  scope: string;
  dryRun: boolean;
  removed: number;
  kept: Array<{ path: string; reason: string }>;
  missing: number;
  hooksStripped: number;
  backupId: string | null;
  manifestRemoved: boolean;
  messages: string[];
}

/**
 * Remove what this install put down, and nothing else.
 *
 * Two guarantees make this safe to run: only files whose bytes still match the
 * recorded hash are deleted, and seeded project intelligence is kept unless
 * `--force` is given. Both are reported rather than assumed.
 */
export async function uninstallCommand(ctx: InstallContext): Promise<UninstallResult> {
  const file = manifestFile(ctx, ctx.scope);

  const run = async (): Promise<UninstallResult> => {
    const manifest = await loadManifest(file);
    if (manifest === null) {
      throw new VerityError('NOT_INSTALLED', 'No VERITY MIND install found in this scope; nothing to remove.', {
        exitCode: 3,
      });
    }

    const includeSeeds = ctx.force;
    const plan = await buildUninstallPlan(ctx, manifest, { includeSeeds });
    const messages: string[] = [];

    for (const op of plan.ops.filter((entry) => entry.action === 'keep')) {
      messages.push(`Kept ${op.path}: ${op.reason}`);
    }

    if (!ctx.dryRun && !ctx.assumeYes && ctx.interactive && plan.mutates) {
      const proceed = await confirm({
        message: `Remove ${plan.counts.remove} VERITY MIND file(s)? Modified files are kept.`,
        active: 'yes',
        inactive: 'no',
      });
      if (isCancel(proceed)) throw new AbortedError('Prompt cancelled.');
      if (proceed !== true) throw new AbortedError();
    }

    if (ctx.dryRun) {
      return {
        command: 'uninstall',
        exitCode: 0,
        scope: ctx.scope,
        dryRun: true,
        removed: 0,
        kept: plan.ops.filter((op) => op.action === 'keep').map((op) => ({ path: op.path, reason: op.reason })),
        missing: plan.counts.missing,
        hooksStripped: plan.hookStrips.length,
        backupId: null,
        manifestRemoved: false,
        messages,
      };
    }

    const result = await applyUninstallPlan(ctx, plan);
    if (result.hooksStripped.length > 0) {
      for (const file of result.hooksStripped) messages.push(`Removed VERITY MIND hook entries from ${shortenPath(file, ctx.home)}.`);
    }
    return {
      command: 'uninstall',
      exitCode: 0,
      scope: ctx.scope,
      dryRun: false,
      removed: result.removed.length,
      kept: result.kept.map((op) => ({ path: op.path, reason: op.reason })),
      missing: result.missing.length,
      hooksStripped: result.hooksStripped.length,
      backupId: result.backupId,
      manifestRemoved: result.manifestRemoved,
      messages,
    };
  };

  // Serialise the manifest read-modify-write so two concurrent uninstalls in the
  // same scope cannot race. Dry runs touch nothing, so they skip the lock.
  if (ctx.dryRun) return run();
  return withScopeLock(ctx, run);
}
