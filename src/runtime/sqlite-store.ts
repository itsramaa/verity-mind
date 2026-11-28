import path from 'node:path';
import { mkdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { FilesystemError } from '../core/errors.js';
import { runtimeDir } from '../core/paths.js';
import type { CheckpointRow, TaskRecord, TaskState } from './types.js';

/**
 * SQLite-backed task and checkpoint store.
 *
 * Uses the built-in `node:sqlite` module so the package carries no native
 * dependency - the same install works on Windows, macOS, and Linux without a
 * platform-specific build. The database lives in VERITY MIND's own runtime
 * directory, so a crash never leaves the user's project tree holding runtime
 * state.
 */

export class SQLiteTaskStore {
  readonly dbPath: string;
  private db: DatabaseSync;

  constructor(home: string) {
    this.dbPath = path.join(runtimeDir(home), 'runtime.db');
    this.db = this.open();
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS tasks (
        id                TEXT PRIMARY KEY,
        owner             TEXT NOT NULL,
        objective         TEXT NOT NULL,
        acceptance_criteria TEXT NOT NULL DEFAULT '[]',
        state             TEXT NOT NULL,
        created_at        TEXT NOT NULL,
        updated_at        TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS checkpoints (
        id         INTEGER PRIMARY KEY AUTOINCREMENT,
        task_id    TEXT NOT NULL,
        state      TEXT NOT NULL,
        note       TEXT,
        created_at TEXT NOT NULL,
        FOREIGN KEY (task_id) REFERENCES tasks(id)
      );
    `);
  }

  private open(): DatabaseSync {
    try {
      mkdirSync(path.dirname(this.dbPath), { recursive: true });
      return new DatabaseSync(this.dbPath);
    } catch (error) {
      throw new FilesystemError(`Could not open the task database at ${this.dbPath}.`, {
        cause: error,
        hint: 'Check that your home directory is writable.',
      });
    }
  }

  upsertTask(record: TaskRecord): void {
    const now = new Date().toISOString();
    const statement = this.db.prepare(
      `
        INSERT INTO tasks (id, owner, objective, acceptance_criteria, state, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          owner = excluded.owner,
          objective = excluded.objective,
          acceptance_criteria = excluded.acceptance_criteria,
          state = excluded.state,
          updated_at = excluded.updated_at
      `,
    );
    statement.run(
      record.id,
      record.owner,
      record.objective,
      JSON.stringify(record.acceptanceCriteria),
      record.state,
      record.checkpoint ? now : now,
      now,
    );
  }

  getTask(id: string): TaskRecord | null {
    const row = this.db
      .prepare('SELECT * FROM tasks WHERE id = ?')
      .get(id) as TaskRow | undefined;
    if (row === undefined) return null;
    return toRecord(row);
  }

  listTasks(): TaskRecord[] {
    const rows = this.db
      .prepare('SELECT * FROM tasks ORDER BY updated_at DESC, id ASC')
      .all() as TaskRow[];
    return rows.map(toRecord);
  }

  addCheckpoint(taskId: string, state: TaskState, note?: string): number {
    const now = new Date().toISOString();
    if (this.db.prepare('SELECT 1 FROM tasks WHERE id = ?').get(taskId) === undefined) {
      this.upsertTask({
        id: taskId,
        owner: 'agent',
        objective: '(untitled task)',
        acceptanceCriteria: [],
        state,
        checkpoint: null,
      });
    }
    this.db
      .prepare('UPDATE tasks SET state = ?, updated_at = ? WHERE id = ?')
      .run(state, now, taskId);
    const result = this.db
      .prepare('INSERT INTO checkpoints (task_id, state, note, created_at) VALUES (?, ?, ?, ?)')
      .run(taskId, state, note ?? null, now);
    return Number(result.lastInsertRowid);
  }

  recentCheckpoints(taskId: string, limit = 10): CheckpointRow[] {
    const rows = this.db
      .prepare(
        `SELECT task_id AS "taskId", state AS "state", note AS "note", created_at AS "createdAt"
         FROM checkpoints WHERE task_id = ? ORDER BY id DESC LIMIT ?`,
      )
      .all(taskId, limit) as unknown as CheckpointRow[];
    return rows;
  }

  close(): void {
    this.db.close();
  }
}

type TaskRow = {
  id: string;
  owner: string;
  objective: string;
  acceptance_criteria: string;
  state: string;
  created_at: string;
  updated_at: string;
};

function toRecord(row: TaskRow): TaskRecord {
  let criteria: string[] = [];
  try {
    const parsed = JSON.parse(row.acceptance_criteria);
    if (Array.isArray(parsed)) criteria = parsed as string[];
  } catch {
    // A malformed blob is reported as empty, not allowed to crash the read path.
  }
  return {
    id: row.id,
    owner: row.owner,
    objective: row.objective,
    acceptanceCriteria: criteria,
    state: row.state as TaskState,
    checkpoint: row.updated_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}
