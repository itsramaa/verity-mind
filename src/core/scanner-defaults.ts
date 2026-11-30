/**
 * The single source of truth for scanner configuration defaults.
 *
 * Every scanner reads its configuration from `.verity-mind/config/scanners.yml`
 * (which is auto-managed by `verity update`). When a key is missing from the
 * user's config file, it falls back to the defaults defined here.
 *
 * There is a mirror of this file at
 * `assets/skills/verity-mind/scripts/lib/scanner-defaults.mjs` so the
 * standalone skill scripts (which run with bare `node` and no installed
 * dependencies) can use the same defaults without importing the `yaml`
 * package. A test (`tests/core/scanner-defaults.test.ts`) proves that the two
 * copies stay in sync.
 */

/**
 * Per-scanner defaults: the shape each scanner's config entry has, with its
 * hardcoded fallback. The keys of `SCANNER_DEFAULTS` are the scanner names;
 * the values are the defaults `loadScannerConfig` merges over the user config.
 */
export const SCANNER_DEFAULTS: Record<string, Record<string, unknown>> = {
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
