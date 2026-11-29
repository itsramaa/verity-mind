/**
 * Shared scanner-config loader for the standalone skill scripts.
 *
 * The scripts are copied into a user's project and must run with a bare `node`
 * and no installed dependencies, so this module deliberately does NOT import the
 * `yaml` package. It parses the small, machine-generated
 * `.verity-mind/config/scanners.yml` shape (nested maps, block sequences, inline
 * arrays, scalars) and merges it over per-scanner defaults with a type guard per
 * field, so a malformed or hand-edited file can never hand a scanner a value of
 * the wrong shape (which previously turned an array into `{}` and crashed the
 * scanners with `config.x?.map is not a function`).
 */
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const CONFIG_RELATIVE = path.join('.verity-mind', 'config', 'scanners.yml');

/** Strip a trailing `# comment` that is not inside a quoted string. */
function stripComment(line) {
  let single = false;
  let double = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === "'" && !double) single = !single;
    else if (ch === '"' && !single) double = !double;
    else if (ch === '#' && !single && !double) return line.slice(0, i);
  }
  return line;
}

/** Parse a `[a, b, c]` inline array. Values in our config never contain a comma. */
function parseInlineArray(token) {
  const inner = token.slice(1, -1).trim();
  if (inner === '') return [];
  return inner
    .split(',')
    .map((part) => parseScalar(part))
    .filter((value) => value !== '');
}

/** Parse one scalar token: quoted string, inline array, number, boolean, null. */
function parseScalar(token) {
  const value = token.trim();
  if (value === '') return '';
  const first = value[0];
  const last = value[value.length - 1];
  if (value.length >= 2 && ((first === "'" && last === "'") || (first === '"' && last === '"'))) {
    return value.slice(1, -1);
  }
  if (value === '[]') return [];
  if (value === '{}') return {};
  if (value === 'null' || value === '~') return null;
  if (value === 'true') return true;
  if (value === 'false') return false;
  if (/^-?\d+$/.test(value)) return Number.parseInt(value, 10);
  if (value.startsWith('[') && value.endsWith(']')) return parseInlineArray(value);
  return value;
}

/**
 * Parse the scanners.yml subset into a plain object.
 *
 * Handles the shape `yaml.stringify` produces for this config: nested maps and
 * block sequences. A key with an empty value is typed by looking at the next
 * content line - a `- item` sequence becomes an array, anything else an object.
 */
export function parseScannerYaml(text) {
  const root = {};
  const stack = [{ indent: -1, container: root }];
  const lines = text.split(/\r?\n/);

  const nextContent = (from) => {
    for (let j = from; j < lines.length; j += 1) {
      const content = stripComment(lines[j]).trim();
      if (content !== '') return content;
    }
    return null;
  };

  for (let i = 0; i < lines.length; i += 1) {
    const line = stripComment(lines[i]).trimEnd();
    if (line.trim() === '') continue;
    const indent = line.length - line.trimStart().length;
    const body = line.trim();

    while (stack.length > 1 && indent <= stack[stack.length - 1].indent) stack.pop();
    const parent = stack[stack.length - 1].container;

    if (body === '-' || body.startsWith('- ')) {
      if (Array.isArray(parent)) {
        const item = body.slice(1).trim();
        if (item === '') {
          const child = {};
          parent.push(child);
          stack.push({ indent, container: child });
        } else {
          parent.push(parseScalar(item));
        }
      }
      continue;
    }

    const keyMatch = body.match(/^([^:]+):\s*(.*)$/);
    if (keyMatch === null) continue;
    const key = keyMatch[1].trim();
    const rawValue = keyMatch[2].trim();

    if (rawValue === '') {
      const isSequence = (nextContent(i + 1) ?? '').startsWith('- ');
      const container = isSequence ? [] : {};
      parent[key] = container;
      stack.push({ indent, container });
    } else {
      parent[key] = parseScalar(rawValue);
    }
  }
  return root;
}

/**
 * Load a scanner's merged config: file overrides on top of `defaults`.
 *
 * A field takes the file value only when it has the same shape as its default -
 * an array default stays an array, a number default stays a finite number - so
 * callers can rely on `config.extensions.map(...)` never throwing. A missing,
 * unreadable, or malformed file returns `defaults` unchanged.
 */
export function loadScannerConfig(scannerName, defaults) {
  const configPath = path.join(process.cwd(), CONFIG_RELATIVE);
  if (!existsSync(configPath)) return { ...defaults };

  let parsed;
  try {
    parsed = parseScannerYaml(readFileSync(configPath, 'utf8'));
  } catch {
    return { ...defaults };
  }

  const section = parsed[scannerName];
  if (section === null || typeof section !== 'object' || Array.isArray(section)) {
    return { ...defaults };
  }

  const merged = { ...defaults };
  for (const [key, value] of Object.entries(section)) {
    const fallback = defaults[key];
    if (Array.isArray(fallback)) {
      if (Array.isArray(value)) merged[key] = value;
    } else if (typeof fallback === 'number') {
      const numeric = typeof value === 'number' ? value : Number(value);
      if (Number.isFinite(numeric)) merged[key] = numeric;
    } else {
      merged[key] = value;
    }
  }
  return merged;
}

/**
 * Convert a glob to an anchored RegExp for matching posix-style paths.
 *
 * `**\/` matches zero or more leading directories, `*` matches within a path
 * segment, `?` one character, and `{a,b}` an alternation. Matching the full
 * relative path (not the basename) is what lets a pattern like `tests/**` mean
 * what it says.
 */
export function globToRegExp(glob) {
  let source = '';
  for (let i = 0; i < glob.length; i += 1) {
    const ch = glob[i];
    if (ch === '*') {
      if (glob[i + 1] === '*') {
        if (glob[i + 2] === '/') {
          source += '(?:.*/)?';
          i += 2;
        } else {
          source += '.*';
          i += 1;
        }
      } else {
        source += '[^/]*';
      }
    } else if (ch === '?') {
      source += '[^/]';
    } else if (ch === '{') {
      source += '(?:';
    } else if (ch === '}') {
      source += ')';
    } else if (ch === ',') {
      source += '|';
    } else if ('\\^$.|+()[]'.includes(ch)) {
      source += `\\${ch}`;
    } else {
      source += ch;
    }
  }
  return new RegExp(`^${source}$`);
}
