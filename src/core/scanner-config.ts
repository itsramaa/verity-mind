import { readTextIfExists } from './fs-atomic.js';
import type { InstallContext } from './context.js';

/**
 * Scanner configuration loader.
 *
 * Reads `.verity-mind/config/scanners.yml` from the project, merges with
 * hardcoded defaults, and returns a typed config object for the given scanner.
 * Used by the CLI (`verity update`) and by the standalone skill scripts (via
 * a duplicated minimal loader in each `.mjs` file).
 */

export interface ScannerConfig {
  /** Scanner-specific fields; unknown keys are passed through. */
  [key: string]: unknown;
  /** Extension list for code scanners (dead-code, duplication). */
  extensions?: string[];
  /** Glob patterns to exclude from scanning. */
  excludePatterns?: string[];
  /** Test file patterns (stale-test-checker). */
  testPatterns?: string[];
  /** Extensions to resolve when checking imports (stale-test-checker). */
  resolveExtensions?: string[];
}

interface ScannersFile {
  version: number;
  updatedAt: string;
  [scannerName: string]: ScannerConfig | number | string;
}

/** Hardcoded defaults — used when config file is absent or a key is missing. */
const DEFAULT_CONFIGS: Record<string, ScannerConfig> = {
  'dead-code-scanner': {
    extensions: [
      '.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs',
      '.py', '.go', '.rs', '.java', '.cs',
      '.cpp', '.cc', '.c', '.h', '.php', '.rb', '.swift', '.kt', '.scala',
    ],
    excludePatterns: [
      '**/*.test.ts', '**/*.test.tsx', '**/*.test.js', '**/*.test.jsx',
      '**/*.spec.ts', '**/*.spec.tsx', '**/*.spec.js', '**/*.spec.jsx',
      '**/fixtures/**', '**/mocks/**', '**/__mocks__/**', '**/*.d.ts',
    ],
  },
  'duplication-scanner': {
    windowLines: 6,
    minClusterSize: 2,
    extensions: [
      '.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs',
      '.py', '.go', '.rs', '.java', '.cs',
      '.cpp', '.cc', '.c', '.h', '.php', '.rb', '.swift', '.kt', '.scala',
    ],
    excludePatterns: [
      '**/*.test.ts', '**/*.test.tsx', '**/*.test.js', '**/*.test.jsx',
      '**/*.spec.ts', '**/*.spec.tsx', '**/*.spec.js', '**/*.spec.jsx',
      '**/node_modules/**', '**/.verity-mind/**', '**/dist/**', '**/build/**',
      '**/out/**', '**/coverage/**', '**/*.d.ts',
    ],
  },
  'stale-test-checker': {
    testPatterns: ['**/*.test.{ts,tsx,js,jsx}', '**/*.spec.{ts,tsx,js,jsx}'],
    resolveExtensions: ['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs', '.py', '.go', '.rs', '.java', '.cs'],
    excludePatterns: ['**/fixtures/**', '**/mocks/**', '**/__mocks__/**'],
  },
  'project-scanner': {},
  'change-detector': {},
};

/** Cache for the parsed scanners file (per process). */
let cached: ScannersFile | null = null;
let cachePath: string | null = null;

/**
 * Load and parse the scanners config file for a project.
 * Returns the whole file (including version/updatedAt) for writing back.
 */
export async function loadScannersFile(ctx: InstallContext): Promise<ScannersFile> {
  const configPath = getConfigPath(ctx);
  if (cached !== null && cachePath === configPath) return cached;

  const text = await readTextIfExists(configPath);
  if (text === null) {
    cached = { version: 1, updatedAt: new Date().toISOString() };
    cachePath = configPath;
    return cached;
  }

  const yaml = await import('yaml');
  const parsed = yaml.parse(text) as ScannersFile;
  if (parsed && typeof parsed === 'object' && typeof parsed.version === 'number') {
    cached = parsed;
    cachePath = configPath;
    return cached;
  }

  // Malformed or missing version — treat as empty, will be rewritten on update
  cached = { version: 1, updatedAt: new Date().toISOString() };
  cachePath = configPath;
  return cached;
}

/**
 * Get merged config for a specific scanner (defaults + project overrides).
 */
export async function loadScannerConfig(ctx: InstallContext, scannerName: string): Promise<ScannerConfig> {
  const file = await loadScannersFile(ctx);
  const defaults = DEFAULT_CONFIGS[scannerName] ?? {};
  const overrides = (file[scannerName] as ScannerConfig) ?? {};
  return { ...defaults, ...overrides };
}

/**
 * Write the scanners file (called by `verity update` after merging).
 */
export async function saveScannersFile(ctx: InstallContext, file: ScannersFile): Promise<void> {
  const yaml = await import('yaml');
  const configPath = getConfigPath(ctx);
  const content = yaml.stringify(file, { nullStr: '', intAsBigInt: false });
  const { writeFileAtomic } = await import('./fs-atomic.js');
  await writeFileAtomic(configPath, content);
  cached = file;
  cachePath = configPath;
}

/** Path to the project's scanners.yml. */
function getConfigPath(ctx: InstallContext): string {
  const root = ctx.scope === 'project' ? ctx.projectRoot : ctx.home;
  return `${root}/.verity-mind/config/scanners.yml`;
}

/** Invalidate cache (e.g., after external edit). */
export function invalidateScannerConfigCache(): void {
  cached = null;
  cachePath = null;
}