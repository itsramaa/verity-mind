import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { isErrnoException } from './errors.js';

/** SHA-256 of a string or byte buffer, as lowercase hex. */
export function sha256(data: string | Uint8Array): string {
  return createHash('sha256').update(data).digest('hex');
}

/**
 * SHA-256 of a file's bytes, or `null` when the file does not exist.
 *
 * Any other read failure (permissions, a directory in the way) is rethrown:
 * "could not read" must not be silently conflated with "not there", because the
 * installer uses this to decide whether it is safe to overwrite.
 */
export async function sha256File(file: string): Promise<string | null> {
  try {
    return sha256(await readFile(file));
  } catch (error) {
    if (isErrnoException(error) && (error.code === 'ENOENT' || error.code === 'EISDIR')) {
      return null;
    }
    throw error;
  }
}

/** Deterministic short prefix used in human-facing output. */
export function shortHash(hash: string | null, length = 8): string {
  return hash === null ? '--------' : hash.slice(0, length);
}
