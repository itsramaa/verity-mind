# VERITY MIND skill scripts

Deterministic checks the `/verity` skill runs instead of reasoning, so results
are reproducible and provable (PRD extension §7).

Each script is ESM JavaScript that runs directly with `node`, needs no build
step, and prints a single JSON object to stdout. The exit code is `0` when the
check passes and non-zero when it does not. The scanner scripts share one small
helper, `lib/scanner-config.mjs`, that loads `.verity-mind/config/scanners.yml`
and turns glob patterns into matchers - it is dependency-free, so nothing here
pulls in an installed package.

```sh
node scripts/environment-detector.mjs
node scripts/project-scanner.mjs
node scripts/change-detector.mjs
node scripts/knowledge-validator.mjs
node scripts/git-safety-checker.mjs
node scripts/verification-runner.mjs "npm test"
node scripts/calc-assert.mjs ./calc-spec.json
node scripts/state-assert.mjs ./state-spec.json
node scripts/completion-checker.mjs ./evidence.json
node scripts/dead-code-scanner.mjs src
node scripts/duplication-scanner.mjs src
node scripts/stale-test-checker.mjs tests
```

Run a script from the project root. `verification-runner` and `completion-checker`
take an argument (the command to run, or the evidence JSON path).

| Script | Does |
| --- | --- |
| `environment-detector` | Node version, package manager, tools on PATH. |
| `project-scanner` | Top-level layout, languages, framework, file count. |
| `change-detector` | What changed since the last init/update (git). |
| `knowledge-validator` | `.verity-mind/config` documents carry version + known status. |
| `verification-runner` | Run a check, capture the actual exit code and output. |
| `calc-assert` | Verify a computed value against an independently derived expected value, with float tolerance. |
| `state-assert` | Verify a post-condition read back after a mutation; keeps the four falsy states distinct. |
| `git-safety-checker` | Staged changes and merge conflicts before a write. |
| `completion-checker` | Refuse `COMPLETE` unless every acceptance criterion has verified evidence. |
| `dead-code-scanner` | Unused-code candidates with a guessed intent (never deletes). |
| `duplication-scanner` | Near-duplicate code blocks (a DRY signal). |
| `stale-test-checker` | Tests importing code that moved or no longer exports a symbol. |

A script that cannot run reports `BLOCKED` or `UNVERIFIED`, never a pass.
