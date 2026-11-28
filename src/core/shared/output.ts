/**
 * Shared output helpers (PRD extension §7.5, §9.2).
 *
 * The one place that formats machine-readable output, so the CLI and any tool
 * that emits JSON agree on shape and trailing newline.
 */

/** Serialize a value as pretty-printed JSON with a single trailing newline. */
export function serialize(value: unknown): string {
  return `${JSON.stringify(value, null, 2)}\n`;
}

/** Map a boolean success to a process exit code. */
export function toExitCode(ok: boolean, fallback = 1): number {
  return ok ? 0 : fallback;
}
