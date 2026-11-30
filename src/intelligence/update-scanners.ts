import path from 'node:path';
import YAML from 'yaml';
import type { InstallContext } from '../core/context.js';
import { readTextIfExists, writeFileAtomic } from '../core/fs-atomic.js';

/**
 * Scanner config sync - detects project languages and test frameworks,
 * updates `.verity-mind/config/scanners.yml` accordingly.
 *
 * This runs as part of `verity update` to keep the scanner config in sync
 * with the project's actual dependencies and languages.
 */

export interface ScannerSyncResult {
  updated: boolean;
  languages: string[];
  testFrameworks: string[];
  extensions: string[];
}

/** Language markers used to detect which languages a project uses. */
export const LANGUAGE_MARKERS: Record<string, string[]> = {
  typescript: ['tsconfig.json'],
  javascript: ['package.json'],
  python: ['requirements.txt', 'pyproject.toml', 'setup.py'],
  go: ['go.mod', 'go.sum'],
  rust: ['Cargo.toml', 'Cargo.lock'],
  java: ['pom.xml', 'build.gradle', 'build.gradle.kts'],
  csharp: ['*.csproj', '*.sln'],
  php: ['composer.json'],
  ruby: ['Gemfile'],
  swift: ['Package.swift'],
  kotlin: ['build.gradle.kts', 'build.gradle'],
  scala: ['build.sbt'],
  c: ['CMakeLists.txt', 'Makefile'],
  cplusplus: ['CMakeLists.txt', 'Makefile'],
};

/** Test-framework dependency markers used to detect which test frameworks a project uses. */
export const TEST_FRAMEWORKS: Record<string, string[]> = {
  vitest: ['vitest'],
  jest: ['jest'],
  mocha: ['mocha'],
  playwright: ['playwright', '@playwright/test'],
  cypress: ['cypress'],
  pytest: ['pytest', 'pytest'],
  cargo_test: ['cargo'],
  go_test: ['go'],
};

/** Detect which languages are in use based on project files. */
export async function detectLanguages(projectRoot: string): Promise<string[]> {
  const found: string[] = [];
  for (const [language, markers] of Object.entries(LANGUAGE_MARKERS)) {
    for (const marker of markers) {
      // Skip glob patterns (like *.csproj) for now
      if (marker.startsWith('*')) continue;
      const markerPath = path.join(projectRoot, marker);
      const text = await readTextIfExists(markerPath);
      if (text !== null) {
        if (!found.includes(language)) found.push(language);
        break;
      }
    }
  }
  return found;
}

/** Detect which test frameworks are in use based on package.json dependencies. */
export async function detectTestFrameworks(projectRoot: string): Promise<string[]> {
  const found: string[] = [];
  try {
    const pkgText = await readTextIfExists(path.join(projectRoot, 'package.json'));
    if (pkgText === null) return found;
    const pkg = JSON.parse(pkgText);
    const deps = { ...pkg.dependencies, ...pkg.devDependencies };
    for (const [framework, markers] of Object.entries(TEST_FRAMEWORKS)) {
      if (markers.some((marker) => deps[marker])) {
        found.push(framework);
      }
    }
  } catch {
    // package.json not valid JSON or not found
  }
  return found;
}

/** Map detected languages to file extensions. */
export function languageToExtensions(languages: string[]): string[] {
  const extMap: Record<string, string[]> = {
    typescript: ['.ts', '.tsx'],
    javascript: ['.js', '.jsx', '.mjs', '.cjs'],
    python: ['.py'],
    go: ['.go'],
    rust: ['.rs'],
    java: ['.java'],
    csharp: ['.cs'],
    php: ['.php'],
    ruby: ['.rb'],
    swift: ['.swift'],
    kotlin: ['.kt'],
    scala: ['.scala'],
    c: ['.c', '.h'],
    cplusplus: ['.cpp', '.cc', '.cxx', '.h', '.hpp'],
  };
  const extensions = new Set<string>();
  for (const lang of languages) {
    for (const ext of extMap[lang] ?? []) {
      extensions.add(ext);
    }
  }
  return [...extensions];
}

/** Sync the scanner config with detected project state. */
export async function syncScannerConfig(ctx: InstallContext): Promise<ScannerSyncResult> {
  const languages = await detectLanguages(ctx.projectRoot);
  const testFrameworks = await detectTestFrameworks(ctx.projectRoot);
  const extensions = languageToExtensions(languages);

  // Load existing config if present
  const configPath = path.join(ctx.projectRoot, '.verity-mind', 'config', 'scanners.yml');
  let existing: Record<string, unknown> | null = null;
  const existingText = await readTextIfExists(configPath);
  if (existingText !== null) {
    try {
      existing = YAML.parse(existingText) as Record<string, unknown>;
    } catch {
      // malformed config, start fresh
      existing = null;
    }
  }

  // Build the merged config
  const baseConfig: Record<string, unknown> = existing ?? { version: 1, updatedAt: '' };
  const now = new Date().toISOString();
  baseConfig.updatedAt = now;

  // Update extensions for code scanners (preserve user excludePatterns)
  for (const scanner of ['dead-code-scanner', 'duplication-scanner']) {
    const scannerConfig = (baseConfig[scanner] as Record<string, unknown>) ?? {};
    // Merge extensions: user's custom extensions + detected extensions
    const userExts = Array.isArray(scannerConfig.extensions) ? scannerConfig.extensions as string[] : [];
    const mergedExts = [...new Set([...userExts, ...extensions])];
    scannerConfig.extensions = mergedExts;
    baseConfig[scanner] = scannerConfig;
  }

  // Update test patterns based on detected frameworks
  const testConfig = (baseConfig['stale-test-checker'] as Record<string, unknown>) ?? {};
  if (testFrameworks.length > 0) {
    // Keep default test patterns, add framework-specific ones
    const defaultPatterns = ['**/*.test.{ts,tsx,js,jsx}', '**/*.spec.{ts,tsx,js,jsx}'];
    testConfig.testPatterns = defaultPatterns;
    baseConfig['stale-test-checker'] = testConfig;
  }

  // Write the config
  if (ctx.dryRun) {
    return { updated: false, languages, testFrameworks, extensions };
  }

  await writeFileAtomic(configPath, YAML.stringify(baseConfig));

  return { updated: true, languages, testFrameworks, extensions };
}