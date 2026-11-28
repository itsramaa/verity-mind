import { NotImplementedError } from '../core/errors.js';

/**
 * Task lifecycle and runtime state (PRD §13, §16.1).
 *
 * Checkpoints, evidence capture, and recovery live here once task tracking
 * ships in v0.5, backed by a pluggable store (SQLite or project-local files, an
 * open decision in PRD §22). The skeleton is present now for import stability;
 * the surface below documents the intended contract.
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

export interface TaskRecord {
  id: string;
  owner: string;
  objective: string;
  acceptanceCriteria: string[];
  state: TaskState;
  checkpoint: string | null;
}

export interface TaskStore {
  load(id: string): Promise<TaskRecord | null>;
  save(record: TaskRecord): Promise<void>;
}

export function createTaskStore(): TaskStore {
  throw new NotImplementedError('The task registry and runtime state', 'v0.5');
}
