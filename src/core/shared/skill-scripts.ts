import path from 'node:path';
import { existsSync } from 'node:fs';
import type { InstallContext } from '../context.js';
import { VerityError } from '../errors.js';
import { runCommand, type CommandResult } from './process-runner.js';

/**
 * The closed registry of skill scripts (PRD extension §7, SCR-02/SCR-03).
 *
 * An agent launches a deterministic check the same way on any supported host.
 * Launching only a name from this registry - never an arbitrary path - is what
 * keeps the "never run untrusted code" property the rest of the package relies
 * on. The registry describes *what* each script does so a host can present the
 * right check without re-deriving it.
 */

export const SCRIPT_REGISTRY: Readonly<Record<string, string>> = {
  'environment-detector': 'Report the runtime, package manager, and tools available.',
  'project-scanner': 'Snapshot the codebase layout, languages, and rough file count.',
  'change-detector': 'What changed since the last init/update (incremental support).',
  'knowledge-validator': 'Check that .verity-mind/config documents carry version + status.',
  'verification-runner': 'Run a check command and capture its actual result.',
  'git-safety-checker': 'Detect staged changes and merge conflicts before a write.',
  'calc-assert': 'Verify a computed value against an independently derived expected value, with float tolerance.',
  'state-assert': 'Verify a post-condition read back after a mutation; keeps absent/null/0/"" distinct.',
  'completion-checker': 'Refuse COMPLETE unless every acceptance criterion is verified.',
  'dead-code-scanner': 'List unused-code candidates with a guessed intent (never deletes).',
  'duplication-scanner': 'Find near-duplicate code blocks as a DRY signal.',
  'stale-test-checker': 'Find tests importing code that moved or no longer exports a symbol.',
};

export const SCRIPT_NAMES: readonly string[] = Object.keys(SCRIPT_REGISTRY);

export function isKnownScript(name: string): boolean {
  return name in SCRIPT_REGISTRY;
}

/**
 * Where a named script's source lives in an installed or bundled package.
 *
 * From the package tree this is `assets/skills/verity-mind/scripts/<name>.mjs`;
 * an install copies the same tree into the agent's skill directory. Resolving
 * `packageRoot` first mirrors `registry.ts`, so a relative context still lands
 * on the real tree.
 */
export function bundledScriptPath(ctx: InstallContext, name: string): string {
  return path.join(path.resolve(ctx.packageRoot), 'assets', 'skills', 'verity-mind', 'scripts', `${name}.mjs`);
}

export interface ScriptLaunch {
  command: string;
  args: string[];
  /** How the host should understand this launch. */
  note: string;
}

/**
 * The adapter mechanism: the exact launch for a script on a given host.
 *
 * Every host in this build executes scripts with Node, so the launch is
 * `node <scriptPath> [args...]`. Keeping it behind one function means a future
 * adapter with a different runner changes only this table, not every caller.
 */
export function launchScript(name: string, scriptPath: string, args: string[] = []): ScriptLaunch {
  return {
    command: 'node',
    args: [scriptPath, ...args],
    note: `${name} runs with Node; stdout is one JSON document and the exit code is 0/1.`,
  };
}

export interface RunScriptResult {
  name: string;
  ok: boolean;
  exitCode: number;
  stdout: string;
  stderr: string;
  /** Parsed JSON from the script, when the script printed one. */
  parsed: Record<string, unknown> | null;
  launch: ScriptLaunch;
}

/**
 * Does a structured verdict agree that the check passed?
 *
 * A script is the source of its own verdict: the "read-only" scripts report a
 * boolean `ok`, while the gate scripts (verification-runner, completion-checker)
 * report a `status`. When a script prints JSON, that verdict is the strongest
 * signal, so we prefer it over the exit code.
 */
function verdictAgrees(parsed: Record<string, unknown>): boolean {
  if (parsed.ok === true) return true;
  return parsed.status === 'VERIFIED' || parsed.status === 'COMPLETE';
}

/**
 * Run a known skill script and capture the real result.
 *
 * The script is resolved from the package, so it works in development and from
 * an install alike. A script that is unknown, or whose source is missing, is a
 * hard error - the module never invents a pass for a check it could not run.
 */
export function runScript(ctx: InstallContext, name: string, args: string[] = [], cwd?: string): RunScriptResult {
  if (!isKnownScript(name)) {
    throw new VerityError('UNKNOWN_SCRIPT', `Unknown skill script "${name}".`, {
      exitCode: 2,
      hint: `Known scripts: ${SCRIPT_NAMES.join(', ')}.`,
    });
  }

  const scriptPath = bundledScriptPath(ctx, name);
  if (!existsSync(scriptPath)) {
    throw new VerityError('SCRIPT_MISSING', `Skill script source not found at ${scriptPath}.`, {
      exitCode: 69,
      hint: 'The package installation looks incomplete. Reinstall verity-mind, then retry.',
    });
  }

  const launch = launchScript(name, scriptPath, args);
  const result: CommandResult = runCommand(launch.command, launch.args, {
    timeoutMs: 120_000,
    cwd,
  });

  let parsed: Record<string, unknown> | null = null;
  if (result.stdout.trim().length > 0) {
    try {
      parsed = JSON.parse(result.stdout) as Record<string, unknown>;
    } catch {
      parsed = null;
    }
  }

  const ok = result.ok && parsed !== null ? verdictAgrees(parsed) : result.ok;

  return {
    name,
    ok,
    exitCode: result.exitCode,
    stdout: result.stdout,
    stderr: result.stderr,
    parsed,
    launch,
  };
}
