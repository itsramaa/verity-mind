/**
 * File ownership (PRD extension §6).
 *
 * The manifest must never treat a whole file as VERITY MIND's just because it
 * wrote into it. A file that only contains VERITY MIND entries is `verity-mind`
 * and may be removed on uninstall; a file that also holds user content is
 * `shared` and is only ever edited through a safe merge; a file the user owns
 * outright is `user` and is never modified without approval.
 */

export type Ownership = 'verity-mind' | 'shared' | 'user';

export const OWNERSHIP: readonly Ownership[] = ['verity-mind', 'shared', 'user'];

/**
 * Classify a file we are about to write.
 *
 * - absent file: it will contain only our content -> `verity-mind`.
 * - present, and its content is a subset of what we would write -> `shared`
 *   (we are adding to something that already exists).
 * - present, with unrelated content -> `shared` (never assume ownership).
 */
export function classifyOwnership(existingContent: string | null, willAddUserContent: boolean): Ownership {
  if (existingContent === null) return willAddUserContent ? 'shared' : 'verity-mind';
  return 'shared';
}

/** Only `verity-mind` files may be removed by uninstall without a prompt. */
export function removableByDefault(ownership: Ownership): boolean {
  return ownership === 'verity-mind';
}
