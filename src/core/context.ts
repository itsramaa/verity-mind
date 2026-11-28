import os from 'node:os';
import path from 'node:path';

/** Where an install puts things. */
export type InstallScope = 'global' | 'project';

/**
 * Minimal logging surface used by every layer.
 *
 * Keeping this an interface (rather than importing a concrete logger) is what
 * lets the whole CLI run inside a test with a silent, captured logger.
 */
export interface Logger {
  debug(message: string): void;
  info(message: string): void;
  warn(message: string): void;
  error(message: string): void;
}

/**
 * Everything environment-dependent, injected in one place.
 *
 * `home`, `cwd`, `env`, and `platform` are explicit fields rather than direct
 * `os.homedir()` / `process.cwd()` reads so tests can point the installer at a
 * throwaway tree. If the installer ever hardcodes a real home directory, the
 * "never overwrite external files" guarantee becomes untestable - so it does not.
 */
export interface InstallContext {
  readonly home: string;
  readonly projectRoot: string;
  readonly platform: NodeJS.Platform;
  readonly env: NodeJS.ProcessEnv;
  readonly scope: InstallScope;
  readonly dryRun: boolean;
  readonly force: boolean;
  readonly assumeYes: boolean;
  readonly withHooks: boolean;
  readonly takeBackup: boolean;
  readonly agentFilter: readonly string[];
  readonly interactive: boolean;
  readonly json: boolean;
  readonly verbose: boolean;
  readonly productVersion: string;
  readonly logger: Logger;
  /** Root of the installed package, used to locate `assets/` and `templates/`. */
  readonly packageRoot: string;
}

export type ContextOverrides = {
  home?: string;
  projectRoot?: string;
  platform?: NodeJS.Platform;
  env?: NodeJS.ProcessEnv;
  scope?: InstallScope;
  dryRun?: boolean;
  force?: boolean;
  assumeYes?: boolean;
  withHooks?: boolean;
  takeBackup?: boolean;
  agentFilter?: readonly string[];
  interactive?: boolean;
  json?: boolean;
  verbose?: boolean;
  productVersion?: string;
  logger?: Logger;
  packageRoot?: string;
};

const silence: Logger = {
  debug: () => undefined,
  info: () => undefined,
  warn: () => undefined,
  error: () => undefined,
};

/** Logger used when a layer is exercised without a CLI (tests, library use). */
export function silentLogger(): Logger {
  return silence;
}

export function createContext(overrides: ContextOverrides = {}): InstallContext {
  const home = path.resolve(overrides.home ?? os.homedir());
  const projectRoot = path.resolve(overrides.projectRoot ?? process.cwd());
  const env = overrides.env ?? process.env;

  return {
    home,
    projectRoot,
    platform: overrides.platform ?? process.platform,
    env,
    scope: overrides.scope ?? 'global',
    dryRun: overrides.dryRun ?? false,
    force: overrides.force ?? false,
    assumeYes: overrides.assumeYes ?? false,
    withHooks: overrides.withHooks ?? false,
    takeBackup: overrides.takeBackup ?? true,
    agentFilter: overrides.agentFilter ?? [],
    interactive: overrides.interactive ?? Boolean(process.stdout.isTTY && !env.CI),
    json: overrides.json ?? false,
    verbose: overrides.verbose ?? false,
    productVersion: overrides.productVersion ?? '0.0.0-unknown',
    logger: overrides.logger ?? silence,
    packageRoot: overrides.packageRoot ?? process.cwd(),
  };
}
