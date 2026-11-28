import { describe, expect, it } from 'vitest';
import {
  collectMarked,
  deepEqual,
  mergeInto,
  stripMarked,
  MARKER_KEY,
} from '../../src/core/json-merge.js';

describe('mergeInto', () => {
  it('appends unmarked entries to arrays without reordering', () => {
    const existing = { hooks: { stop: [{ command: 'other' }] } };
    const patch = { hooks: { stop: [{ command: 'ours' }] } };
    const result = mergeInto(existing, patch);
    expect(result.value).toEqual({ hooks: { stop: [{ command: 'other' }, { command: 'ours' }] } });
    expect(result.conflicts).toHaveLength(0);
  });

  it('skips an entry that is already present', () => {
    const entry = { [MARKER_KEY]: true, id: 'a', command: 'x' };
    const result = mergeInto({ hooks: { stop: [entry] } }, { hooks: { stop: [entry] } });
    expect(result.added).toHaveLength(0);
    expect(result.skipped).toHaveLength(1);
    expect((result.value as { hooks: { stop: unknown[] } }).hooks.stop).toHaveLength(1);
  });

  it('replaces an owned entry when a newer version changed it, in place', () => {
    const old = { [MARKER_KEY]: true, id: 'a', command: 'v1' };
    const next = { [MARKER_KEY]: true, id: 'a', command: 'v2' };
    const result = mergeInto({ hooks: { stop: [old] } }, { hooks: { stop: [next] } });
    expect(result.updated).toHaveLength(1);
    expect((result.value as { hooks: { stop: Array<{ command: string }> } }).hooks.stop[0]).toEqual(next);
  });

  it('reports a scalar conflict instead of silently choosing a side', () => {
    const result = mergeInto({ version: 1 }, { version: 2 });
    expect(result.conflicts).toHaveLength(1);
    expect(result.conflicts[0]?.path).toBe('version');
    expect(result.value).toEqual({ version: 1 });
  });
});

describe('stripMarked', () => {
  it('removes exactly the entries it added', () => {
    const doc = {
      hooks: {
        stop: [{ command: 'theirs' }, { [MARKER_KEY]: true, id: 'a' }, { [MARKER_KEY]: true, id: 'b' }],
      },
      other: 'keep',
    };
    const { value, removed } = stripMarked(doc);
    expect((value as { hooks: { stop: unknown[] } }).hooks.stop).toEqual([{ command: 'theirs' }]);
    expect((value as { other: string }).other).toBe('keep');
    expect(removed).toHaveLength(2);
  });
});

describe('collectMarked / deepEqual', () => {
  it('finds marked entries at any depth', () => {
    const doc = { a: [{ [MARKER_KEY]: true, id: 'x' }] };
    const found = collectMarked(doc);
    expect(found).toEqual([{ path: 'a[0]', id: 'x' }]);
  });

  it('compares nested structures', () => {
    expect(deepEqual({ a: [1, 2] }, { a: [1, 2] })).toBe(true);
    expect(deepEqual({ a: [1, 2] }, { a: [1, 3] })).toBe(false);
  });
});
