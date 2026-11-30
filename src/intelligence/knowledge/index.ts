import path from 'node:path';
import YAML from 'yaml';
import { listRelativeFiles, readTextIfExists, writeFileAtomic } from '../../core/fs-atomic.js';
import type { KnowledgeFact, KnowledgeStatus, ProjectIntelligence } from '../index.js';

/**
 * Knowledge storage for the `.verity-mind/` knowledge base.
 *
 * `load` reads the structured YAML docs and turns them into facts; `merge`
 * folds discovered facts in without dropping entries the user has confirmed;
 * `markStale` writes the resulting picture into `state/update.yml` so the next
 * `update` and `doctor` can report what went stale. A confirmed fact is only
 * ever demoted to `stale` - never silently removed or overwritten.
 */

export interface MarkStaleResult {
  /** Fact keys demoted to `stale` this run. */
  staleKeys: string[];
  /** Fact keys newly discovered this run. */
  addedKeys: string[];
  /** Fact keys that are stable (still `confirmed`). */
  confirmedKeys: string[];
  /** The full post-merge fact set, by key. */
  facts: KnowledgeFact[];
  /** True when a state document was written to disk. */
  updated: boolean;
}

export interface KnowledgeStore {
  /** Load the knowledge base at the given project root. */
  load(root: string): Promise<ProjectIntelligence>;
  /** Merge discovered facts into the knowledge base without dropping confirmed ones. */
  merge(base: ProjectIntelligence, incoming: ProjectIntelligence): Promise<ProjectIntelligence>;
  /**
   * Write the post-merge picture to `state/update.yml` and report which fact
   * keys went stale, which are new, and which stay confirmed.
   */
  markStale(
    root: string,
    base: ProjectIntelligence,
    incoming: ProjectIntelligence,
    dryRun?: boolean,
  ): Promise<MarkStaleResult>;
}

export function createKnowledgeStore(): KnowledgeStore {
  return { load, merge, markStale };
}

async function load(root: string): Promise<ProjectIntelligence> {
  const facts: KnowledgeFact[] = [];
  const configDir = path.join(root, '.verity-mind', 'config');
  let relativeFiles: string[];
  try {
    relativeFiles = await listRelativeFiles(configDir);
  } catch {
    return { version: 1, facts };
  }

  for (const relative of relativeFiles) {
    if (!/\.(ya?ml)$/i.test(relative)) continue;
    // scanners.yml is runtime config, not a knowledge document - skip it.
    if (relative === 'scanners.yml') continue;
    const text = await readTextIfExists(path.join(configDir, relative));
    if (text === null) continue;
    let parsed: unknown;
    try {
      parsed = YAML.parse(text);
    } catch {
      continue;
    }
    facts.push(...factsFromDoc(parsed, relative));
  }

  return { version: 1, facts };
}

/** Extract structured facts from one knowledge document. */
function factsFromDoc(parsed: unknown, docPath: string): KnowledgeFact[] {
  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) return [];
  const record = parsed as Record<string, unknown>;
  const docStatus: KnowledgeStatus = (record.status as KnowledgeStatus) ?? 'unknown';

  const facts: KnowledgeFact[] = [];
  // Each domain entry in domains.yml is a fact; the doc status carries its confidence.
  const domains = record.domains;
  if (Array.isArray(domains)) {
    for (const domain of domains) {
      const name = (domain as { name?: string } | null)?.name;
      if (typeof name === 'string') {
        facts.push({ key: `domain.${name}`, value: String(name), status: docStatus, evidence: [docPath] });
      }
    }
  }
  // A top-level project name is a fact when present.
  if (typeof record.name === 'string' && record.name !== '') {
    facts.push({ key: 'project.name', value: record.name, status: docStatus, evidence: [docPath] });
  }
  return facts;
}

/**
 * Fold discovered facts into the base, preserving every confirmed entry.
 *
 * - A confirmed fact keeps its value and status, even if discovery disagrees.
 * - A non-confirmed fact that discovery re-sees is refreshed to `discovered`.
 * - A non-confirmed fact that discovery did not re-see is demoted to `stale` -
 *   it was once believed and is now unverified, so the next report names it.
 * - A confirmed fact with no discovered counterpart is kept, untouched.
 */
async function merge(base: ProjectIntelligence, incoming: ProjectIntelligence): Promise<ProjectIntelligence> {
  const incomingKeys = new Set(incoming.facts.map((fact) => fact.key));
  const byKey = new Map<string, KnowledgeFact>();
  for (const fact of base.facts) byKey.set(fact.key, { ...fact });

  for (const fact of incoming.facts) {
    const existing = byKey.get(fact.key);
    if (existing !== undefined && existing.status === 'confirmed') {
      byKey.set(fact.key, existing); // confirmed wins; never overwrite
      continue;
    }
    byKey.set(fact.key, { ...fact, status: 'discovered' });
  }

  // Demote base facts discovery no longer sees - unless they are confirmed.
  for (const [key, fact] of byKey.entries()) {
    if (fact.status !== 'confirmed' && fact.status !== 'stale' && !incomingKeys.has(key)) {
      byKey.set(key, { ...fact, status: 'stale' });
    }
  }

  return { version: Math.max(base.version, incoming.version), facts: [...byKey.values()] };
}

/**
 * Write the merged picture to `state/update.yml` and report which fact keys
 * went stale, which are new, and which stay confirmed.
 */
async function markStale(
  root: string,
  base: ProjectIntelligence,
  incoming: ProjectIntelligence,
  dryRun = false,
): Promise<MarkStaleResult> {
  const merged = await merge(base, incoming);
  const baseKeys = new Set(base.facts.map((fact) => fact.key));
  const incomingKeys = new Set(incoming.facts.map((fact) => fact.key));

  const staleKeys = merged.facts.filter((fact) => fact.status === 'stale').map((fact) => fact.key);
  const confirmedKeys = merged.facts.filter((fact) => fact.status === 'confirmed').map((fact) => fact.key);
  const addedKeys = [...incomingKeys].filter((key) => !baseKeys.has(key));

  const document = {
    version: 1,
    updatedAt: new Date().toISOString(),
    stale: staleKeys,
    confirmed: confirmedKeys,
    added: addedKeys,
    facts: merged.facts.map((fact) => ({
      key: fact.key,
      value: fact.value,
      status: fact.status,
      evidence: fact.evidence,
      lastVerified: fact.lastVerified ?? null,
    })),
  };

  if (!dryRun) {
    const stateDir = path.join(root, '.verity-mind', 'state');
    await writeFileAtomic(path.join(stateDir, 'update.yml'), YAML.stringify(document));
  }

  return { staleKeys, addedKeys, confirmedKeys, facts: merged.facts, updated: !dryRun };
}
