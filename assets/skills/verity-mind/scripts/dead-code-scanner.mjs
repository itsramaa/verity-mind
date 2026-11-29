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
 * Config: reads `.verity-mind/config/scanners.yml` (managed by `verity update`).
 * Falls back to hardcoded defaults if config is absent.
 */
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs';
import path from 'node:path';

/** Minimal YAML loader for scanner config (avoids external deps in standalone script). */
function loadScannerConfig(scannerName) {
  const configPath = path.join(process.cwd(), '.verity-mind', 'config', 'scanners.yml');
  if (!existsSync(configPath)) return getDefaults(scannerName);
  try {
    const text = readFileSync(configPath, 'utf8');
    const parsed = parseYaml(text);
    if (parsed && parsed[scannerName]) {
      return { ...getDefaults(scannerName), ...parsed[scannerName] };
    }
  } catch {
    // fall through to defaults
  }
  return getDefaults(scannerName);
}

function getDefaults(name) {
  const defaults = {
    'dead-code-scanner': {
      extensions: ['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs', '.py', '.go', '.rs', '.java', '.cs', '.cpp', '.cc', '.c', '.h', '.php', '.rb', '.swift', '.kt', '.scala'],
      excludePatterns: ['**/*.test.ts', '**/*.test.tsx', '**/*.test.js', '**/*.test.jsx', '**/*.spec.ts', '**/*.spec.tsx', '**/*.spec.js', '**/*.spec.jsx', '**/fixtures/**', '**/mocks/**', '**/__mocks__/**', '**/*.d.ts'],
    },
    'duplication-scanner': {
      windowLines: 6,
      minClusterSize: 2,
      extensions: ['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs', '.py', '.go', '.rs', '.java', '.cs', '.cpp', '.cc', '.c', '.h', '.php', '.rb', '.swift', '.kt', '.scala'],
      excludePatterns: ['**/*.test.ts', '**/*.test.tsx', '**/*.test.js', '**/*.test.jsx', '**/*.spec.ts', '**/*.spec.tsx', '**/*.spec.js', '**/*.spec.jsx', '**/node_modules/**', '**/.verity-mind/**', '**/dist/**', '**/build/**', '**/out/**', '**/coverage/**', '**/*.d.ts'],
    },
    'stale-test-checker': {
      testPatterns: ['**/*.test.{ts,tsx,js,jsx}', '**/*.spec.{ts,tsx,js,jsx}'],
      resolveExtensions: ['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs', '.py', '.go', '.rs', '.java', '.cs'],
      excludePatterns: ['**/fixtures/**', '**/mocks/**', '**/__mocks__/**'],
    },
  };
  return defaults[name] ?? {};
}

/** Extremely small YAML subset parser for our config shape. */
function parseYaml(text) {
  const result = {};
  let currentKey = null;
  let currentObj = result;
  const stack = [{ obj: result, indent: -1 }];

  for (const rawLine of text.split('\n')) {
    const line = rawLine.replace(/#.*$/, '').trimEnd();
    if (!line.trim()) continue;
    const indent = line.search(/\S/);
    while (stack.length > 0 && indent <= stack[stack.length - 1].indent) stack.pop();
    const parent = stack[stack.length - 1].obj;

    const keyMatch = line.match(/^(\s*)([^:]+):\s*(.*)$/);
    if (!keyMatch) continue;
    const key = keyMatch[2].trim();
    const value = keyMatch[3].trim();

    if (value === '' || value === '[]' || value === '{}') {
      // Array or object start
      const isArray = value === '[]';
      const newObj = isArray ? [] : {};
      parent[key] = newObj;
      currentKey = key;
      currentObj = newObj;
      stack.push({ obj: newObj, indent });
    } else if (value.startsWith('[') && value.endsWith(']')) {
      // Inline array
      parent[key] = value.slice(1, -1).split(',').map(v => v.trim().replace(/^['"]|['"]$/g, '')).filter(Boolean);
    } else if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      parent[key] = value.slice(1, -1);
    } else if (/^\d+$/.test(value)) {
      parent[key] = parseInt(value, 10);
    } else if (value === 'true' || value === 'false') {
      parent[key] = value === 'true';
    } else {
      parent[key] = value;
    }
  }
  return result;
}

const config = loadScannerConfig('dead-code-scanner');
const SOURCE_EXT = new Set(config.extensions ?? []);
const IGNORE_DIRS = new Set([
  'node_modules', 'dist', 'build', 'out', 'coverage', '.git', '.verity-mind', 'vendor', 'target',
  ...config.excludePatterns?.filter(p => !p.includes('*')).map(p => p.replace(/\*\*/g, '').replace(/\//g, '')) ?? [],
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