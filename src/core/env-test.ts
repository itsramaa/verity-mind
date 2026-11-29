import path from 'node:path';
import { readTextIfExists, writeFileAtomic, pathExists } from './fs-atomic.js';

/**
 * The `.env.test` mechanism.
 *
 * Tests that need live values (a database URL, an API token, a password) read
 * them from a gitignored `.env.test` in the project root instead of hardcoding
 * secrets. If a required value is missing and the process is interactive, the
 * caller can prompt the user for it and offer to persist it; in a non-interactive
 * run it is left missing so the dependent test is skipped, not the whole suite
 * crashed.
 */

export const ENV_TEST_FILE = '.env.test';

/** Parse a `KEY=VALUE`-per-line document into an object. */
export function parseEnvTest(text: string): Record<string, string> {
  const result: Record<string, string> = {};
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (line === '' || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq <= 0) continue;
    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    if (key.length > 0) result[key] = value;
  }
  return result;
}

/**
 * Load `.env.test` from `root`, setting only keys not already present in
 * `vars`. Returns the names of the keys that were loaded.
 */
export async function loadEnvTest(root: string, vars: Record<string, string | undefined> = process.env): Promise<string[]> {
  const text = await readTextIfExists(path.join(root, ENV_TEST_FILE));
  if (text === null) return [];
  const loaded: string[] = [];
  for (const [key, value] of Object.entries(parseEnvTest(text))) {
    if (vars[key] === undefined) {
      vars[key] = value;
      loaded.push(key);
    }
  }
  return loaded;
}

/** Create `.env.test` with placeholder lines if it does not exist yet. */
export async function ensureEnvTestFile(root: string, entries: Record<string, string> = {}): Promise<boolean> {
  const file = path.join(root, ENV_TEST_FILE);
  if (await pathExists(file)) return false;
  const lines = ['# VERITY MIND test environment. Gitignored - never commit real secrets.'];
  for (const [key, value] of Object.entries(entries)) lines.push(`${key}=${value}`);
  await writeFileAtomic(file, `${lines.join('\n')}\n`);
  return true;
}

/** Set (or append) a single `KEY=VALUE` in `.env.test`, creating it if needed. */
export async function setEnvTest(root: string, key: string, value: string): Promise<void> {
  const file = path.join(root, ENV_TEST_FILE);
  const existing = (await readTextIfExists(file)) ?? '# VERITY MIND test environment.\n';
  const lines = existing.split(/\r?\n/).filter((line, index) => index === 0 || line.trim() !== '');
  const index = lines.findIndex((line) => line.split('=')[0]?.trim() === key);
  const entry = `${key}=${value}`;
  if (index >= 0) lines[index] = entry;
  else lines.push(entry);
  await writeFileAtomic(file, `${lines.join('\n')}\n`);
}

export interface EnsureEnvOptions {
  root: string;
  required?: boolean;
  /** Interactive value prompt; return undefined to skip. */
  prompt?: (name: string, message: string) => Promise<string | undefined>;
  /** Ask whether to persist the value into `.env.test`. */
  confirmSave?: (name: string, value: string) => Promise<boolean>;
  vars?: Record<string, string | undefined>;
}

/**
 * Resolve a test env var: `process.env`, then `.env.test`, then (if interactive
 * and provided) the user. Returns the value or `undefined`. A missing required
 * var never throws here; the caller decides whether to skip or fail.
 */
export async function ensureEnvVar(name: string, options: EnsureEnvOptions): Promise<string | undefined> {
  const vars = options.vars ?? process.env;

  if (vars[name] !== undefined) return vars[name];

  const text = await readTextIfExists(path.join(options.root, ENV_TEST_FILE));
  if (text !== null) {
    const value = parseEnvTest(text)[name];
    if (value !== undefined) {
      vars[name] = value;
      return value;
    }
  }

  if (options.prompt !== undefined && options.required !== false) {
    const value = await options.prompt(
      name,
      `No value for ${name}. Enter it now, or press enter to skip (leaves it unset).`,
    );
    if (value !== undefined && value !== '') {
      vars[name] = value;
      if ((await options.confirmSave?.(name, value)) === true) {
        await setEnvTest(options.root, name, value);
      }
      return value;
    }
  }

  return vars[name] ?? undefined;
}
