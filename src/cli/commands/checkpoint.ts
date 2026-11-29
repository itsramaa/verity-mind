import { UsageError } from '../../core/errors.js';
import type { InstallContext } from '../../core/context.js';
import { createTaskStore } from '../../runtime/index.js';
import { TASK_STATES, isTaskState, type TaskState } from '../../runtime/types.js';

/**
 * `verity-mind checkpoint` - record a checkpoint for a task in the runtime
 * store.
 *
 * This is the command an agent "before context compaction" hook invokes: it is
 * read-light, always succeeds on a writable home directory, and persists state
 * to disk so a task that is interrupted mid-conversation can be resumed.
 */

export interface CheckpointArgs {
  taskId: string;
  state?: string;
  owner?: string;
  objective?: string;
  note?: string;
}

export interface CheckpointResult {
  command: 'checkpoint';
  exitCode: number;
  taskId: string;
  state: TaskState;
  checkpointId: number;
  db: string;
}

export function checkpointCommand(ctx: InstallContext, args: CheckpointArgs): CheckpointResult {
  const stateValue = args.state ?? 'IN_PROGRESS';
  if (!isTaskState(stateValue)) {
    throw new UsageError(`Unknown task state "${stateValue}".`, `Valid states: ${TASK_STATES.join(', ')}.`);
  }

  const store = createTaskStore(ctx.home);
  try {
    const existing = store.getTask(args.taskId);
    store.upsertTask({
      id: args.taskId,
      owner: args.owner ?? existing?.owner ?? 'agent',
      ownerId: args.owner ?? existing?.ownerId,
      originCwd: process.cwd(),
      objective: args.objective ?? existing?.objective ?? '(untitled task)',
      acceptanceCriteria: existing?.acceptanceCriteria ?? [],
      state: stateValue as TaskState,
      checkpoint: null,
    });
    const checkpointId = store.addCheckpoint(args.taskId, stateValue as TaskState, args.note, process.cwd());
    return {
      command: 'checkpoint',
      exitCode: 0,
      taskId: args.taskId,
      state: stateValue as TaskState,
      checkpointId,
      db: store.dbPath,
    };
  } finally {
    store.close();
  }
}
