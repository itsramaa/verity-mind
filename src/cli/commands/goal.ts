import { UsageError } from '../../core/errors.js';
import type { InstallContext } from '../../core/context.js';
import { createTaskStore } from '../../runtime/index.js';

export interface GoalArgs {
  objective: string;
  riskLevel?: string;
  domains?: string;
  owner?: string;
}

export interface GoalResult {
  command: 'goal';
  exitCode: number;
  goalId: string;
  status: string;
  objective: string;
  riskLevel: string;
  acceptanceCriteria: string[];
  domains: string[];
  owner: string;
  db: string;
}

/**
 * `verity-mind goal` - create a strategic goal record.
 *
 * A goal is a high-level objective with acceptance criteria and a plan.
 * It is stored in the runtime SQLite database and can be tracked via
 * `verity-mind task`.
 */
export function goalCommand(ctx: InstallContext, args: GoalArgs): GoalResult {
  if (!args.objective || args.objective.trim().length === 0) {
    throw new UsageError('Objective is required.', 'Pass the objective as the first argument, e.g. `verity-mind goal "Refactor auth to stateless JWT"`.');
  }

  const riskLevel = (args.riskLevel ?? 'L2').toUpperCase();
  if (!['L1', 'L2', 'L3'].includes(riskLevel)) {
    throw new UsageError(`Invalid risk level "${riskLevel}".`, 'Valid levels: L1, L2, L3.');
  }

  const domains = args.domains ? args.domains.split(',').map((d) => d.trim()).filter(Boolean) : [];
  const owner = args.owner ?? 'agent';

  // Generate a goal ID
  const goalId = `goal-${args.objective.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40)}`;

  // Acceptance criteria are required for goals
  if (!args.domains) {
    throw new UsageError('Domains are required for a goal.', 'Pass --domains "auth,security" to specify affected domains.');
  }

  const store = createTaskStore(ctx.home);
  try {
    // Upsert the goal as a task with status PLANNING
    store.upsertTask({
      id: goalId,
      owner,
      objective: args.objective,
      acceptanceCriteria: [], // Will be filled by the agent during planning
      state: 'IN_PROGRESS' as const,
      checkpoint: null,
    });
    return {
      command: 'goal',
      exitCode: 0,
      goalId,
      status: 'PLANNING',
      objective: args.objective,
      riskLevel,
      acceptanceCriteria: [],
      domains,
      owner,
      db: store.dbPath,
    };
  } finally {
    store.close();
  }
}