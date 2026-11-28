import { buildStatus, type StatusReport } from '../../core/status.js';
import { loadManifest, manifestFile } from '../../core/manifest.js';
import type { InstallContext } from '../../core/context.js';

export interface StatusResult {
  command: 'status';
  exitCode: number;
  scope: string;
  installed: boolean;
  manifest: StatusReport | null;
}

/** Read-only summary of what is installed in a scope and whether it still holds. */
export async function statusCommand(ctx: InstallContext): Promise<StatusResult> {
  const manifest = await loadManifest(manifestFile(ctx, ctx.scope));
  if (manifest === null) {
    return { command: 'status', exitCode: 0, scope: ctx.scope, installed: false, manifest: null };
  }
  const report = await buildStatus(manifest);
  return { command: 'status', exitCode: 0, scope: ctx.scope, installed: true, manifest: report };
}
