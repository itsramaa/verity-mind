#!/usr/bin/env node
/**
 * duplication-scanner - near-duplicate blocks of code (a DRY signal).
 *
 * Read-only and heuristic. It normalises whitespace, hashes a sliding window of
 * consecutive meaningful lines, and reports windows that appear in more than one
 * place. It does not refactor: a duplicate is a candidate to look at, and the
 * decision to merge (or to keep - some duplication is deliberate) is the user's.
 *
 * Usage: node duplication-scanner.mjs [dir]   (default: src, else the cwd)
 *
 * Prints one JSON object: ok / status / clusters[] / scanned. Exit code 0 when
 * nothing is flagged, 1 when clusters exist or the scan was blocked. `status` is
 * `VERIFIED` (clean), `FINDINGS` (clusters), or `BLOCKED`.
 *
 * Config: reads `.verity-mind/config/scanners.yml` (managed by `verity update`).
 * Falls back to hardcoded defaults if config is absent.
 */
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';

/** Minimal YAML loader for scanner config. */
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
  return {
    'duplication-scanner': {
      windowLines: 6,
      minClusterSize: 2,
      extensions: ['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs', '.py', '.go', '.rs', '.java', '.cs', '.cpp', '.cc', '.c', '.h', '.php', '.rb', '.swift', '.kt', '.scala'],
      excludePatterns: ['**/*.test.ts', '**/*.test.tsx', '**/*.test.js', '**/*.test.jsx', '**/*.spec.ts', '**/*.spec.tsx', '**/*.spec.js', '**/*.spec.jsx', '**/node_modules/**', '**/.verity-mind/**', '**/dist/**', '**/build/**', '**/out/**', '**/coverage/**', '**/*.d.ts'],
    },
  }[name] ?? {};
}

function parseYaml(text) {
  const result = {};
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
      const newObj = value === '[]' ? [] : {};
      parent[key] = newObj;
      stack.push({ obj: newObj, indent });
    } else if (value.startsWith('[') && value.endsWith(']')) {
      parent[key] = value.slice(1, -1).split(',').map(v => v.trim().replace(/^['"]|['"]$/g, '')).filter(Boolean);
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

const config = loadScannerConfig('duplication-scanner');
const WINDOW = config.windowLines ?? 6;
const SOURCE_EXT = new Set(config.extensions ?? []);
const IGNORE_DIRS = new Set([
  'node_modules', 'dist', 'build', 'out', 'coverage', '.git', '.verity-mind', 'vendor', 'target',
]);
const MAX_CLUSTERS = 50;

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

/** Keep only lines that carry code: no blanks, no comment-only lines. */
function meaningfulLines(text) {
  return text
    .split('\n')
    .map((line, index) => ({ index: index + 1, norm: line.replace(/\s+/g, ' ').trim() }))
    .filter((line) => {
      const { norm } = line;
      if (norm === '') return false;
      if (/^(\/\/|\*|\/\*|#)/.test(norm)) return false;
      if (/^(import|export)\b/.test(norm)) return false;
      return true;
    });
}

function scan() {
  const target = process.argv[2] ?? defaultTarget();
  const files = walk(path.resolve(target));
  if (files.length === 0) {
    return { status: 'BLOCKED', ok: false, reason: `no source files under ${target}` };
  }

  const windows = new Map(); // hash -> { norm[], occurrences[] }

  for (const file of files) {
    let text;
    try {
      text = readFileSync(file, 'utf8');
    } catch {
      continue;
    }
    const lines = meaningfulLines(text);
    for (let i = 0; i + WINDOW <= lines.length; i += 1) {
      const slice = lines.slice(i, i + WINDOW);
      const key = createHash('sha1').update(slice.map((line) => line.norm).join('\n')).digest('hex');
      const entry = windows.get(key) ?? { preview: slice.map((line) => line.norm), occurrences: [] };
      entry.occurrences.push({ file: rel(file), line: slice[0].index });
      windows.set(key, entry);
    }
  }

  const clusters = [...windows.values()]
    .filter((entry) => entry.occurrences.length > 1)
    .sort((a, b) => b.occurrences.length - a.occurrences.length)
    .slice(0, MAX_CLUSTERS)
    .map((entry) => ({
      lines: WINDOW,
      occurrences: entry.occurrences,
      preview: entry.preview.slice(0, 3),
    }));

  const ok = clusters.length === 0;
  return { status: ok ? 'VERIFIED' : 'FINDINGS', ok, clusters };
}

const result = scan();
process.stdout.write(
  `${JSON.stringify(
    {
      script: 'duplication-scanner',
      confidence: 'heuristic',
      scanned: path.relative(process.cwd(), path.resolve(process.argv[2] ?? defaultTarget())).split(path.sep).join('/') || '.',
      ...result,
    },
    null,
    2,
  )}\n`,
);
process.exit(result.ok ? 0 : 1);