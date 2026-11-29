#!/usr/bin/env node
/**
 * dead-code-scanner - candidates for code that nothing references.
 *
 * Read-only and heuristic. It never deletes anything, and it does not decide
 * that something is dead: it lists candidates and offers a *guess* at why they
 * are unused (`suspected_intent`). "Unused" is not the same as "dead" - the
 * code may be a stub that was never finished, which is a decision for the user
 * (implement, delete, or keep), not for this script.
 *
 * Usage: node dead-code-scanner.mjs [dir]   (default: src, else the cwd)
 *
 * Prints one JSON object: ok / status / candidates[] / scanned. Exit code 0
 * when nothing is flagged, 1 when candidates exist or the scan was blocked.
 * `status` is `VERIFIED` (clean), `FINDINGS` (candidates), or `BLOCKED`.
 *
 * Config: reads `.verity-mind/config/scanners.yml` (managed by `verity update`)
 * via the shared lib in `./lib/scanner-config.mjs`; falls back to defaults.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { loadScannerConfig } from './lib/scanner-config.mjs';

const DEFAULT_CONFIG = {
  extensions: ['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs', '.py', '.go', '.rs', '.java', '.cs', '.cpp', '.cc', '.c', '.h', '.php', '.rb', '.swift', '.kt', '.scala'],
  excludePatterns: ['**/*.test.ts', '**/*.test.tsx', '**/*.test.js', '**/*.test.jsx', '**/*.spec.ts', '**/*.spec.tsx', '**/*.spec.js', '**/*.spec.jsx', '**/fixtures/**', '**/mocks/**', '**/__mocks__/**', '**/*.d.ts'],
};

const config = loadScannerConfig('dead-code-scanner', DEFAULT_CONFIG);
const SOURCE_EXT = new Set(Array.isArray(config.extensions) ? config.extensions : DEFAULT_CONFIG.extensions);
const IGNORE_DIRS = new Set([
  'node_modules', 'dist', 'build', 'out', 'coverage', '.git', '.verity-mind', 'vendor', 'target',
  ...(Array.isArray(config.excludePatterns)
    ? config.excludePatterns.filter((p) => !p.includes('*')).map((p) => p.replace(/\*\*/g, '').replace(/\//g, ''))
    : []),
]);

// A declaration that looks unfinished is more likely a stub than dead code.
const STUB_PATTERNS = [
  /throw new NotImplementedError/,
  /\bTODO\b/,
  /\bFIXME\b/,
  /not implemented/i,
  /throw new Error\(\s*['"]not/i,
  /=>\s*\{\s*\}\s*;?\s*$/,
];

function walk(dir, acc = []) {
  let entries;
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch {
    return acc;
  }
  for (const entry of entries) {
    if (IGNORE_DIRS.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full, acc);
    } else if (entry.isFile() && SOURCE_EXT.has(path.extname(entry.name))) {
      acc.push(full);
    }
  }
  return acc;
}

function defaultTarget() {
  try {
    if (statSync('src').isDirectory()) return 'src';
  } catch {
    // no src/ here; fall through to the cwd
  }
  return '.';
}

function rel(file) {
  return path.relative(process.cwd(), file).split(path.sep).join('/');
}

const EXPORT_RE =
  /^export\s+(?:default\s+)?(?:async\s+)?(?:function|const|let|var|class|interface|type|enum)\s+([A-Za-z_$][\w$]*)/gm;

function scan() {
  const target = process.argv[2] ?? defaultTarget();
  const files = walk(path.resolve(target));
  if (files.length === 0) {
    return { status: 'BLOCKED', ok: false, reason: `no source files under ${target}` };
  }

  const sources = new Map();
  for (const file of files) {
    try {
      sources.set(file, readFileSync(file, 'utf8'));
    } catch {
      // unreadable file: skip, it is not a reason to fail the whole scan
    }
  }

  // Every identifier that appears anywhere. A symbol whose name appears exactly
  // once (its own declaration) is unreferenced; two or more means it is used
  // somewhere - including re-exports, which we do not resolve further.
  const counts = new Map();
  for (const text of sources.values()) {
    for (const id of text.match(/[A-Za-z_$][\w$]*/g) ?? []) {
      counts.set(id, (counts.get(id) ?? 0) + 1);
    }
  }

  const candidates = [];
  for (const [file, text] of sources) {
    const lines = text.split('\n');
    EXPORT_RE.lastIndex = 0;
    let match;
    while ((match = EXPORT_RE.exec(text)) !== null) {
      const symbol = match[1];
      if ((counts.get(symbol) ?? 0) > 1) continue; // referenced somewhere else

      const line = text.slice(0, match.index).split('\n').length;
      const body = lines.slice(line - 1, line + 8).join('\n');
      candidates.push({
        file: rel(file),
        line,
        symbol,
        suspected_intent: classify(body),
      });
    }
  }

  const ok = candidates.length === 0;
  return {
    status: ok ? 'VERIFIED' : 'FINDINGS',
    ok,
    candidates,
  };
}

function classify(body) {
  if (STUB_PATTERNS.some((pattern) => pattern.test(body))) return 'unimplemented';
  if (/\breturn\s*(null|undefined)?\s*;?\s*\}\s*$/.test(body.trim())) return 'unimplemented';
  return 'dead';
}

const result = scan();
process.stdout.write(
  `${JSON.stringify(
    {
      script: 'dead-code-scanner',
      confidence: 'heuristic',
      scanned: path.relative(process.cwd(), path.resolve(process.argv[2] ?? defaultTarget())).split(path.sep).join('/') || '.',
      ...result,
    },
    null,
    2,
  )}\n`,
);
process.exit(result.ok ? 0 : 1);
