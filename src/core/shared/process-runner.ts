import { spawnSync } from 'node:child_process';

/**
 * Shared process runner (PRD extension §7.5, §9).
 *
 * The one place that shells out. The CLI and any tool that needs to probe or
 * run an external command go through here so the behavior - how errors surface,
 * how output is captured - is identical everywhere instead of scattered.
 */

export interface CommandResult {
  ok: boolean;
  exitCode: number;
  stdout: string;
  stderr: string;
  /** Set when the command could not be launched at all (e.g. not on PATH). */
  error?: string;
}

export interface RunOptions {
  timeoutMs?: number;
  cwd?: string;
}

export function runCommand(command: string, args: string[] = [], options: RunOptions = {}): CommandResult {
  const result = spawnSync(command, args, {
    encoding: 'utf8',
    timeout: options.timeoutMs ?? 3000,
    cwd: options.cwd,
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  if (result.error !== undefined) {
    const code = (result.error as NodeJS.ErrnoException).code;
    if (code === 'ENOENT') {
      return { ok: false, exitCode: -1, stdout: '', stderr: '', error: `command not found: ${command}` };
    }
    return { ok: false, exitCode: -1, stdout: '', stderr: '', error: result.error.message };
  }

  const exitCode = result.status ?? -1;
  return {
    ok: exitCode === 0,
    exitCode,
    stdout: result.stdout ?? '',
    stderr: result.stderr ?? '',
  };
}
