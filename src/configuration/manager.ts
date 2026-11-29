import path from 'node:path';
import type { InstallContext } from '../core/context.js';
import { createBackup } from '../core/backup.js';
import { readTextIfExists, writeFileAtomic } from '../core/fs-atomic.js';
import { lineDiff, isNoChange, type LineDiff } from './diff.js';
import { mergeIgnore, upsertSection, upsertSections } from './merge.js';
import type { InternalConfigModel } from './model.js';
import type { ConfigurationManagementSettings } from './modes.js';
import { classifyOwnership, type Ownership } from './ownership.js';
import type { ConfigRenderer, RenderedFile } from './renderer.js';

/**
 * The configuration manager (PRD extension §2, §5).
 *
 * It plans every change first, decides for each one whether the chosen
 * management mode allows it, and only then writes - always preserving content
 * the user wrote and taking a backup before touching a shared file.
 */

export type FileAction = 'create' | 'update' | 'keep' | 'unchanged';

export interface ProposedFile {
  path: string;
  relPath: string;
  kind: RenderedFile['kind'];
  strategy: RenderedFile['strategy'];
  ownership: Ownership;
  existing: string | null;
  proposed: string;
  diff: LineDiff;
  action: FileAction;
  /** Whether writing this would discard content the user owns. */
  destructive: boolean;
  /**
   * A file that already exists and is not ours to overwrite silently: it is
   * never touched without an explicit yes. AGENTS.md is the case today.
   */
  requiresConsent: boolean;
  /** True when the chosen mode and flags allow this write. */
  willApply: boolean;
}

export interface ApplyOptions {
  dryRun: boolean;
  assumeYes: boolean;
  interactive: boolean;
}

export interface ConfigurationOutcome {
  proposals: ProposedFile[];
  applied: string[];
  kept: string[];
  skipped: string[];
  backupId: string | null;
}

function renderContent(file: RenderedFile, existing: string | null): string {
  switch (file.strategy) {
    case 'merge-union':
      return mergeIgnore(existing, file.content.split('\n').filter((line) => line.trim() !== ''));
    case 'upsert-section':
      // Use per-rule sections when available; fall back to legacy single section
      if (file.sections && file.sections.size > 0) {
        return upsertSections(existing, file.sections);
      }
      // Legacy: treat the whole content as one unnamed section
      return upsertSection(existing, '_legacy', file.content);
    case 'replace-if-ours':
      return file.content;
  }
}

function isDestructive(file: RenderedFile, existing: string | null, proposed: string): boolean {
  // Only a whole-file replacement can drop user content, and only when the
  // file already had something we did not write.
  return file.strategy === 'replace-if-ours' && existing !== null && existing !== proposed;
}

export async function planConfiguration(
  _ctx: InstallContext,
  root: string,
  renderer: ConfigRenderer,
  model: InternalConfigModel,
  settings: ConfigurationManagementSettings,
  options: ApplyOptions,
): Promise<ConfigurationOutcome> {
  const rendered = renderer.render(model);
  const proposals: ProposedFile[] = [];

  for (const file of rendered) {
    const absPath = path.join(root, file.path);
    const existing = await readTextIfExists(absPath);
    const proposed = renderContent(file, existing);
    const diff = lineDiff(existing ?? '', proposed);
    const action: FileAction =
      existing === null ? 'create' : isNoChange(diff) ? 'unchanged' : file.strategy === 'replace-if-ours' ? 'update' : 'update';

    const ownership = classifyOwnership(existing, existing !== null);
    const destructive = isDestructive(file, existing, proposed);
    const requiresConsent = file.kind === 'instructions' && existing !== null;

    const hasChange = !isNoChange(diff);
    const willApply = decideApply(settings, action, destructive, hasChange, requiresConsent, options);

    proposals.push({
      path: absPath,
      relPath: file.path,
      kind: file.kind,
      strategy: file.strategy,
      ownership,
      existing,
      proposed,
      diff,
      action,
      destructive,
      requiresConsent,
      willApply,
    });
  }

  return { proposals, applied: [], kept: [], skipped: [], backupId: null };
}

function decideApply(
  settings: ConfigurationManagementSettings,
  action: FileAction,
  destructive: boolean,
  hasChange: boolean,
  requiresConsent: boolean,
  options: ApplyOptions,
): boolean {
  if (settings.mode === 'off') return false;
  if (options.dryRun) return false;
  if (!hasChange) return false; // nothing to do
  if (action === 'keep') return false;

  // A file the user already has (AGENTS.md today) is never merged into without
  // an explicit yes. The CLI prompts when it is interactive; otherwise the file
  // is left untouched.
  if (requiresConsent) return options.assumeYes;

  // A destructive overwrite of a file we do not own always needs approval.
  if (destructive) {
    if (settings.mode === 'auto') return options.assumeYes;
    return options.assumeYes || options.interactive; // manual: needs a yes
  }

  // Non-destructive changes.
  if (settings.mode === 'auto') return true;
  // manual
  return options.assumeYes || options.interactive;
}

export async function applyConfiguration(
  ctx: InstallContext,
  outcome: ConfigurationOutcome,
  settings: ConfigurationManagementSettings,
): Promise<ConfigurationOutcome> {
  const toWrite = outcome.proposals.filter((proposal) => proposal.willApply && proposal.action !== 'unchanged');
  if (toWrite.length === 0) return outcome;

  const backupFiles = toWrite.filter((proposal) => proposal.existing !== null).map((proposal) => proposal.path);
  const backup = settings.safety.backupBeforeUpdate ? await createBackup(ctx, backupFiles, ctx.scope) : null;

  for (const proposal of toWrite) {
    await writeFileAtomic(proposal.path, proposal.proposed);
    outcome.applied.push(proposal.path);
  }
  for (const proposal of outcome.proposals) {
    if (proposal.willApply) continue;
    if (proposal.action === 'unchanged') outcome.skipped.push(proposal.path);
    else outcome.kept.push(proposal.path);
  }
  outcome.backupId = backup?.id ?? outcome.backupId;
  return outcome;
}
