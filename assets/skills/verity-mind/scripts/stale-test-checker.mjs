#!/usr/bin/env node
/**
 * stale-test-checker - tests that still point at code that has moved or gone.
 *
 * Read-only and heuristic. It resolves each relative import in a test file and
 * checks that (a) the imported file still exists and (b) any named symbol it
 * imports is still exported. A stale test is a candidate to update or remove -
 * never removed automatically.
 *
 * Usage: node stale-test-checker.mjs [dir]   (default: the cwd)
 *
 * Prints one JSON object: ok / status / stale[] / scanned. Exit code 0 when
 * nothing is stale, 1 when stale tests exist or the scan was not conclusive.
 * `status` is `VERIFIED` (clean), `FINDINGS` (stale), `UNVERIFIED` (nothing
 * matched, so nothing was actually checked), or `BLOCKED`.
 *
 * Config: reads `.verity-mind/config/scanners.yml` (managed by `verity update`)
 * via the shared lib in `./lib/scanner-config.mjs`; falls back to defaults.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { loadScannerConfig, globToRegExp } from './lib/scanner-config.mjs';

const DEFAULT_CONFIG = {
  testPatterns: ['**/*.test.{ts,tsx,js,jsx}', '**/*.spec.{ts,tsx,js,jsx}'],
  resolveExtensions: ['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs', '.py', '.go', '.rs', '.java', '.cs'],
  excludePatterns: ['**/fixtures/**', '**/mocks/**', '**/__mocks__/**'],
};

const config = loadScannerConfig('stale-test-checker', DEFAULT_CONFIG);
const SOURCE_EXT = new Set(['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs']); // test files only
const IGNORE_DIRS = new Set(['node_modules', 'dist', 'build', 'out', 'coverage', '.git', '.verity-mind', 'vendor', 'target']);
const TEST_MATCHERS = (Array.isArray(config.testPatterns) ? config.testPatterns : []).map(globToRegExp);
const RESOLVE_EXT = Array.isArray(config.resolveExtensions) ? config.resolveExtensions : DEFAULT_CONFIG.resolveExtensions;
const IMPORT_FROM_RE = /^\s*import\s+([\s\S]*?)\s+from\s*['"]([^'"]+)['"]/;
const SIDE_EFFECT_RE = /^\s*import\s*['"]([^'"]+)['"]/;

function rel(file) {
  return path.relative(process.cwd(), file).split(path.sep).join('/');
}

function isTestFile(file) {
  // Match the pattern against the full relative path, not just the basename, so
  // a path-scoped pattern like `tests/**` means what it says.
  const relPath = rel(file);
  return TEST_MATCHERS.some((matcher) => matcher.test(relPath));
}

function walk(dir, acc = []) {
  let entries;
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch {
    return acc;
  }
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (IGNORE_DIRS.has(entry.name)) continue;
      walk(full, acc);
    } else if (entry.isFile() && SOURCE_EXT.has(path.extname(entry.name)) && isTestFile(full)) {
      acc.push(full);
    }
  }
  return acc;
}

/** Resolve a relative specifier to a real file, mirroring TypeScript's ESM rules. */
function resolveRelative(fromFile, spec) {
  const base = path.resolve(path.dirname(fromFile), spec);
  const candidates = new Set([base]);

  // TypeScript ESM: an import of "./x.js" is written that way but lives in
  // "./x.ts". Map the emitted extension back to the source.
  const tsMap = { '.js': ['.ts', '.tsx'], '.mjs': ['.mts'], '.cjs': ['.cts'] };
  const ext = path.extname(base);
  if (tsMap[ext] !== undefined) {
    const stem = base.slice(0, -ext.length);
    for (const alt of tsMap[ext]) candidates.add(stem + alt);
  } else if (ext === '') {
    for (const e of RESOLVE_EXT) candidates.add(base + e);
    for (const e of RESOLVE_EXT) candidates.add(path.join(base, `index${e}`));
  }

  for (const candidate of candidates) {
    try {
      if (statSync(candidate).isFile()) return candidate;
    } catch {
      // keep looking
    }
  }
  return null;
}

function escapeRe(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Does `text` export `name` (named or default)? `export *` means "cannot tell". */
function exportsName(text, name) {
  const n = escapeRe(name);
  const patterns = [
    new RegExp(`\\bexport\\s+(?:async\\s+)?(?:function|const|let|var|class|interface|type|enum)\\s+${n}\\b`),
    new RegExp(`\\bexport\\s*\\{[^}]*\\b${n}\\b[^}]*\\}`),
    new RegExp(`\\bexport\\s+default\\s+${n}\\b`),
  ];
  return patterns.some((pattern) => pattern.test(text));
}

function namedImports(clause) {
  const match = clause.match(/\{([\s\S]*?)\}/);
  if (match === null) return [];
  return match[1]
    .split(',')
    .map((part) => part.trim().replace(/^(type|typeof)\s+/, '').split(/\s+as\s+/)[0].trim())
    .filter((name) => name.length > 0);
}

function scan() {
  const target = process.argv[2] ?? '.';
  const files = walk(path.resolve(target));
  // A scan that matched zero test files checked nothing - report it as not
  // verified, not as a clean pass. (A wrong testPattern or a test-free tree
  // must not read as "all good".)
  if (files.length === 0) {
    return { status: 'UNVERIFIED', ok: false, stale: [], note: `no test files matched under ${target}` };
  }

  const stale = [];
  for (const file of files) {
    let text;
    try {
      text = readFileSync(file, 'utf8');
    } catch {
      continue;
    }
    const lines = text.split('\n');
    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i];
      const sideEffect = line.match(SIDE_EFFECT_RE);
      const from = line.match(IMPORT_FROM_RE);

      const spec = from !== null ? from[2] : sideEffect !== null ? sideEffect[1] : null;
      if (spec === null || !spec.startsWith('.')) continue; // bare module: not our concern

      const resolved = resolveRelative(file, spec);
      if (resolved === null) {
        stale.push({ file: rel(file), line: i + 1, reason: `import target not found: ${spec}` });
        continue;
      }

      const clause = from !== null ? from[1] : '';
      const names = namedImports(clause);
      if (names.length === 0) continue;

      let targetText;
      try {
        targetText = readFileSync(resolved, 'utf8');
      } catch {
        continue;
      }
      if (/export\s+\*/.test(targetText)) continue; // re-exports: cannot resolve statically
      for (const name of names) {
        if (!exportsName(targetText, name)) {
          stale.push({ file: rel(file), line: i + 1, reason: `imported symbol not exported: ${name}` });
        }
      }
    }
  }

  const ok = stale.length === 0;
  return { status: ok ? 'VERIFIED' : 'FINDINGS', ok, stale };
}

const result = scan();
process.stdout.write(
  `${JSON.stringify({ script: 'stale-test-checker', confidence: 'heuristic', scanned: rel(path.resolve(process.argv[2] ?? '.')) || '.', ...result }, null, 2)}\n`,
);
process.exit(result.ok ? 0 : 1);
