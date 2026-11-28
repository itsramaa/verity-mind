import { ADAPTERS, findAdapter, type AgentAdapter } from '../adapters/index.js';
import type { AdapterRecord } from './schema.js';
import type { InstallContext } from './context.js';
import { UsageError, VerityError } from './errors.js';

/**
 * Environment discovery.
 *
 * Detection is separated from installation so the plan can be shown before
 * anything is written, and so `doctor` can report what was found even when the
 * user is not installing. Nothing here writes to disk.
 */

export type DetectedAdapter = {
  adapter: AgentAdapter;
  record: AdapterRecord;
};

export type DiscoveryReport = {
  all: DetectedAdapter[];
  /** Adapters the current command will act on. */
  selected: AgentAdapter[];
  /** Adapters that were found but cannot be used, with the reason. */
  unusable: Array<{ adapter: AgentAdapter; reason: string }>;
  /** True when selection was driven by an explicit `--agent` flag. */
  forced: boolean;
};

async function detectOne(ctx: InstallContext, adapter: AgentAdapter): Promise<DetectedAdapter> {
  const result = await adapter.detect(ctx);
  return {
    adapter,
    record: {
      id: adapter.id,
      detected: result.detected,
      supported: adapter.supported,
      evidence: result.evidence,
      ...(result.note === undefined ? {} : { note: result.note }),
    },
  };
}

export async function detectAdapters(ctx: InstallContext): Promise<DiscoveryReport> {
  const all: DetectedAdapter[] = [];
  for (const adapter of ADAPTERS) {
    all.push(await detectOne(ctx, adapter));
  }

  const unusable: Array<{ adapter: AgentAdapter; reason: string }> = [];
  for (const entry of all) {
    if (!entry.record.supported) {
      unusable.push({
        adapter: entry.adapter,
        reason: entry.adapter.unsupportedReason ?? 'Not supported by this version.',
      });
    }
  }

  const filter = ctx.agentFilter;
  if (filter.length === 0) {
    const selected = all
      .filter((entry) => entry.record.supported && entry.record.detected)
      .map((entry) => entry.adapter);
    return { all, selected, unusable, forced: false };
  }

  const selected: AgentAdapter[] = [];
  for (const id of filter) {
    const adapter = findAdapter(id);
    if (!adapter) {
      throw new UsageError(
        `Unknown agent "${id}".`,
        `Known agents: ${ADAPTERS.map((entry) => entry.id).join(', ')}.`,
      );
    }
    if (!adapter.supported) {
      throw new VerityError(
        'ADAPTER_UNSUPPORTED',
        `Cannot install for "${adapter.displayName}": ${adapter.unsupportedReason ?? 'not supported by this version.'}`,
        { exitCode: 3 },
      );
    }
    if (!selected.includes(adapter)) selected.push(adapter);
  }

  return { all, selected, unusable, forced: true };
}

/**
 * Selection used by `install`/`update`: an empty selection is a hard failure
 * with an actionable message, because writing nothing while reporting success
 * would be exactly the kind of fake completion this product exists to prevent.
 */
export function requireSelection(report: DiscoveryReport, action: string): AgentAdapter[] {
  if (report.selected.length > 0) return report.selected;

  const found = report.all.filter((entry) => entry.record.detected).map((entry) => entry.adapter.id);
  const known = ADAPTERS.map((entry) => entry.id).join(', ');
  const foundText =
    found.length > 0
      ? `Detected but not supported by this version: ${found.join(', ')}.`
      : 'No known agent environment was detected.';

  throw new VerityError('NO_AGENT_SELECTED', `Nothing to ${action} for: no supported agent environment.`, {
    exitCode: 4,
    hint: `${foundText} Force a target with --agent <id> (available: ${known}).`,
  });
}
