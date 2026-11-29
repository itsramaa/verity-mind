import { SQLiteTaskStore } from './sqlite-store.js';
import type { CheckpointRow, TaskRecord, TaskState } from './types.js';

export { TASK_STATES, isTaskState, type CheckpointRow, type TaskRecord, type TaskState } from './types.js';
export { SQLiteTaskStore } from './sqlite-store.js';

/**
 * Task lifecycle and runtime state (PRD §13).
 *
 * The store is SQLite-backed and lives in VERITY MIND's own runtime directory.
 * It is the persistence behind `verity-mind checkpoint` and the `/verity task`
 * commands - and the thing the agent's "before context compaction" hook calls
 * so an interrupted task can be resumed from disk rather than from a lost
 * conversation.
 */

export interface TaskStore {
  /** Absolute path of the SQLite database. */
  dbPath: string;
  upsertTask(record: TaskRecord): void;
  getTask(id: string): TaskRecord | null;
  listTasks(): TaskRecord[];
  addCheckpoint(taskId: string, state: TaskState, note?: string, originCwd?: string): number;
  recentCheckpoints(taskId: string, limit?: number): CheckpointRow[];
  close(): void;
}

/**
 * Open the task store for a home directory.
 *
 * Fails loudly if `node:sqlite` is missing - VERITY MIND does not silently fall
 * back to a no-op store, because a checkpoint that does not actually record
 * anything would be exactly the kind of fake completion this product exists to
 * prevent.
 */
export function createTaskStore(home: string): TaskStore {
  return new SQLiteTaskStore(home);
}
