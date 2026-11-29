import { confirm, isCancel, text } from '@clack/prompts';
import process from 'node:process';
import { ensureEnvTestFile, ensureEnvVar, loadEnvTest } from '../src/core/env-test.js';

/**
 * Vitest setup: load the gitignored `.env.test` into `process.env` before any
 * test file runs, so tests always see those values.
 *
 * `.env.test` is created (empty) on first run if it does not exist. Values are
 * read-only merged into the environment - an already-set `process.env` value
 * wins.
 *
 * If you have a live/integration test that needs a secret, add its variable
 * name to REQUIRED_TEST_VARS. On an interactive terminal a missing value is
 * prompted for (and optionally saved to `.env.test`); in CI it is left unset
 * and the dependent test should `describe.skipIf(!process.env.NAME)`, never
 * crash the whole suite.
 */
const REQUIRED_TEST_VARS: string[] = [];

async function main(): Promise<void> {
  const root = process.cwd();
  await ensureEnvTestFile(root);
  await loadEnvTest(root);

  const interactive = Boolean(process.stdout.isTTY) && process.env.CI === undefined;
  if (!interactive) return;

  for (const name of REQUIRED_TEST_VARS) {
    if (process.env[name] !== undefined) continue;
    const value = await ensureEnvVar(name, {
      root,
      required: true,
      prompt: async (_n, message) => {
        const result = await text({ message });
        if (isCancel(result)) return undefined;
        const asString = result as string;
        return asString === '' ? undefined : asString;
      },
      confirmSave: async (key, _val) => {
        const yes = await confirm({ message: `Save ${key} to .env.test?`, initialValue: true });
        return !isCancel(yes) && yes === true;
      },
    });
    if (value === undefined) {
      console.warn(`[env] ${name} was not provided; tests that need it should skip.`);
    }
  }
}

main().catch((error) => {
  // A broken env setup must not take the suite down.
  console.warn('[env] .env.test setup failed:', error);
});
