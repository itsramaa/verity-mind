import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    // Load the gitignored `.env.test` into process.env before any test runs.
    setupFiles: ['tests/setup-env.ts'],
    environment: 'node',
    testTimeout: 30_000,
    hookTimeout: 30_000,
    // Installer tests create and delete real directories; forked workers keep
    // them isolated from each other and from the vitest parent process.
    pool: 'forks',
    // The suite writes temp trees under the OS temp dir; running files serially
    // on Windows avoids antivirus-related EPERM flakes on directory removal.
    fileParallelism: false,
  },
});
