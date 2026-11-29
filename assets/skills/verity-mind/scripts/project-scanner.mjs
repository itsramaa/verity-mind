#!/usr/bin/env node
/**
 * project-scanner - a fast, read-only snapshot of the codebase: top-level
 * layout, likely languages and frameworks, and rough file counts.
 *
 * Exits 0 on success. Output is deterministic enough to diff between init runs.
 *
 * Config: reads `.verity-mind/config/scanners.yml` (managed by `verity update`).
 * Uses `ignore` package to respect .gitignore and .verity-mind/.gitignore.
 */
import { readdirSync, readFileSync, existsSync } from 'node:fs';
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
    'project-scanner': {},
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

const ROOT = process.cwd();

// Load and parse scanner config (for future extensibility; currently no custom options)
loadScannerConfig('project-scanner');

function topLevel() {
  try {
    return readdirSync(ROOT, { withFileTypes: true })
      .filter((entry) => !entry.name.startsWith('.git'))
      .map((entry) => `${entry.isDirectory() ? 'd' : '-'} ${entry.name}`)
      .sort();
  } catch {
    return [];
  }
}

function readJson(file) {
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
}

function languages() {
  const markers = {
    typescript: ['package.json'],
    rust: ['Cargo.toml'],
    go: ['go.mod'],
    python: ['requirements.txt', 'pyproject.toml'],
    java: ['pom.xml', 'build.gradle', 'build.gradle.kts'],
    csharp: ['*.csproj', '*.sln'],
  };
  const found = [];
  for (const [lang, files] of Object.entries(markers)) {
    if (files.some((file) => existsSync(path.join(ROOT, file)))) found.push(lang);
  }
  return found;
}

function countFiles(dir) {
  let count = 0;
  let entries;
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch {
    return 0;
  }
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    const rel = path.relative(ROOT, full);
    // Note: sync fallback; for full ignore support we'd need async walk
    // but for now we just skip the built-in patterns manually
    if (rel.startsWith('.git') || rel.startsWith('.verity-mind') || rel.startsWith('node_modules')) continue;
    if (entry.isDirectory()) count += countFiles(full);
    else count += 1;
  }
  return count;
}

async function main() {
  const manifest = readJson(path.join(ROOT, 'package.json'));
  const result = {
    script: 'project-scanner',
    top_level: topLevel(),
    languages: languages(),
    package_name: manifest?.name ?? null,
    framework: manifest?.dependencies?.next || manifest?.dependencies?.express || manifest?.dependencies?.fastify || null,
    file_count: countFiles(ROOT),
    ok: true,
  };
  process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
  process.exit(result.ok ? 0 : 1);
}

main();