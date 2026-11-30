import path from 'node:path';
import { detectGraphify } from '../integrations/graphify/index.js';
import { validateEngineeringTemplates } from '../intelligence/validation/index.js';
import { runScript } from './shared/skill-scripts.js';
import { verifyAssets, COMPONENTS } from './registry.js';
import { loadConfig } from './config-manager.js';
import { isDirectory } from './fs-atomic.js';
import { sha256File } from './hash.js';
import type { Manifest } from './schema.js';
import type { InstallContext } from './context.js';
import { runtimeDir } from './paths.js';

/**
 * `doctor` answers one question: is this machine in a state where the other
 * commands can be trusted?
 *
 * Checks are read-only. A `fail` means the exit code is non-zero and the fix is
 * printed; a `warn` is something a user should know about but that does not block
 * a normal install.
 */

export type DoctorStatus = 'pass' | 'warn' | 'fail' | 'info';

export interface DoctorCheck {
  id: string;
  status: DoctorStatus;
  detail: string;
  evidence?: string[];
}

export interface DoctorReport {
  checks: DoctorCheck[];
  exitCode: number;
}

export type DoctorInfo = {
  nodeVersion: string;
  enginesMin: string;
};

export async function runDoctor(
  ctx: InstallContext,
  manifest: Manifest | null,
  info: DoctorInfo,
): Promise<DoctorReport> {
  const checks: DoctorCheck[] = [];
  const add = (check: DoctorCheck): void => {
    checks.push(check);
  };

  add(nodeVersionCheck(info));

  const assets = await verifyAssets(ctx);
  const missing = assets.filter((entry) => !entry.present);
  add(
    missing.length === 0
      ? { id: 'assets', status: 'pass', detail: `All ${assets.length} packaged components are present.` }
      : {
          id: 'assets',
          status: 'fail',
          detail: `${missing.length} packaged component(s) are missing; the install is incomplete.`,
          evidence: missing.map((entry) => entry.source),
        },
  );

  add(manifestIntegrityCheck(manifest));

  if (manifest !== null) {
    add(await driftCheck(manifest));
  }

  add(await backupDirCheck(ctx));
  add(await configCheck(ctx));
  add(await templateIntegrityCheck(ctx));
  add(graphifyCheck(ctx));
  add(hooksCheck(manifest));
  if (ctx.scope === 'project') add(knowledgeBaseCheck(ctx));

  const failCount = checks.filter((check) => check.status === 'fail').length;
  return { checks, exitCode: failCount === 0 ? 0 : 1 };
}

function nodeVersionCheck(info: DoctorInfo): DoctorCheck {
  const [major = 0, minor = 0] = parseVersion(info.nodeVersion);
  const [minMajor = 0, minMinor = 0] = parseVersion(info.enginesMin);
  const satisfied = major > minMajor || (major === minMajor && minor >= minMinor);
  return {
    id: 'node',
    status: satisfied ? 'pass' : 'warn',
    detail: satisfied
      ? `Node ${info.nodeVersion} satisfies the required >= ${info.enginesMin}.`
      : `Node ${info.nodeVersion} is below the required >= ${info.enginesMin}. Some built-in modules may be missing.`,
  };
}

function manifestIntegrityCheck(manifest: Manifest | null): DoctorCheck {
  if (manifest === null) {
    return { id: 'manifest', status: 'info', detail: 'No install recorded for this scope yet.' };
  }
  return {
    id: 'manifest',
    status: 'pass',
    detail: `Manifest v${manifest.schema_version} is present with ${manifest.managed_files.length} managed file(s).`,
  };
}

async function driftCheck(manifest: Manifest): Promise<DoctorCheck> {
  const modified: string[] = [];
  const missing: string[] = [];
  for (const record of [...manifest.managed_files, ...manifest.seeds]) {
    const current = await sha256File(record.path);
    if (current === null) missing.push(record.path);
    else if (current !== record.sha256) modified.push(record.path);
  }

  if (missing.length > 0) {
    return {
      id: 'drift',
      status: 'warn',
      detail: `${missing.length} installed file(s) no longer exist.`,
      evidence: missing,
    };
  }
  if (modified.length > 0) {
    return {
      id: 'drift',
      status: 'warn',
      detail: `${modified.length} installed file(s) changed after install. This is expected if you edited them.`,
      evidence: modified,
    };
  }
  return { id: 'drift', status: 'pass', detail: 'Installed files match the recorded hashes.' };
}

async function backupDirCheck(ctx: InstallContext): Promise<DoctorCheck> {
  const dir = path.join(runtimeDir(ctx.home), 'backups');
  if (!(await isDirectory(dir))) {
    return { id: 'backups', status: 'info', detail: 'No backups have been taken yet.' };
  }
  return { id: 'backups', status: 'pass', detail: `Backup directory is present at ${dir}.` };
}

async function configCheck(ctx: InstallContext): Promise<DoctorCheck> {
  try {
    const config = await loadConfig(ctx);
    return {
      id: 'config',
      status: 'pass',
      detail: `Config OK; backup retention is ${config.backup_retention}.`,
    };
  } catch {
    return {
      id: 'config',
      status: 'warn',
      detail: 'Config file is present but invalid; defaults are in effect until it is fixed.',
    };
  }
}

/**
 * Every YAML file shipped as a project intelligence template must parse, and
 * the ones under config/ must carry a version. A broken template would be
 * copied into the user's project and then fail to load later - better to catch
 * it here, before it ever leaves this machine.
 */
async function templateIntegrityCheck(ctx: InstallContext): Promise<DoctorCheck> {
  const component = COMPONENTS.find((entry) => entry.kind === 'template');
  if (component === undefined) {
    return { id: 'templates', status: 'fail', detail: 'No template component is registered.' };
  }

  const templates = path.join(ctx.packageRoot, component.source);
  const result = await validateEngineeringTemplates(templates);

  if (result.broken.length > 0) {
    return {
      id: 'templates',
      status: 'fail',
      detail: `${result.broken.length} shipped template(s) do not parse or validate.`,
      evidence: result.broken.map((entry) => `${entry.file}: ${entry.reason}`),
    };
  }
  return {
    id: 'templates',
    status: 'pass',
    detail: `${result.checked} shipped template YAML file(s) parse and validate.`,
  };
}

function graphifyCheck(ctx: InstallContext): DoctorCheck {
  const detection = detectGraphify(ctx);
  if (!detection.detected) {
    return {
      id: 'graphify',
      status: 'info',
      detail: `${detection.detail} No install is attempted without your approval.`,
    };
  }
  return {
    id: 'graphify',
    status: 'pass',
    detail: `Graphify detected via ${detection.via.join(' + ')}. It will be reused, not rebuilt.`,
  };
}

/** Whether VERITY MIND's own hook entries are installed, and into which files. */
function hooksCheck(manifest: Manifest | null): DoctorCheck {
  if (manifest === null || manifest.hook_entries.length === 0) {
    return {
      id: 'hooks',
      status: 'info',
      detail:
        'No hook entries installed. Re-run with --with-hooks to merge the checkpoint hook into the agent hooks file.',
    };
  }
  const files = [...new Set(manifest.hook_entries.map((entry) => entry.file))];
  return {
    id: 'hooks',
    status: 'pass',
    detail: `${manifest.hook_entries.length} hook entry(ies) merged into ${files.length} file(s): ${files.join(', ')}`,
  };
}

function parseVersion(version: string): number[] {
  const match = version.match(/(\d+)(?:\.(\d+))?/);
  return [Number(match?.[1] ?? 0), Number(match?.[2] ?? 0)];
}

/**
 * The knowledge-base gate the /verity skill promises: knowledge documents must
 * be well-formed (knowledge-validator) and the test suite still matches its
 * source (stale-test-checker).
 *
 * A malformed knowledge base is a hard fail - it means the docs the system
 * relies on are invalid. Stale tests are a warning - they need attention but do
 * not block an install. An unseeded knowledge base is a warning telling the
 * user to run `verity init`.
 */
function knowledgeBaseCheck(ctx: InstallContext): DoctorCheck {
  const knowledgeValid = runScript(ctx, 'knowledge-validator', [], ctx.projectRoot);
  const staleCheck = runScript(ctx, 'stale-test-checker', [], ctx.projectRoot);

  const knowledgeIssues = Array.isArray(knowledgeValid.parsed?.issues)
    ? (knowledgeValid.parsed!.issues as string[])
    : [];
  const knowledgeReason = knowledgeValid.parsed?.reason ? String(knowledgeValid.parsed.reason) : null;

  // No knowledge base seeded yet is a warning, not a hard failure.
  if (!knowledgeValid.ok && knowledgeReason !== null) {
    return {
      id: 'knowledge-base',
      status: 'warn',
      detail: `Knowledge base not seeded (${knowledgeReason}); run \`verity-mind init\` to create it.`,
    };
  }
  if (!knowledgeValid.ok) {
    return {
      id: 'knowledge-base',
      status: 'fail',
      detail: `${knowledgeIssues.length} knowledge document issue(s): ${knowledgeIssues.join('; ')}`,
      evidence: knowledgeIssues,
    };
  }

  const staleList = Array.isArray(staleCheck.parsed?.stale) ? (staleCheck.parsed!.stale as unknown[]) : [];
  if (!staleCheck.ok && staleList.length > 0) {
    return {
      id: 'knowledge-base',
      status: 'warn',
      detail: `stale-test-checker: ${staleList.length} stale test import(s) need updating.`,
      evidence: staleList as string[],
    };
  }

  return {
    id: 'knowledge-base',
    status: 'pass',
    detail: 'Knowledge documents are well-formed and the test suite matches its source.',
  };
}
