import { NotImplementedError } from '../core/errors.js';

/**
 * Project intelligence (PRD §6.1, §8).
 *
 * This folder is the skeleton the installer ships so import paths are stable
 * from v0.1 onward. Its real work - discovering a repository's stack, domains,
 * contracts, and test surface, then persisting the result as YAML plus
 * Markdown under `.engineering/` - lands in v0.2.
 *
 * Until then every entry point is an explicit `NotImplementedError` naming the
 * milestone, so nothing in this package pretends to understand a codebase it has
 * not actually analysed.
 */

/** A structured fact about the project, with a confidence status per PRD §8.3. */
export type KnowledgeStatus = 'confirmed' | 'discovered' | 'inferred' | 'unknown' | 'stale';

export interface KnowledgeFact {
  key: string;
  value: string;
  status: KnowledgeStatus;
  evidence: string[];
  lastVerified?: string;
}

export interface ProjectIntelligence {
  version: number;
  facts: KnowledgeFact[];
}

/** Build the initial intelligence tree for a codebase. */
export async function initIntelligence(): Promise<ProjectIntelligence> {
  throw new NotImplementedError('`/verity init` - building project intelligence', 'v0.2');
}

/** Incrementally refresh intelligence after a codebase change. */
export async function updateIntelligence(): Promise<ProjectIntelligence> {
  throw new NotImplementedError('`/verity update` - incremental project intelligence', 'v0.2');
}
