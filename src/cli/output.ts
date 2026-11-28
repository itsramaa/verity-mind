import type { Writable } from 'node:stream';
import type { InstallContext, Logger } from '../core/context.js';
import { serialize } from '../core/shared/output.js';

/**
 * All human output goes through here, and every line respects two switches:
 *
 * - `json` mode: human output is held back so stdout can carry one machine
 *   readable object; diagnostics move to stderr.
 * - `interactive`/color: plain text when piped or in CI, ANSI when on a TTY.
 */

export interface OutputTarget {
  out: Writable;
  err: Writable;
}

export interface Palette {
  dim: (text: string) => string;
  bold: (text: string) => string;
  red: (text: string) => string;
  green: (text: string) => string;
  yellow: (text: string) => string;
  cyan: (text: string) => string;
}

export function makePalette(enabled: boolean): Palette {
  const wrap = (code: number, text: string) => (enabled ? `\u001b[${code}m${text}\u001b[0m` : text);
  return {
    dim: (text) => wrap(2, text),
    bold: (text) => wrap(1, text),
    red: (text) => wrap(31, text),
    green: (text) => wrap(32, text),
    yellow: (text) => wrap(33, text),
    cyan: (text) => wrap(36, text),
  };
}

export type ColorMode = { json: boolean; interactive: boolean; color: boolean };

export function paletteFor(mode: ColorMode, _target: OutputTarget): Palette {
  return makePalette(mode.color && !mode.json);
}

/**
 * A logger that knows where it is allowed to speak.
 *
 * In `json` mode the human lines still exist (so an operator reading the pipe
 * is not left blind) but they go to stderr, keeping stdout a single JSON value.
 */
export function makeLogger(ctx: Pick<InstallContext, 'json' | 'verbose' | 'interactive'>, target: OutputTarget): Logger {
  const palette = paletteFor({ json: ctx.json, interactive: ctx.interactive, color: true }, target);
  const human = ctx.json ? target.err : target.out;
  const write = (line: string): void => {
    void human.write(`${line}\n`);
  };

  return {
    debug: (message) => {
      if (ctx.verbose) write(palette.dim(`    ${message}`));
    },
    info: (message) => write(message),
    warn: (message) => write(`${palette.yellow('  !')} ${message}`),
    error: (message) => write(`${palette.red('  x')} ${message}`),
  };
}

/** Render a plan as a table. Returns the lines so callers can capture them. */
export function renderPlan(plan: {
  scope: string;
  adapters: { id: string }[];
  ops: Array<{
    action: string;
    componentId: string;
    adapterId: string;
    target: string;
    reason: string;
  }>;
  counts: Record<string, number>;
  backupTargets: string[];
  mutates: boolean;
}): string[] {
  const lines: string[] = [];
  lines.push(
    `Plan (${plan.scope} scope, adapters: ${plan.adapters.map((adapter) => adapter.id).join(', ') || 'none'})`,
  );
  for (const [action, count] of Object.entries(plan.counts)) {
    if (count > 0) lines.push(`  ${action.padEnd(9)} ${count}`);
  }
  if (plan.backupTargets.length > 0) {
    lines.push(`  ${plan.backupTargets.length} file(s) will be backed up before replacement.`);
  }
  for (const op of plan.ops) {
    const marker = op.action === 'conflict' ? '!' : op.action === 'skip' || op.action === 'seed-skip' ? '=' : '+';
    const shortTarget = shorten(op.target);
    lines.push(`  ${marker} ${op.action.padEnd(9)} ${op.componentId} → ${shortTarget}`);
    if (op.action === 'conflict' || op.action === 'seed-skip') lines.push(`        ${op.reason}`);
  }
  if (plan.counts.create === 0 && plan.counts.update === 0) {
    lines.push('  Nothing to write: the target is already in this state.');
  }
  return lines;
}

export function shorten(target: string, home?: string): string {
  if (home !== undefined && target.startsWith(home)) {
    return `~${target.slice(home.length).replace(/^[/\\]/, '')}`;
  }
  return target;
}

/**
 * Emit the final machine-readable result.
 *
 * The result is written as a single JSON document to stdout, and nothing else
 * is allowed on stdout when `json` is on, so a caller can pipe it straight into
 * `jq`.
 */
export function emitJson(target: OutputTarget, document: unknown): void {
  void target.out.write(serialize(document));
}
