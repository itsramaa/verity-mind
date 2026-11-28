import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { renameOverwrite, writeFileAtomic, isStrictlyInside, removeEmptyDirsUpTo, listRelativeFiles } from '../../src/core/fs-atomic.js';

function scratch(): string {
  return path.join(tmpdir(), `vm-fs-${randomUUID()}`);
}

describe('atomic writes', () => {
  it('replaces an existing file on overwrite', async () => {
    const dir = scratch();
    mkdirSync(dir, { recursive: true });
    const target = path.join(dir, 'file.txt');
    writeFileSync(target, 'old');

    const staged = path.join(dir, 'staged.txt');
    writeFileSync(staged, 'new-content');
    await renameOverwrite(staged, target);

    expect(readFileSync(target, 'utf8')).toBe('new-content');
    expect(existsSync(staged)).toBe(false);
    rmSync(dir, { recursive: true, force: true });
  });

  it('writeFileAtomic creates parent directories and writes content', async () => {
    const dir = scratch();
    const target = path.join(dir, 'nested', 'dir', 'out.json');
    await writeFileAtomic(target, '{ "a": 1 }\n');
    expect(existsSync(target)).toBe(true);
    expect(readFileSync(target, 'utf8')).toBe('{ "a": 1 }\n');
    rmSync(dir, { recursive: true, force: true });
  });
});

describe('path helpers', () => {
  it('isStrictlyInside is true for descendants only', () => {
    expect(isStrictlyInside('/a/b/c', '/a/b')).toBe(true);
    expect(isStrictlyInside('/a/b', '/a/b')).toBe(false);
    expect(isStrictlyInside('/a/bc', '/a/b')).toBe(false);
  });

  it('removes empty directories up to the stop point', async () => {
    const dir = scratch();
    const leaf = path.join(dir, 'x', 'y');
    mkdirSync(leaf, { recursive: true });
    const removed = await removeEmptyDirsUpTo(leaf, dir);
    const normalized = removed.map((entry) => path.relative(dir, entry).replace(/\\/g, '/')).sort();
    expect(normalized).toEqual(['x', 'x/y']);
    expect(existsSync(leaf)).toBe(false);
    rmSync(dir, { recursive: true, force: true });
  });

  it('lists files with forward slashes and stable ordering', async () => {
    const dir = scratch();
    mkdirSync(path.join(dir, 'b'), { recursive: true });
    writeFileSync(path.join(dir, 'a.md'), 'a');
    writeFileSync(path.join(dir, 'b', 'c.md'), 'c');
    expect(await listRelativeFiles(dir)).toEqual(['a.md', 'b/c.md']);
    rmSync(dir, { recursive: true, force: true });
  });
});
