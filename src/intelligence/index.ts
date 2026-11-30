import { createDiscoveryEngine } from './discovery/index.js';
import { createKnowledgeStore } from './knowledge/index.js';
import type { DiscoveryEngine } from './discovery/index.js';
import type { KnowledgeStore, MarkStaleResult } from './knowledge/index.js';

/**
 * Project intelligence.
 *
 * This folder is the skeleton the installer ships so import paths are stable
 * from v0.1 onward. Its real work - discovering a repository's stack, domains,
 * contracts, and test surface, then persisting the result as YAML plus
 * Markdown under `.verity-mind/` - lives in `discovery/` and `knowledge/`.
 *
 * The create/read/update/delete contract for each `.verity-mind/` file class is
 * the machine-readable policy `assets/skills/verity-mind/lifecycle.yml`; the
 * narrative is in `assets/skills/verity-mind/references/intelligence.md`.
 */

/** A structured fact about the project, with a confidence status per `references/intelligence.md`. */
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

export { createDiscoveryEngine, createKnowledgeStore };
export type { DiscoveryEngine, KnowledgeStore, MarkStaleResult };
