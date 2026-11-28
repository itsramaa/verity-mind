import { UsageError } from '../../core/errors.js';
import type { InstallContext } from '../../core/context.js';
import { createTaskStore } from '../../runtime/index.js';
import type { CheckpointRow, TaskRecord } from '../../runtime/types.js';

export interface TaskResult {
  command: 'task';
  exitCode: number;
  sub: string;
  /** Present for `list`. */
  tasks?: TaskRecord[];
  /** Present for `show`. */
  task?: TaskRecord | null;
  /** Present for `show`: the most recent checkpoints for that task. */
  checkpoints?: CheckpointRow[];
  db: string;
}

/**
 * `verity-mind task <list|show|start>` - read or create task records in the
 * runtime store.
 *
 * This is the human/agent way to inspect what a checkpoint recorded. The store
 * is the source of truth for task state; the command just exposes it.
 */
export function taskCommand(
  ctx: InstallContext,
  sub: string,
  id: string | undefined,
  args: { owner?: string; objective?: string },
): TaskResult {
  const store = createTaskStore(ctx.home);
  try {
    switch (sub) {
      case 'list': {
        return { command: 'task', exitCode: 0, sub, tasks: store.listTasks(), db: store.dbPath };
      }
      case 'show': {
        if (id === undefined) {
          throw new UsageError('task show requires a task id.', 'Usage: verity-mind task show <id>');
        }
        const task = store.getTask(id);
        if (task === null) {
          return { command: 'task', exitCode: 3, sub, task: null, checkpoints: [], db: store.dbPath };
        }
        return {
          command: 'task',
          exitCode: 0,
          sub,
          task,
          checkpoints: store.recentCheckpoints(id),
          db: store.dbPath,
        };
      }
      case 'start': {
        if (id === undefined) {
          throw new UsageError('task start requires a task id.', 'Usage: verity-mind task start <id> [--owner] [--objective]');
        }
        store.upsertTask({
          id,
          owner: args.owner ?? 'agent',
          objective: args.objective ?? '(untitled task)',
          acceptanceCriteria: [],
          state: 'IN_PROGRESS',
          checkpoint: null,
        });
        return { command: 'task', exitCode: 0, sub, db: store.dbPath };
      }
      default:
        throw new UsageError(`Unknown task subcommand "${sub}".`, 'Valid subcommands: list, show, start.');
    }
  } finally {
    store.close();
  }
}
