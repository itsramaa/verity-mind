import process from 'node:process';
import path from 'node:path';
import { parseCliArgs, type CliOptions, type ParsedCli } from './args.js';
import { createContext, type ContextOverrides, type InstallContext, type Logger } from '../core/context.js';
import { packageRootFromModule } from '../core/registry.js';
import type { UpdateCheck } from '../core/version-check.js';
import { formatErrorForHumans, UsageError, VerityError } from '../core/errors.js';
import { emitJson, makeLogger, type OutputTarget } from './output.js';
import { installCommand, shortenPath, type InstallResult } from './commands/install.js';
import { updateCommand, type UpdateResult } from './commands/update.js';
import { uninstallCommand, type UninstallResult } from './commands/uninstall.js';
import { statusCommand, type StatusResult } from './commands/status.js';
import { doctorCommand, type DoctorResult } from './commands/doctor.js';
import { checkpointCommand, type CheckpointResult } from './commands/checkpoint.js';
import { taskCommand, type TaskResult } from './commands/task.js';
import { initCommand, type InitResult } from './commands/init.js';
import { goalCommand, type GoalResult } from './commands/goal.js';
import { readTextIfExists } from '../core/fs-atomic.js';

const target: OutputTarget = { out: process.stdout, err: process.stderr };
const ENGINES_MIN = '22.12.0';

export interface RunCliOptions extends ContextOverrides {
  /** The argument list to parse. Defaults to `process.argv.slice(2)`. */
  argv?: string[];
}

/**
 * Programmatic entry point.
 *
 * Exported (and tested) separately from {@link main} so tests can drive the
 * whole command surface against a throwaway home directory without spawning a
 * process, while `main` stays a thin wrapper around it.
 */
export async function runCli(overrides: RunCliOptions = {}): Promise<number> {
  const argv = overrides.argv ?? process.argv.slice(2);

  let parsed: ParsedCli;
  try {
    parsed = parseCliArgs(argv);
  } catch (error) {
    if (error instanceof UsageError) {
      if (overrides.json) {
        emitJson(target, { ok: false, error: { code: error.code, message: error.message, hint: error.hint ?? null, exitCode: error.exitCode } });
      } else {
        target.err.write(`${formatErrorForHumans(error)}\n`);
        if (error.hint) target.err.write(`  ${error.hint}\n`);
      }
      return error.exitCode;
    }
    throw error;
  }
  const options = parsed.options;

  const interactive = Boolean(process.stdout.isTTY) && process.env.CI === undefined;

  const packageRoot = overrides.packageRoot ?? packageRootFromModule();
  const resolvedVersion = overrides.productVersion ?? (await resolveProductVersion(packageRoot));

  const ctx = createContext({
    ...overrides,
    scope: options.scope ?? 'global',
    dryRun: options.dryRun,
    force: options.force,
    assumeYes: options.assumeYes,
    withHooks: options.withHooks,
    takeBackup: options.takeBackup,
    agentFilter: options.agents,
    json: options.json,
    verbose: options.verbose,
    interactive,
    productVersion: resolvedVersion,
    logger: makeLogger({ json: options.json, verbose: options.verbose, interactive }, target),
    packageRoot,
  });

  ctx.logger.debug(`verity-mind ${resolvedVersion}`);

  if (options.version && parsed.command === undefined) {
    printLine(ctx, resolvedVersion);
    return 0;
  }
  if (options.help || parsed.command === 'help' || parsed.command === undefined) {
    printHelp(ctx, resolvedVersion);
    return parsed.command === undefined ? 2 : 0;
  }
  if (parsed.command === 'version') {
    printLine(ctx, resolvedVersion);
    return 0;
  }

  try {
    const result = await dispatch(ctx, parsed.command as string, options, parsed.positionals);
    render(ctx, result);
    return result.exitCode;
  } catch (error) {
    return handleFailure(ctx, error);
  }
}

type AnyCommandResult =
  | InstallResult
  | UpdateResult
  | UninstallResult
  | StatusResult
  | DoctorResult
  | CheckpointResult
  | TaskResult
  | InitResult
  | GoalResult;

async function dispatch(
  ctx: InstallContext,
  command: string,
  options: CliOptions,
  positionals: string[],
): Promise<AnyCommandResult> {
  switch (command) {
    case 'install':
      return installCommand(ctx, {
        scopeExplicit: options.scope !== undefined,
        agentExplicit: options.agents.length > 0,
        components: options.components,
      });
    case 'update':
      return updateCommand(ctx, { checkForUpdates: options.checkForUpdates });
    case 'uninstall':
      return uninstallCommand(ctx);
    case 'status':
      return statusCommand(ctx, { checkForUpdates: options.checkForUpdates });
    case 'doctor':
      return doctorCommand(ctx, { nodeVersion: process.versions.node, enginesMin: ENGINES_MIN });
    case 'checkpoint':
      return checkpointCommand(ctx, {
        taskId: options.taskId,
        state: options.state,
        owner: options.owner,
        objective: options.objective,
        note: options.note,
      });
    case 'task':
      return taskCommand(ctx, positionals[1] ?? 'list', positionals[2], {
        owner: options.owner,
        objective: options.objective,
      });
    case 'init':
      return initCommand(ctx, { full: options.full, mode: options.mode });
    case 'goal':
      return goalCommand(ctx, {
        objective: positionals[1] ?? '',
        riskLevel: options.riskLevel,
        domains: options.domains,
        owner: options.owner,
      });
    default:
      throw new UsageError(
        `Unknown command: ${command}`,
        'Available: install, update, uninstall, status, doctor, checkpoint, task, init, goal.',
      );
  }
}

function render(ctx: InstallContext, result: AnyCommandResult): void {
  if (ctx.json) {
    emitJson(target, result);
    return;
  }
  printHuman(ctx, result);
}

/** Print a "newer version available" hint, when the check ran and found one. */
function printUpdateCheck(log: Logger, check: UpdateCheck | undefined): void {
  if (check?.updateAvailable) {
    log.warn(`A newer version of verity-mind is available: ${check.latest} (you have ${check.installed}).`);
    log.info(`  ${check.installHint}`);
    log.info(`  ${check.refreshCommand}`);
  }
}

function printHuman(ctx: InstallContext, result: AnyCommandResult): void {
  const log = ctx.logger;

  switch (result.command) {
    case 'install':
    case 'update': {
      const counts = result.counts;
      log.info(`Done (${result.command}${ctx.dryRun ? ', dry run' : ''}).`);
      for (const [action, count] of Object.entries(counts)) {
        if (Number(count) > 0) log.info(`  ${String(count).padStart(4)} ${action}`);
      }
      if (!result.dryRun) {
        log.info(`  ${result.written} file(s) written${result.backupId ? `, backed up as ${result.backupId}` : ''}.`);
        if ('writtenPaths' in result && result.writtenPaths.length > 0) {
          const shown = result.writtenPaths.slice(0, 15);
          for (const target of shown) log.info(`    ${shortenPath(target, ctx.home)}`);
          if (result.writtenPaths.length > shown.length) {
            log.info(`    … and ${result.writtenPaths.length - shown.length} more`);
          }
        }
      }
      if (result.command === 'update' && result.schemaMigrated > 0) {
        log.info(`  manifest schema migrated ${result.schemaMigrated} step(s).`);
      }
      for (const message of result.messages) log.warn(message);
      if ('updateCheck' in result) printUpdateCheck(log, result.updateCheck);
      break;
    }
    case 'uninstall': {
      log.info(`Done (${ctx.dryRun ? 'dry run' : ''}).`);
      if (!ctx.dryRun) {
        log.info(`  ${result.removed} file(s) removed, ${result.kept.length} kept.`);
      }
      for (const kept of result.kept) log.warn(`kept ${kept.path} - ${kept.reason}`);
      break;
    }
    case 'status': {
      if (result.manifest === null) {
        log.info('Not installed in this scope.');
      } else {
        const status = result.manifest;
        log.info(`Installed ${status.productVersion} in ${status.scope} scope.`);
        log.info(`  managed files: ${status.managedFiles}, seeds: ${status.seedFiles}, backups: ${status.backups.length}`);
        if (status.modified.length > 0) log.warn(`  ${status.modified.length} file(s) modified since install.`);
        if (status.missing.length > 0) log.warn(`  ${status.missing.length} file(s) missing.`);
      }
      printUpdateCheck(log, result.updateCheck);
      break;
    }
    case 'doctor': {
      for (const check of result.checks) {
        const badge = check.status === 'fail' ? 'x' : check.status === 'warn' ? '!' : check.status === 'info' ? 'i' : 'v';
        log.info(`  [${badge}] ${check.id}: ${check.detail}`);
        for (const evidence of check.evidence ?? []) log.info(`        ${evidence}`);
      }
      break;
    }
    case 'checkpoint': {
      log.info(`Checkpoint #${result.checkpointId} recorded for task "${result.taskId}" (${result.state}).`);
      log.info(`  db: ${result.db}`);
      break;
    }
    case 'task': {
      if (result.sub === 'list') {
        const tasks = result.tasks ?? [];
        if (tasks.length === 0) {
          log.info('No tasks in the runtime store yet.');
          break;
        }
        for (const task of tasks) {
          log.info(`  ${task.id}  ${task.state}  ${task.owner}  ${task.objective}`);
        }
        break;
      }
      if (result.sub === 'show') {
        if (!result.task) {
          log.info('Task not found.');
          break;
        }
        const task = result.task;
        log.info(`${task.id}  ${task.state}  owner: ${task.owner}`);
        log.info(`  objective: ${task.objective}`);
        for (const checkpoint of result.checkpoints ?? []) {
          log.info(`  checkpoint ${checkpoint.state} @ ${checkpoint.createdAt}${checkpoint.note ? ` - ${checkpoint.note}` : ''}`);
        }
        break;
      }
      log.info(`Task "${result.sub}" recorded.`);
      break;
    }
    case 'init': {
      log.info(
        `init (${result.depth}, mode "${result.mode}"${ctx.dryRun ? ', dry run' : ''}) for ${result.adapters.join(', ')}.`,
      );
      for (const proposal of result.proposals) {
        const marker = proposal.willApply ? '+' : '=';
        log.info(`  ${marker} ${proposal.action.padEnd(8)} ${proposal.path} [${proposal.ownership}] ${proposal.diffSummary}`);
      }
      log.info(`  ${result.applied} applied, ${result.kept} kept.`);
      for (const message of result.messages) log.info(`  ${message}`);
      break;
    }
    case 'goal': {
      log.info(`Goal "${result.goalId}" created (${result.riskLevel}, domains: ${result.domains.join(', ')}).`);
      log.info(`  objective: ${result.objective}`);
      log.info(`  status: ${result.status}`);
      log.info(`  db: ${result.db}`);
      break;
    }
    default:
      log.info(JSON.stringify(result, null, 2));
  }
}

function handleFailure(ctx: InstallContext, error: unknown): number {
  if (error instanceof VerityError) {
    if (ctx.json) {
      emitJson(target, {
        ok: false,
        error: { code: error.code, message: error.message, hint: error.hint ?? null, exitCode: error.exitCode },
      });
    } else {
      ctx.logger.error(formatErrorForHumans(error));
      if (error.hint !== undefined) ctx.logger.error(`  ${error.hint}`);
    }
    return error.exitCode;
  }
  ctx.logger.error(formatErrorForHumans(error));
  return 1;
}

function printLine(ctx: InstallContext, text: string): void {
  void ctx;
  void target.out.write(`${text}\n`);
}

function printHelp(_ctx: InstallContext, version: string): void {
  const lines = [
    `verity-mind ${version}`,
    '',
    'Think critically. Engineer deliberately. Prove everything.',
    '',
    'Usage: verity-mind <command> [flags]',
    '',
    'Commands:',
    '  install      Install VERITY MIND into an agent environment',
    '  update       Reconcile an existing install with this package version',
    '  uninstall    Remove files this install wrote; modified files are kept',
    '  status       Show what is installed in this scope and whether it still holds',
    '  doctor       Diagnose a machine; exits non-zero when something blocks trust',
    '  checkpoint   Record a task checkpoint in the runtime store (used by hooks)',
    '  task         Manage task records: list, show <id>, start <id>',
    '  init         Generate agent config from the internal model (full|compact, auto|manual|off)',
    '  goal         Create a strategic goal record with acceptance criteria',
    '  version      Print the package version',
    '  help         Show this help',
    '',
    'Flags:',
    '  -g, --global       Install under the home directory (default)',
    '  -p, --project      Install into the current project',
    '      --dry-run      Show the plan without writing anything',
    '      --force        Replace even foreign or modified files (with a backup)',
    '  -y, --yes          Do not prompt',
  '      --check-for-updates  update/status: look up a newer package version on the registry',
    '      --with-hooks   Also merge the checkpoint hook entries into the agent hooks file',
    '      --no-backup    Skip taking a backup',
    '      --agent <id>   Target a specific agent (cursor, trae, opencode, generic)',
    '      --json         Emit one machine-readable JSON document',
    '      --task-id <id> Task id for checkpoint (default: working directory name)',
    '      --state <s>    Task state to record (default: IN_PROGRESS)',
    '      --owner <o>    Task owner',
    '      --objective <text>  Task objective',
    '      --note <text>  Checkpoint note',
    '      --full         init: run every pipeline stage',
    '      --compact      init: run mandatory stages only (default)',
    '      --mode <m>     init management mode: auto | manual | off',
    '      --components <ids>  install: comma-separated component ids (skip the prompt)',
    '      --risk-level <L>  goal risk level: L1 | L2 | L3 (default L2)',
    '      --domains <d>  goal affected domains, comma-separated (required)',
    '  -v, --verbose      Show debug lines',
    '  -h, --help         This help',
    '  -V, --version      The version',
    '',
  ];
  for (const line of lines) printLine(_ctx, line);
}

async function resolveProductVersion(packageRoot: string): Promise<string> {
  const text = await readTextIfExists(path.join(packageRoot, 'package.json'));
  if (text !== null) {
    try {
      const parsed = JSON.parse(text) as { version?: string };
      if (typeof parsed.version === 'string' && parsed.version.length > 0) return parsed.version;
    } catch {
      // Fall through to the unknown marker; a broken package.json is a doctor check.
    }
  }
  return '0.0.0-unknown';
}

/** Process wrapper used by the `bin` shim. */
export function main(): void {
  void runCli().then((code) => {
    process.exitCode = code;
  });
}
