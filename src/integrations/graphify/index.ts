import { runCommand } from '../../core/shared/process-runner.js';
import type { InstallContext } from '../../core/context.js';

/**
 * Graphify integration, detection only.
 *
 * PRD §9 is explicit: Graphify is external code intelligence; VERITY MIND must
 * reuse it, never rebuild it. So this module's only job is to decide *how* the
 * host would be queried - CLI or MCP - and record that choice. The actual
 * queries belong to the discovery layer (v0.2), and this file stays out of the
 * way of Graphify's own config.
 */

export type GraphifyDetection = {
  detected: boolean;
  /** How Graphify would be reached, most specific first. */
  via: Array<'cli' | 'mcp'>;
  detail: string;
};

const CLI_COMMAND = 'graphify';

export function detectGraphify(ctx: InstallContext): GraphifyDetection {
  const via: GraphifyDetection['via'] = [];
  const evidence: string[] = [];

  const mcpEnv = ctx.env.VERITY_MIND_GRAPHIFY_MCP;
  if (typeof mcpEnv === 'string' && mcpEnv.length > 0) {
    via.push('mcp');
    evidence.push(`Graphify MCP endpoint is exposed via ${mcpEnv}`);
  }

  const probe = probeCli(ctx);
  if (probe.found) {
    via.unshift('cli');
    evidence.push(`Graphify CLI is on PATH${probe.version ? ` (${probe.version})` : ''}`);
  }

  return {
    detected: via.length > 0,
    via,
    detail: via.length === 0
      ? 'No Graphify CLI on PATH and no MCP endpoint configured. The host will fall back to native discovery.'
      : via.join(' + '),
  };
}

type CliProbe = { found: boolean; version?: string };

function probeCli(_ctx: InstallContext): CliProbe {
  const result = runCommand(CLI_COMMAND, ['--version'], { timeoutMs: 3000 });
  if (!result.ok) {
    // Not on PATH (or not executable): absent.
    return { found: false };
  }
  const version = result.stdout.trim().split('\n')[0]?.trim();
  return { found: true, version: version && version.length > 0 ? version : undefined };
}
