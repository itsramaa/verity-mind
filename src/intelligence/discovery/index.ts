import { NotImplementedError } from '../../core/errors.js';

/**
 * Codebase discovery (PRD §6.1, §7.2). The scanners that map a repository's
 * stack, architecture, domains, contracts, and test surface.
 *
 * This is the heaviest part of the system and is scheduled for v0.2. Until
 * then it is a stub: it will not return an empty map that looks complete, it
 * will fail and say why, so nothing downstream can mistake "we did not look"
 * for "we looked and found nothing".
 */

export interface DiscoveryEngine {
  /** Scan a project root and return candidate facts, each with an evidence list. */
  discover(root: string): Promise<unknown>;
}

export function createDiscoveryEngine(): DiscoveryEngine {
  throw new NotImplementedError('Codebase discovery for `/verity init`', 'v0.2');
}
