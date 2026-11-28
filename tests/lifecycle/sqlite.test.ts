import { existsSync } from 'node:fs';
import path from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { checkpointCommand } from '../../src/cli/commands/checkpoint.js';
import { taskCommand } from '../../src/cli/commands/task.js';
import { createTaskStore } from '../../src/runtime/index.js';
import { makeContext, makeEnv, type TempEnv } from '../helpers.js';

const dbPath = (env: TempEnv) => path.join(env.home, '.verity-mind', 'runtime.db');

describe('runtime SQLite store', () => {
  let env: TempEnv;
  beforeEach(async () => {
    env = await makeEnv();
  });

  it('opens the database under the home runtime directory, not the project', () => {
    const store = createTaskStore(env.home);
    expect(store.dbPath).toBe(path.join(env.home, '.verity-mind', 'runtime.db'));
    store.close();
    expect(existsSync(dbPath(env))).toBe(true);
    // The project tree must not contain runtime state.
    expect(existsSync(path.join(env.project, '.verity-mind'))).toBe(false);
  });

  it('records a checkpoint and lists the task', () => {
    const ctx = makeContext(env);
    const result = checkpointCommand(ctx, { taskId: 'refresh-rotation', state: 'IN_PROGRESS', note: 'step 1' });
    expect(result.exitCode).toBe(0);
    expect(result.checkpointId).toBeGreaterThanOrEqual(1);

    const list = taskCommand(ctx, 'list', undefined, {});
    expect(list.tasks?.some((task) => task.id === 'refresh-rotation')).toBe(true);

    const show = taskCommand(ctx, 'show', 'refresh-rotation', {});
    expect(show.task?.state).toBe('IN_PROGRESS');
    expect(show.checkpoints?.some((row) => row.note === 'step 1')).toBe(true);
  });

  it('is idempotent: a second checkpoint adds a row, not a second task', () => {
    const ctx = makeContext(env);
    checkpointCommand(ctx, { taskId: 'auth', state: 'IN_PROGRESS' });
    checkpointCommand(ctx, { taskId: 'auth', state: 'VERIFYING', note: 'tests passing' });

    const list = taskCommand(ctx, 'list', undefined, {});
    expect(list.tasks?.filter((task) => task.id === 'auth')).toHaveLength(1);

    const show = taskCommand(ctx, 'show', 'auth', {});
    expect(show.checkpoints).toHaveLength(2);
    expect(show.task?.state).toBe('VERIFYING');
  });

  it('rejects an unknown task state', () => {
    const ctx = makeContext(env);
    expect(() => checkpointCommand(ctx, { taskId: 'x', state: 'not-a-state' })).toThrow();
  });
});
