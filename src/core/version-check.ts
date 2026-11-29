import type { InstallScope } from './context.js';

/** A fetch-shaped function so tests can inject a fake without hitting the network. */
export type FetchLike = (
  url: string,
  init?: { signal?: AbortSignal; headers?: Record<string, string> },
) => Promise<{ ok: boolean; status: number; json: () => Promise<unknown> }>;

export interface UpdateCheck {
  /** Whether a registry lookup actually completed (false on offline/timeout/parse failure). */
  checked: boolean;
  /** The version of the running package. */
  installed: string;
  /** The latest published version, present when `checked` is true. */
  latest?: string;
  /** True when `latest` exists and is newer than `installed`. */
  updateAvailable: boolean;
  /** A human note when the check could not complete (or nothing to report). */
  note?: string;
  /** The command to fetch the newer package, present when an update is available. */
  installHint?: string;
  /** The command to re-sync the installed files after the package is refreshed. */
  refreshCommand?: string;
}

/**
 * Compare two `X.Y.Z` semver strings.
 *
 * Returns `1` when `a` is newer, `-1` when older, `0` when equal or when either
 * is not a plain `X.Y.Z`. A pre-release suffix (`0.1.0-test`) is treated as
 * older than the bare `0.1.0`, so a test build always reads as behind its release.
 */
export function compareVersions(a: string, b: string): number {
  const parse = (version: string): [number, number, number] | null => {
    const match = version.trim().match(/^(\d+)\.(\d+)\.(\d+)/);
    if (!match) return null;
    return [Number(match[1]), Number(match[2]), Number(match[3])];
  };

  const pa = parse(a);
  const pb = parse(b);
  if (!pa || !pb) return 0;
  const pairs: Array<[number, number]> = [
    [pa[0], pb[0]],
    [pa[1], pb[1]],
    [pa[2], pb[2]],
  ];
  for (const [x, y] of pairs) {
    if (x !== y) return x > y ? 1 : -1;
  }
  const aPre = a.includes('-');
  const bPre = b.includes('-');
  if (aPre !== bPre) return aPre ? -1 : 1;
  return 0;
}

export interface CheckForUpdateOptions {
  /** The running package's version, from `ctx.productVersion`. */
  installed: string;
  /** Which scope's install the hint should target. */
  scope?: InstallScope;
  /** The package name on the registry (defaults to this package). */
  packageName?: string;
  /** The registry base URL (overridable for tests / mirror registries). */
  registryBase?: string;
  /** Abort the lookup after this many ms (default 5000). */
  timeoutMs?: number;
  /** Injectable fetch so tests stay offline. */
  fetchImpl?: FetchLike;
}

const DEFAULT_PACKAGE = 'verity-mind';
const DEFAULT_REGISTRY = 'https://registry.npmjs.org';

/**
 * Ask the registry whether a newer version of this package is published.
 *
 * This is the "is there an update?" half of the update flow: the CLI can only
 * re-sync files from the package that is currently running, so a newer version
 * must first be fetched with npm, and then `verity-mind update` re-applies it.
 * The lookup is best-effort and never throws - an offline or flaky registry
 * yields `checked: false` and a note, not a crash.
 */
export async function checkForUpdate(opts: CheckForUpdateOptions): Promise<UpdateCheck> {
  const packageName = opts.packageName ?? DEFAULT_PACKAGE;
  const registryBase = opts.registryBase ?? DEFAULT_REGISTRY;
  const registryUrl = `${registryBase.replace(/\/$/, '')}/${encodeURIComponent(packageName)}/latest`;
  const doFetch: FetchLike = opts.fetchImpl ?? globalThis.fetch;

  const base: UpdateCheck = { checked: false, installed: opts.installed, updateAvailable: false };

  let latest: string | undefined;
  let note: string | undefined;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), opts.timeoutMs ?? 5000);
    const response = await doFetch(registryUrl, {
      signal: controller.signal,
      headers: { accept: 'application/json' },
    });
    clearTimeout(timer);

    if (!response.ok) {
      note = `registry returned ${response.status}`;
    } else {
      const body = (await response.json()) as { version?: unknown };
      if (typeof body.version === 'string' && body.version.length > 0) latest = body.version;
      else note = 'registry response had no version';
    }
  } catch (error) {
    note = error instanceof Error ? error.message : String(error);
  }

  // The lookup did not complete: report it, never crash, never claim an update.
  if (latest === undefined) {
    return { ...base, note: note ?? 'registry unreachable' };
  }

  const updateAvailable = compareVersions(latest, opts.installed) > 0;
  if (!updateAvailable) return { checked: true, installed: opts.installed, latest, updateAvailable: false };

  const isProject = opts.scope === 'project';
  return {
    checked: true,
    installed: opts.installed,
    latest,
    updateAvailable: true,
    installHint: isProject ? `npm i ${packageName}@${latest}` : `npm i -g ${packageName}@${latest}`,
    refreshCommand: isProject ? 'verity-mind update --project' : 'verity-mind update',
  };
}
