import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { defaultTaskId, parseCliArgs } from '../../src/cli/args.js';

/**
 * Default checkpoint task id (P1-D).
 *
 * The default used to be the constant `"default"`, so every checkpoint - in
 * every project - landed on one task row and unrelated work collided. It now
 * derives from the working directory, which scopes the default to the project
 * the agent is actually in.
 */
describe('defaultTaskId (P1-D)', () => {
  it('derives the task id from the working directory name', () => {
    expect(defaultTaskId(path.join('a', 'b', 'my-project'))).toBe('my-project');
  });

  it('falls back to "default" when the path has no usable name', () => {
    expect(defaultTaskId('')).toBe('default');
    expect(defaultTaskId('   ')).toBe('default');
    expect(defaultTaskId(path.parse(process.cwd()).root)).toBe('default');
  });
});

describe('parseCliArgs task id', () => {
  it('defaults --task-id to the working directory name', () => {
    expect(parseCliArgs([]).options.taskId).toBe(defaultTaskId(process.cwd()));
  });

  it('honors an explicit --task-id', () => {
    expect(parseCliArgs(['--task-id', 'release']).options.taskId).toBe('release');
  });
});
