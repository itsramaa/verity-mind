import { buildStatus, type StatusReport } from '../../core/status.js';
import { loadManifest, manifestFile } from '../../core/manifest.js';
import { checkForUpdate, type UpdateCheck } from '../../core/version-check.js';
import type { InstallContext } from '../../core/context.js';

export interface StatusResult {
  command: 'status';
  exitCode: number;
  scope: string;
  installed: boolean;
  manifest: StatusReport | null;
  /** Whether a newer package version is published, and how to fetch it. */
  updateCheck?: UpdateCheck;
}

/** Read-only summary of what is installed in a scope and whether it still holds. */
export async function statusCommand(
  ctx: InstallContext,
  opts: { checkForUpdates?: boolean } = {},
): Promise<StatusResult> {
  const manifest = await loadManifest(manifestFile(ctx, ctx.scope));

  const updateCheck =
    opts.checkForUpdates || ctx.interactive
      ? await checkForUpdate({ installed: ctx.productVersion, scope: ctx.scope })
      : undefined;

  if (manifest === null) {
    return { command: 'status', exitCode: 0, scope: ctx.scope, installed: false, manifest: null, updateCheck };
  }
  const report = await buildStatus(manifest);
  return { command: 'status', exitCode: 0, scope: ctx.scope, installed: true, manifest: report, updateCheck };
}
