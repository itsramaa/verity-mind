/**
 * Error types shared by every layer.
 *
 * Every failure carries a stable machine-readable `code` so callers (and future
 * adapters) can branch on the failure without matching message text, plus an
 * explicit process exit code. Nothing in this codebase throws bare `Error` for
 * an expected failure mode.
 */

export type VerityErrorOptions = {
  exitCode?: number;
  hint?: string;
  cause?: unknown;
};

export class VerityError extends Error {
  readonly code: string;
  readonly exitCode: number;
  readonly hint: string | undefined;

  constructor(code: string, message: string, options: VerityErrorOptions = {}) {
    super(message, options.cause === undefined ? undefined : { cause: options.cause });
    this.name = 'VerityError';
    this.code = code;
    this.exitCode = options.exitCode ?? 1;
    this.hint = options.hint;
  }
}

/** Bad invocation: unknown flag, missing argument, contradictory flags. */
export class UsageError extends VerityError {
  constructor(message: string, hint?: string) {
    super('USAGE', message, { exitCode: 2, hint });
    this.name = 'UsageError';
  }
}

/** The user declined a confirmation prompt, or aborted with Ctrl-C. */
export class AbortedError extends VerityError {
  constructor(message = 'Aborted by user.') {
    super('ABORTED', message, { exitCode: 130 });
    this.name = 'AbortedError';
  }
}

/**
 * A capability that is declared in the roadmap but not built yet.
 *
 * VERITY MIND's first principle is that it must never pretend work is done, so
 * unimplemented paths fail loudly and name their issue instead of returning a
 * plausible-looking empty result.
 */
export class NotImplementedError extends VerityError {
  constructor(what: string, plannedFor: string) {
    super('NOT_IMPLEMENTED', `${what} is not implemented yet (planned for ${plannedFor}).`, {
      exitCode: 70,
      hint: 'This command is part of the roadmap, not of the v0.1 installer.',
    });
    this.name = 'NotImplementedError';
  }
}

/** Filesystem or permission failure that the installer cannot work around. */
export class FilesystemError extends VerityError {
  constructor(message: string, options: VerityErrorOptions = {}) {
    super('FILESYSTEM', message, { exitCode: 74, ...options });
    this.name = 'FilesystemError';
  }
}

/** A managed state file exists but does not satisfy its versioned schema. */
export class SchemaError extends VerityError {
  constructor(message: string, options: VerityErrorOptions = {}) {
    super('SCHEMA_INVALID', message, { exitCode: 78, ...options });
    this.name = 'SchemaError';
  }
}

/** Recorded install state and reality disagree in a way that blocks the command. */
export class InconsistentStateError extends VerityError {
  constructor(message: string, hint?: string) {
    super('INCONSISTENT_STATE', message, { exitCode: 75, hint });
    this.name = 'InconsistentStateError';
  }
}

export function isErrnoException(value: unknown): value is NodeJS.ErrnoException {
  return value instanceof Error && 'code' in value && typeof value.code === 'string';
}

/** Rendered once at the CLI boundary; keeps stack traces out of normal output. */
export function formatErrorForHumans(error: unknown): string {
  if (error instanceof VerityError) {
    const hint = error.hint ? `\n  hint: ${error.hint}` : '';
    return `${error.message}${hint}`;
  }
  if (error instanceof Error) {
    return error.message;
  }
  return String(error);
}
