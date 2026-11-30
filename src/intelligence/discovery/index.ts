import path from 'node:path';
import { readTextIfExists } from '../../core/fs-atomic.js';
import type { KnowledgeFact, ProjectIntelligence } from '../index.js';
import { detectLanguages, detectTestFrameworks, LANGUAGE_MARKERS } from '../update-scanners.js';

/**
 * Codebase discovery.
 *
 * Scans a project root and returns candidate facts, each with an evidence list,
 * so downstream knowledge management can tell *why* a fact was discovered and
 * whether it still holds on the next update. Deliberately focused on what can
 * be read directly from files (project name, languages, test frameworks); code
 * analysis for domains and contracts is added as the engine matures, without
 * changing this contract.
 *
 * Never returns an empty map that looks complete: if nothing can be detected,
 * the facts list is empty rather than a fabricated "complete" picture.
 */

export interface DiscoveryEngine {
  /** Scan a project root and return candidate facts, each with an evidence list. */
  discover(root: string): Promise<ProjectIntelligence>;
}

export function createDiscoveryEngine(): DiscoveryEngine {
  return {
    discover: async (root): Promise<ProjectIntelligence> => {
      const facts: KnowledgeFact[] = [];
      const now = new Date().toISOString();

      const projectName = await projectNameFact(root);
      if (projectName !== null) facts.push(projectName);

      const languages = await detectLanguages(root);
      for (const language of languages) {
        facts.push({
          key: `stack.language.${language}`,
          value: 'present',
          status: 'discovered',
          evidence: await languageEvidence(root, language),
          lastVerified: now,
        });
      }

      const frameworks = await detectTestFrameworks(root);
      for (const framework of frameworks) {
        facts.push({
          key: `test.framework.${framework}`,
          value: 'present',
          status: 'discovered',
          evidence: ['package.json'],
          lastVerified: now,
        });
      }

      return { version: 1, facts };
    },
  };
}

/** Which marker files actually exist for a detected language. */
async function languageEvidence(root: string, language: string): Promise<string[]> {
  const markers = LANGUAGE_MARKERS[language] ?? [];
  const found: string[] = [];
  for (const marker of markers) {
    if ((await readTextIfExists(path.join(root, marker))) !== null) found.push(marker);
  }
  return found;
}

async function projectNameFact(root: string): Promise<KnowledgeFact | null> {
  const text = await readTextIfExists(path.join(root, 'package.json'));
  if (text === null) return null;
  let pkg: { name?: string };
  try {
    pkg = JSON.parse(text);
  } catch {
    return null;
  }
  if (!pkg.name) return null;
  return {
    key: 'project.name',
    value: String(pkg.name),
    status: 'discovered',
    evidence: ['package.json'],
    lastVerified: new Date().toISOString(),
  };
}
