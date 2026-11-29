import { describe, expect, it } from 'vitest';
import { checkForUpdate, compareVersions, type FetchLike } from '../../src/core/version-check.js';

describe('compareVersions', () => {
  it('orders patch, minor, and major versions', () => {
    expect(compareVersions('0.1.1', '0.1.0')).toBe(1);
    expect(compareVersions('0.1.0', '0.1.1')).toBe(-1);
    expect(compareVersions('0.1.0', '0.1.0')).toBe(0);
    expect(compareVersions('0.2.0', '0.1.1')).toBe(1);
    expect(compareVersions('2.0.0', '1.9.9')).toBe(1);
  });

  it('treats a pre-release as older than the bare release', () => {
    expect(compareVersions('0.1.0-test', '0.1.0')).toBe(-1);
    expect(compareVersions('0.1.0', '0.1.0-test')).toBe(1);
  });

  it('returns 0 when either side is not a plain X.Y.Z', () => {
    expect(compareVersions('garbage', '0.1.0')).toBe(0);
    expect(compareVersions('0.0.0-unknown', '0.0.0-unknown')).toBe(0);
  });
});

describe('checkForUpdate', () => {
  const fakeFetch = (body: unknown, ok = true, status = 200): FetchLike =>
    async () => ({ ok, status, json: async () => body });

  it('reports a newer published version and the fetch hint (global scope)', async () => {
    const result = await checkForUpdate({
      installed: '0.1.0',
      fetchImpl: fakeFetch({ version: '0.1.1' }),
    });
    expect(result.checked).toBe(true);
    expect(result.updateAvailable).toBe(true);
    expect(result.latest).toBe('0.1.1');
    expect(result.installHint).toBe('npm i -g verity-mind@0.1.1');
    expect(result.refreshCommand).toBe('verity-mind update');
  });

  it('targets the project install in the hints', async () => {
    const result = await checkForUpdate({
      installed: '0.1.0',
      scope: 'project',
      fetchImpl: fakeFetch({ version: '0.1.1' }),
    });
    expect(result.installHint).toBe('npm i verity-mind@0.1.1');
    expect(result.refreshCommand).toBe('verity-mind update --project');
  });

  it('says nothing is available when the registry is at or behind the installed version', async () => {
    for (const version of ['0.1.0', '0.0.9']) {
      const result = await checkForUpdate({ installed: '0.1.0', fetchImpl: fakeFetch({ version }) });
      expect(result.checked).toBe(true);
      expect(result.updateAvailable).toBe(false);
      expect(result.installHint).toBeUndefined();
    }
  });

  it('never throws when the registry is unreachable', async () => {
    const result = await checkForUpdate({
      installed: '0.1.0',
      fetchImpl: (async () => {
        throw new Error('offline');
      }) as FetchLike,
    });
    expect(result.checked).toBe(false);
    expect(result.updateAvailable).toBe(false);
    expect(result.note).toBeTruthy();
  });

  it('records a non-OK registry status without claiming an update', async () => {
    const result = await checkForUpdate({ installed: '0.1.0', fetchImpl: fakeFetch({}, false, 404) });
    expect(result.checked).toBe(false);
    expect(result.updateAvailable).toBe(false);
    expect(result.note).toBe('registry returned 404');
  });

  it('records a well-formed body with no version field', async () => {
    const result = await checkForUpdate({ installed: '0.1.0', fetchImpl: fakeFetch({ dist: {} }) });
    expect(result.checked).toBe(false);
    expect(result.note).toBe('registry response had no version');
  });
});
