import { confirm, isCancel } from '@clack/prompts';
import { AbortedError, VerityError } from '../../core/errors.js';
import { detectAdapters, requireSelection } from '../../core/discovery.js';
import { applyInstallPlan, buildInstallPlan } from '../../core/installer.js';
import { withScopeLock } from '../../core/lock.js';
import { loadManifest, manifestFile } from '../../core/manifest.js';
import { migrateManifest } from '../../core/migration.js';
import { componentsFor } from '../../core/registry.js';
import { checkForUpdate, type UpdateCheck } from '../../core/version-check.js';
import type { InstallContext } from '../../core/context.js';
import type { PlannedOp } from '../../core/installer.js';
import type { Manifest } from '../../core/schema.js';
import { shortenPath } from './install.js';
import { syncScannerConfig } from '../../intelligence/update-scanners.js';
import { createDiscoveryEngine } from '../../intelligence/discovery/index.js';
import { createKnowledgeStore, type MarkStaleResult } from '../../intelligence/knowledge/index.js';
import { sha256File } from '../../core/hash.js';
import { runScript } from '../../core/shared/skill-scripts.js';
import path from 'node:path';

export interface UpdateResult {
  command: 'update';
  exitCode: number;
  scope: string;
  adapters: string[];
  dryRun: boolean;
  counts: Record<string, number>;
  conflicts: PlannedOp[];
  written: number;
  hooksMerged: number;
  hookConflicts: number;
  backupId: string | null;
  /** How many manifest schema migrations were applied. */
  schemaMigrated: number;
  messages: string[];
  /** Scanner config sync result (project scope only). */
  scannerSync?: {
    updated: boolean;
    languages: string[];
    testFrameworks: string[];
  };
  /** Number of fact keys demoted to `stale` by the knowledge merge (project scope only). */
  knowledgeStale?: number;
  /** True when `knowledge-validator` reported malformed knowledge documents (project scope only). */
  knowledgeDocsBroken?: boolean;
  /** Whether a newer package version is published, and how to fetch it. */
  updateCheck?: UpdateCheck;
}

/**
 * Discover the current project state, merge it into the user-owned knowledge
 * base, and persist the result to `state/update.yml` - unless the user has since
 * edited that file, in which case the merge is reported but not persisted.
 *
 * A confirmed fact is never overwritten; a fact discovery no longer re-sees is
 * demoted to `stale` so the next report names it.
 *
 * Also runs the hard gate: `knowledge-validator` reports malformed knowledge
 * documents as a broken state. Stale tests are intentionally NOT part of this
 * gate - they are expected in work-in-progress trees and are surfaced by
 * `doctor` rather than blocking an update.
 */
interface KnowledgeSyncResult {
  /** Number of fact keys demoted to `stale` by the knowledge merge. */
  staleCount: number;
  /** True when `knowledge-validator` reported malformed documents. */
  knowledgeDocsBroken: boolean;
}

async function runKnowledgeSync(
  ctx: InstallContext,
  manifest: Manifest,
  dryRun: boolean,
  messages: string[],
): Promise<KnowledgeSyncResult> {
  const engine = createDiscoveryEngine();
  const store = createKnowledgeStore();
  const discovered = await engine.discover(ctx.projectRoot);
  const base = await store.load(ctx.projectRoot);

  const stateUpdatePath = path.join(ctx.projectRoot, '.verity-mind', 'state', 'update.yml');
  const installedSha = manifest.seeds.find((seed) => seed.path === stateUpdatePath)?.sha256;
  const currentSha = await sha256File(stateUpdatePath);
  const userEdited = currentSha !== null && installedSha !== undefined && currentSha !== installedSha;

  const report: MarkStaleResult = await store.markStale(ctx.projectRoot, base, discovered, dryRun || userEdited);

  if (report.updated && report.staleKeys.length > 0) {
    messages.push(
      `Knowledge base: ${report.staleKeys.length} fact(s) marked stale, ${report.addedKeys.length} new.`,
    );
  } else if (!report.updated && report.staleKeys.length > 0) {
    messages.push(
      `Knowledge base: ${report.staleKeys.length} fact(s) stale; not persisted because state/update.yml was edited since install.`,
    );
  }

  const knowledgeValid = runScript(ctx, 'knowledge-validator', [], ctx.projectRoot);
  const issues = Array.isArray(knowledgeValid.parsed?.issues)
    ? (knowledgeValid.parsed!.issues as string[])
    : [];
  const knowledgeDocsBroken = !knowledgeValid.ok && issues.length > 0;
  if (knowledgeDocsBroken) {
    messages.push(
      `Knowledge base: ${issues.length} malformed document(s) - ${issues.join('; ')}. Run \`verity-mind init\` or fix the docs.`,
    );
  }

  return { staleCount: report.staleKeys.length, knowledgeDocsBroken };
}

/**
 * Reconcile an existing install with a newer package.
 *
 * The important difference from `install` is that the previous manifest is
 * loaded and carried forward: files the user has edited since install stay put,
 * and a schema older than this build is upgraded in memory before anything is
 * planned.
 */
export async function updateCommand(
  ctx: InstallContext,
  opts: { checkForUpdates?: boolean } = {},
): Promise<UpdateResult> {
  const file = manifestFile(ctx, ctx.scope);

  // The re-sync below only refreshes files from the package that is currently
  // running. If a newer version is published, surface that so the user knows to
  // fetch it first, then re-run. Best-effort: an offline registry never blocks
  // the update itself.
  const updateCheck =
    opts.checkForUpdates || ctx.interactive
      ? await checkForUpdate({ installed: ctx.productVersion, scope: ctx.scope })
      : undefined;

  const run = async (): Promise<UpdateResult> => {
    const manifest = await loadManifest(file);
    if (manifest === null) {
      throw new VerityError('NOT_INSTALLED', 'Nothing is installed in this scope, so there is nothing to update.', {
        exitCode: 3,
        hint: `Run \`verity-mind install${ctx.scope === 'project' ? ' --project' : ' --global'}\` first.`,
      });
    }

    const { manifest: migrated, applied } = migrateManifest(manifest);

    const report = await detectAdapters(ctx);
    const adapters = requireSelection(report, 'update');

    const components = componentsFor(ctx.withHooks);
    const plan = await buildInstallPlan(ctx, adapters, migrated, components);
    const messages: string[] = [];

    for (const conflict of plan.conflicts) {
      messages.push(`Skipped ${shortenPath(conflict.target, ctx.home)}: ${conflict.reason}`);
    }
    for (const merge of plan.hookMerges) {
      if (merge.conflict) messages.push(`Hook: ${merge.reason}`);
    }

    if (!ctx.dryRun && !ctx.assumeYes && ctx.interactive && plan.mutates) {
      const proceed = await confirm({
        message: `Apply update to ${plan.counts.create + plan.counts.update} file(s)?`,
        active: 'yes',
        inactive: 'no',
      });
      if (isCancel(proceed)) throw new AbortedError('Prompt cancelled.');
      if (proceed !== true) throw new AbortedError();
    }

    if (ctx.dryRun) {
      // Dry run: detect but don't write scanner config
      let scannerSync: UpdateResult['scannerSync'];
      let knowledgeStale: number | undefined;
      let knowledgeDocsBroken: boolean | undefined;
      if (ctx.scope === 'project') {
        const syncResult = await syncScannerConfig(ctx);
        scannerSync = { updated: false, languages: syncResult.languages, testFrameworks: syncResult.testFrameworks };
        const knowledgeSync = await runKnowledgeSync(ctx, migrated, true, messages);
        knowledgeStale = knowledgeSync.staleCount;
        knowledgeDocsBroken = knowledgeSync.knowledgeDocsBroken;
      }
      return {
        command: 'update',
        exitCode: 0,
        scope: ctx.scope,
        adapters: adapters.map((adapter) => adapter.id),
        dryRun: true,
        counts: plan.counts,
        conflicts: plan.conflicts,
        written: 0,
        hooksMerged: 0,
        hookConflicts: plan.hookMerges.filter((merge) => merge.conflict).length,
        backupId: null,
        schemaMigrated: applied.length,
        messages,
        scannerSync,
        knowledgeStale,
        knowledgeDocsBroken,
        updateCheck,
      };
    }

    const records = report.all.map((entry) => entry.record);
    const result = await applyInstallPlan(ctx, plan, migrated, records, applied.length > 0);

    // Sync scanner config (project scope only)
    let scannerSync: UpdateResult['scannerSync'];
    let knowledgeStale: number | undefined;
    let knowledgeDocsBroken: boolean | undefined;
    if (ctx.scope === 'project') {
      const syncResult = await syncScannerConfig(ctx);
      scannerSync = { updated: syncResult.updated, languages: syncResult.languages, testFrameworks: syncResult.testFrameworks };
      if (syncResult.updated) {
        messages.push(`Scanner config updated: ${syncResult.languages.length} language(s), ${syncResult.testFrameworks.length} test framework(s) detected.`);
      }
      const knowledgeSync = await runKnowledgeSync(ctx, migrated, false, messages);
      knowledgeStale = knowledgeSync.staleCount;
      knowledgeDocsBroken = knowledgeSync.knowledgeDocsBroken;
    }

    return {
      command: 'update',
      exitCode:
        result.conflicts.length > 0 && !ctx.force
          ? 4
          : knowledgeDocsBroken === true
            ? 5
            : 0,
      scope: ctx.scope,
      adapters: adapters.map((adapter) => adapter.id),
      dryRun: false,
      counts: plan.counts,
      conflicts: result.conflicts,
      written: result.written.length,
      hooksMerged: result.hooksMerged.length,
      hookConflicts: result.hookConflicts.length,
      backupId: result.backupId,
      schemaMigrated: applied.length,
      messages,
      scannerSync,
      knowledgeStale,
      knowledgeDocsBroken,
      updateCheck,
    };
  };

  // Serialise the manifest read-modify-write so two concurrent updates cannot
  // clobber each other. Dry runs touch nothing, so they skip the lock.
  if (ctx.dryRun) return run();
  return withScopeLock(ctx, run);
}
