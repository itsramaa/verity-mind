import path from 'node:path';
import { parseArgs } from 'node:util';
import { UsageError } from '../core/errors.js';

/**
 * Flat, explicit flag set.
 *
 * There is no "install everything and infer the rest" mode: scope, agent, and
 * backup are choices a user must be able to see in the plan. An unknown flag
 * becomes a UsageError (exit 2) rather than being silently ignored, because an
 * ignored flag is a silently skipped requirement.
 */

export interface CliOptions {
  scope?: 'global' | 'project';
  dryRun: boolean;
  force: boolean;
  assumeYes: boolean;
  withHooks: boolean;
  takeBackup: boolean;
  agents: string[];
  json: boolean;
  verbose: boolean;
  help: boolean;
  version: boolean;
  /** Force a registry lookup for a newer package version (update / status). */
  checkForUpdates: boolean;
  /** Task-lifecycle flags (checkpoint / task commands). */
  taskId: string;
  state?: string;
  owner?: string;
  objective?: string;
  note?: string;
  /** Init pipeline flags. */
  full: boolean;
  compact: boolean;
  mode?: string;
  /** Install component filter (comma-separated component ids). */
  components?: string;
  /** Goal command flags. */
  riskLevel?: string;
  domains?: string;
}

type BoolSpec = { type: 'boolean'; short?: string };
type StringSpec = { type: 'string'; short?: string; multiple?: boolean };

const OPTION_SPECS: Record<string, BoolSpec | StringSpec> = {
  global: { type: 'boolean', short: 'g' },
  project: { type: 'boolean', short: 'p' },
  'dry-run': { type: 'boolean' },
  force: { type: 'boolean' },
  yes: { type: 'boolean', short: 'y' },
  'with-hooks': { type: 'boolean' },
  'no-backup': { type: 'boolean' },
  agent: { type: 'string', multiple: true },
  json: { type: 'boolean' },
  verbose: { type: 'boolean', short: 'v' },
  help: { type: 'boolean', short: 'h' },
  version: { type: 'boolean', short: 'V' },
  'check-for-updates': { type: 'boolean' },
  // Runtime / task-lifecycle flags
  'task-id': { type: 'string' },
  state: { type: 'string' },
  owner: { type: 'string' },
  objective: { type: 'string' },
  note: { type: 'string' },
  // Init pipeline flags
  full: { type: 'boolean' },
  compact: { type: 'boolean' },
  mode: { type: 'string' },
  // Install component filter
  components: { type: 'string' },
  // Goal command flags
  'risk-level': { type: 'string' },
  domains: { type: 'string' },
};

export interface ParsedCli {
  command: string | undefined;
  positionals: string[];
  options: CliOptions;
}

/**
 * The default task id when `--task-id` is omitted.
 *
 * A single constant ("default") meant every checkpoint - in every project -
 * landed on the same task row, so unrelated work collided. Deriving the id from
 * the working directory scopes the default to the project the agent is in; pass
 * `--task-id` explicitly to keep several tasks apart in one directory.
 */
export function defaultTaskId(cwd: string): string {
  const name = path.basename(cwd).trim();
  return name.length > 0 ? name : 'default';
}

export function parseCliArgs(argv: string[]): ParsedCli {
  let parsed: { values: NodeJS.Dict<string | string[] | boolean>; positionals: string[] };
  try {
    parsed = parseArgs({ args: argv, allowPositionals: true, options: OPTION_SPECS });
  } catch (error) {
    throw new UsageError(formatArgError(error), helpPointer());
  }

  const values = parsed.values;
  const bothScopes = Boolean(values.global) && Boolean(values.project);
  if (bothScopes) {
    throw new UsageError(
      '--global and --project are mutually exclusive.',
      '`--global` writes under your home directory; `--project` writes into the current project.',
    );
  }

  const bothDepths = Boolean(values.full) && Boolean(values.compact);
  if (bothDepths) {
    throw new UsageError('--full and --compact are mutually exclusive.', 'Pick one, or neither for compact (the default).');
  }

  const scope = values.global ? 'global' : values.project ? 'project' : undefined;

  return {
    command: parsed.positionals[0] ?? undefined,
    positionals: parsed.positionals,
    options: {
      scope,
      dryRun: Boolean(values['dry-run']),
      force: Boolean(values.force),
      assumeYes: Boolean(values.yes),
      withHooks: Boolean(values['with-hooks']),
      takeBackup: values['no-backup'] ? false : true,
      agents: values.agent === undefined ? [] : (values.agent as string[]),
      json: Boolean(values.json),
      verbose: Boolean(values.verbose),
      help: Boolean(values.help),
      version: Boolean(values.version),
      checkForUpdates: Boolean(values['check-for-updates']),
      taskId: typeof values['task-id'] === 'string' ? values['task-id'] : defaultTaskId(process.cwd()),
      state: typeof values.state === 'string' ? values.state : undefined,
      owner: typeof values.owner === 'string' ? values.owner : undefined,
      objective: typeof values.objective === 'string' ? values.objective : undefined,
      note: typeof values.note === 'string' ? values.note : undefined,
      full: Boolean(values.full),
      compact: Boolean(values.compact),
      mode: typeof values.mode === 'string' ? values.mode : undefined,
      components: typeof values.components === 'string' ? values.components : undefined,
      riskLevel: typeof values['risk-level'] === 'string' ? values['risk-level'] : undefined,
      domains: typeof values.domains === 'string' ? values.domains : undefined,
    },
  };
}

function helpPointer(): string | undefined {
  return 'Run `verity-mind help` to see every flag.';
}

function formatArgError(error: unknown): string {
  if (error instanceof Error) {
    const code = (error as { code?: string }).code;
    if (code === 'ERR_PARSE_ARGS_INVALID_VALUE') return error.message;
    return `${error.message}`;
  }
  return String(error);
}
