/**
 * Mirror of `src/core/scanner-defaults.ts`, kept dependency-free so the
 * standalone skill scripts can import it with a bare `node` and no installed
 * packages. The two copies are kept in sync by
 * `tests/core/scanner-defaults.test.ts`.
 *
 * Each `.mjs` scanner imports `SCANNER_DEFAULTS` from this module and passes
 * `SCANNER_DEFAULTS['<scanner-name>']` to `loadScannerConfig`, instead of
 * inlining its own defaults.
 */

export const SCANNER_DEFAULTS = {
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
