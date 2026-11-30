# VERITY MIND - project intelligence scaffold

This directory is created once by `verity-mind install` and then owned by you.
`update` will never overwrite files you have edited; it only fills in what is
still missing and marks what has gone stale.

Run `verity-mind doctor` to check this scaffold is healthy. The create/read/
update/delete contract for each file class here is the `lifecycle.yml` policy
shipped with the `/verity` skill.

Everything here is a placeholder. Facts carry a confidence status; an empty
project has almost everything at `unknown`. Fill in what you know, and keep
`confirmed` entries only when they are actually confirmed.

Layout:

- `config/` - structured project, environment, integration, skill, and confidence data.
- `architecture/` - how the system is shaped.
- `domains/` - the business domains and how they relate.
- `contracts/` - APIs, database, and external integrations.
- `testing/` - strategy and environments.
- `decisions/` - one file per architecture decision record.
- `knowledge/` - notes, lessons, conventions.
- `state/` - machine state written by `/verity init` and `/verity update`.

Do not commit files under `state/` that contain live runtime data; keep
committed knowledge in `config/`, `domains/`, and `contracts/`.
