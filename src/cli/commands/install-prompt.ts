import { isCancel, multiselect, select } from '@clack/prompts';
import { ADAPTERS, type AgentAdapter } from '../../adapters/index.js';
import type { InstallScope } from '../../core/context.js';
import type { DiscoveryReport } from '../../core/discovery.js';
import { AbortedError } from '../../core/errors.js';
import { COMPONENTS, type Component } from '../../core/registry.js';

/**
 * The interactive install flow.
 *
 * `npm install verity-mind` only puts the CLI on PATH; the actual setup is an
 * explicit, interactive step (`verity-mind install`). These prompts make that
 * step fully opt-in: the user picks the scope, the agents, and exactly which
 * components to write, then confirms the concrete plan. Nothing is assumed.
 *
 * Every prompt is only shown on an interactive TTY. With `--yes`, `--dry-run`,
 * or a non-interactive shell the caller falls back to defaults and never
 * blocks on input.
 */

/** 1) Where to install. */
export async function promptScope(defaultScope: InstallScope): Promise<InstallScope> {
  const value = await select({
    message: 'Where should VERITY MIND install?',
    options: [
      { value: 'global', label: 'Global', hint: 'your home directory, available to every project' },
      { value: 'project', label: 'Project', hint: 'this project only' },
    ],
    initialValue: defaultScope,
  });
  if (isCancel(value)) throw new AbortedError('Prompt cancelled, nothing was installed.');
  return value as InstallScope;
}

/** 2) Which agent(s) to install for. At least one is required. */
export async function promptAgents(report: DiscoveryReport): Promise<AgentAdapter[]> {
  const preselected = report.selected.map((adapter) => adapter.id);
  const options = ADAPTERS.map((adapter) => ({
    value: adapter.id,
    label: adapter.displayName,
    hint: adapter.supported ? undefined : adapter.unsupportedReason ?? 'not installable in this version',
    disabled: adapter.supported ? undefined : true,
  }));

  const value = await multiselect({
    message: 'Install VERITY MIND for which agent(s)?',
    options,
    initialValues: preselected,
    required: true,
  });
  if (isCancel(value)) throw new AbortedError('Prompt cancelled, nothing was installed.');

  return (value as string[])
    .map((id) => ADAPTERS.find((adapter) => adapter.id === id))
    .filter((adapter): adapter is AgentAdapter => adapter !== undefined && adapter.supported);
}

/** 3) Exactly which components to write. */
export async function promptComponents(withHooks: boolean): Promise<Component[]> {
  const defaults = COMPONENTS.filter(
    (component) => component.enabledByDefault || (withHooks && component.kind === 'hook'),
  ).map((component) => component.id);

  const options = COMPONENTS.map((component) => ({
    value: component.id,
    label: componentLabel(component),
    hint: component.description,
  }));

  const value = await multiselect({
    message: 'What should be installed?',
    options,
    initialValues: defaults,
  });
  if (isCancel(value)) throw new AbortedError('Prompt cancelled, nothing was installed.');

  return (value as string[])
    .map((id) => COMPONENTS.find((component) => component.id === id))
    .filter((component): component is Component => component !== undefined);
}

/** A friendly, compact label for a component in the picker. */
function componentLabel(component: Component): string {
  switch (component.id) {
    case 'skill:verity-mind':
      return 'Skill: /verity (SKILL.md, references, scripts)';
    case 'rule:verity-core':
      return 'Rule: verity-core (always-apply discipline)';
    case 'rule:verity-verification':
      return 'Rule: verity-verification (evidence before completion)';
    case 'rule:verity-ownership':
      return 'Rule: verity-ownership (never destroy without asking)';
    case 'command:verity':
      return 'Command: /verity (slash command, for agents with a commands directory)';
    case 'template:engineering':
      return 'Scaffold: .verity-mind/ (project intelligence, seeded once)';
    case 'hook:lifecycle':
      return 'Hooks: checkpoint lifecycle (opt-in, edits the agent hooks file)';
    default:
      return component.id;
  }
}
