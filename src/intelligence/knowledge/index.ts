import { NotImplementedError } from '../../core/errors.js';

/**
 * Knowledge storage (PRD §8). The YAML-and-Markdown layout under `.engineering/`
 * that `/verity init` and `/verity update` read and write.
 *
 * The storage layer - where files are loaded, how confidence is propagated, and
 * how confirmed decisions are preserved across an update - ships in v0.2. This
 * module only declares the contract so callers can be written against it.
 */

export interface KnowledgeStore {
  /** Load the knowledge base at the given root. */
  load(root: string): Promise<unknown>;
  /** Merge discovered facts into a knowledge base without dropping confirmed ones. */
  merge(base: unknown, incoming: unknown): Promise<unknown>;
}

export function createKnowledgeStore(): KnowledgeStore {
  throw new NotImplementedError('The knowledge store for `.engineering/` documents', 'v0.2');
}
