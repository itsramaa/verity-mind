import { loadManifest, manifestFile } from '../../core/manifest.js';
import { runDoctor, type DoctorCheck, type DoctorInfo } from '../../core/doctor.js';
import type { InstallContext } from '../../core/context.js';

export interface DoctorResult {
  command: 'doctor';
  exitCode: number;
  scope: string;
  installed: boolean;
  checks: DoctorCheck[];
}

export async function doctorCommand(ctx: InstallContext, info: DoctorInfo): Promise<DoctorResult> {
  const manifest = await loadManifest(manifestFile(ctx, ctx.scope)).catch(() => null);
  const report = await runDoctor(ctx, manifest, info);
  return {
    command: 'doctor',
    exitCode: report.exitCode,
    scope: ctx.scope,
    installed: manifest !== null,
    checks: report.checks,
  };
}
