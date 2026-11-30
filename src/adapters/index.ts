import type { AgentAdapter } from './types.js';
import { cursorAdapter } from './cursor/index.js';
import { genericAdapter } from './generic/index.js';
import { opencodeAdapter } from './opencode/index.js';
import { traeAdapter } from './trae/index.js';

/**
 * Every adapter this build knows about, in preference order.
 *
 * Order matters only for reporting: when several adapters are detected the
 * installer writes to all of them, because a user running Cursor and a second
 * agent wants the skill in both places.
 */
export const ADAPTERS: readonly AgentAdapter[] = [
  cursorAdapter,
  traeAdapter,
  opencodeAdapter,
  genericAdapter,
];

export function findAdapter(id: string): AgentAdapter | undefined {
  return ADAPTERS.find((adapter) => adapter.id === id);
}

export function adapterIds(): string[] {
  return ADAPTERS.map((adapter) => adapter.id);
}

export type { AgentAdapter, AdapterTargets, DetectionResult } from './types.js';
