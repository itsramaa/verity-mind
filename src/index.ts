/**
 * Public programmatic API for verity-mind.
 *
 * The package is a CLI, but these exports let an environment drive the same
 * logic without spawning a process - useful for tests and for embedding the
 * installer inside a larger tool.
 */

export { runCli, main, type RunCliOptions } from './cli/index.js';
export { parseCliArgs, type ParsedCli, type CliOptions } from './cli/args.js';

export { createContext, type InstallContext, type ContextOverrides, type InstallScope, type Logger } from './core/context.js';
export { COMPONENTS, DEFAULT_COMPONENTS, type Component } from './core/registry.js';

export {
  buildInstallPlan,
  applyInstallPlan,
  recordOwnership,
  type PlannedOp,
  type InstallPlan,
  type ApplyResult,
  type OpAction,
  OP_ACTIONS,
} from './core/installer.js';

export { buildUninstallPlan, applyUninstallPlan, type UninstallPlan, type UninstallResult } from './core/uninstaller.js';
export { loadManifest, saveManifest, parseManifest, manifestFile, emptyManifest, ownershipOf, type Manifest } from './core/manifest.js';

export { detectAdapters, requireSelection, type DiscoveryReport } from './core/discovery.js';
export { buildStatus, type StatusReport } from './core/status.js';
export { runDoctor, type DoctorCheck, type DoctorReport, type DoctorInfo } from './core/doctor.js';

export { ADAPTERS, findAdapter, adapterIds, type AgentAdapter } from './adapters/index.js';

export {
  MANIFEST_SCHEMA_VERSION,
  PRODUCT_NAME,
  ManifestSchema,
  EngineeringConfigSchema,
  type Manifest as ManifestType,
} from './core/schema.js';
