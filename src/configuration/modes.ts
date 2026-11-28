/**
 * Configuration management modes (PRD extension §2).
 *
 * The mode controls how aggressively VERITY MIND touches agent config files.
 * `manual` is the default: it always shows a diff and asks before writing.
 * `off` means "read but never touch". `auto` applies safe changes but still
 * backs up, validates, and asks before anything destructive.
 */

export type ManagementMode = 'auto' | 'manual' | 'off';

export interface TargetToggle {
  enabled: boolean;
}

export interface ConfigurationManagementSettings {
  mode: ManagementMode;
  targets: {
    instructions: TargetToggle;
    rules: TargetToggle;
    ignore: TargetToggle;
  };
  safety: {
    showDiff: boolean;
    preserveUserContent: boolean;
    backupBeforeUpdate: boolean;
    requireApprovalForDeletion: boolean;
  };
}

export const DEFAULT_CONFIGURATION_MANAGEMENT: ConfigurationManagementSettings = {
  mode: 'manual',
  targets: {
    instructions: { enabled: true },
    rules: { enabled: true },
    ignore: { enabled: true },
  },
  safety: {
    showDiff: true,
    preserveUserContent: true,
    backupBeforeUpdate: true,
    requireApprovalForDeletion: true,
  },
};

export function isManagementMode(value: string): value is ManagementMode {
  return value === 'auto' || value === 'manual' || value === 'off';
}

/** Merge user-supplied settings over the defaults without dropping unknown keys. */
export function resolveConfigurationManagement(
  partial: Partial<ConfigurationManagementSettings> | null | undefined,
): ConfigurationManagementSettings {
  const base = structuredClone(DEFAULT_CONFIGURATION_MANAGEMENT);
  if (!partial) return base;
  if (partial.mode !== undefined) base.mode = partial.mode;
  for (const key of ['instructions', 'rules', 'ignore'] as const) {
    const target = partial.targets?.[key];
    if (target !== undefined) base.targets[key] = { ...base.targets[key], ...target };
  }
  if (partial.safety !== undefined) base.safety = { ...base.safety, ...partial.safety };
  return base;
}
