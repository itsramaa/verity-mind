# Dependency notes

Status: `unknown`.

## Internal

- Modules and the contracts between them.
- Where duplication of an existing module was found and avoided.

## External

- Third-party packages and what each is load-bearing for.
- Services and the integrations that call them.

A dependency that no code actually uses is a candidate for removal, not a fact
to keep.
