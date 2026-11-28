/**
 * Runtime data model for tasks and checkpoints (PRD §13).
 *
 * Kept in its own module so the store implementation and the public factory
 * can both name these types without a circular import.
 */

export type TaskState =
  | 'CREATED'
  | 'IN_PROGRESS'
  | 'BLOCKED'
  | 'INTERRUPTED'
  | 'VERIFYING'
  | 'FAILED'
  | 'PARTIAL'
  | 'COMPLETE';

export const TASK_STATES: readonly TaskState[] = [
  'CREATED',
  'IN_PROGRESS',
  'BLOCKED',
  'INTERRUPTED',
  'VERIFYING',
  'FAILED',
  'PARTIAL',
  'COMPLETE',
];

export function isTaskState(value: string): value is TaskState {
  return (TASK_STATES as readonly string[]).includes(value);
}

export interface TaskRecord {
  id: string;
  owner: string;
  objective: string;
  acceptanceCriteria: string[];
  state: TaskState;
  /** ISO timestamp of the last checkpoint, if any. */
  checkpoint: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface CheckpointRow {
  taskId: string;
  state: TaskState;
  note: string | null;
  createdAt: string;
}
