#!/usr/bin/env node
/**
 * knowledge-validator - a fast structural check on `.verity-mind/` knowledge.
 *
 * Confirms every config document carries a version and a known confidence
 * status (PRD extension SCR-04). A full schema validation is the CLI's job;
 * this script gives the agent a cheap, deterministic gate before it trusts the
 * knowledge base.
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

const STATUSES = ['confirmed', 'discovered', 'inferred', 'unknown', 'stale'];
const ROOT = process.cwd();
const CONFIG_DIR = path.join(ROOT, '.verity-mind', 'config');

function check() {
  const files = existsSync(CONFIG_DIR) ? readdirSync(CONFIG_DIR).filter((file) => /\.ya?ml$/.test(file)) : [];
  const issues = [];

  for (const file of files) {
    // scanners.yml is runtime scanner config, not a knowledge document with a
    // confidence status - skip it here (doctor's template-integrity check
    // covers template parsing separately).
    if (file === 'scanners.yml') continue;

    const text = readFileSync(path.join(CONFIG_DIR, file), 'utf8');
    const lines = text.split('\n');
    const hasVersion = lines.some((line) => /^version:\s*\d+/.test(line.trim()));
    const statusLine = lines.find((line) => /^status:\s*\S/.test(line.trim()));
    const status = statusLine ? statusLine.replace(/^status:\s*/, '').trim() : null;

    if (!hasVersion) issues.push(`${file}: missing version`);
    if (status === null) issues.push(`${file}: missing status`);
    else if (!STATUSES.includes(status)) issues.push(`${file}: unknown status "${status}"`);
  }

  const ok = issues.length === 0;
  return {
    script: 'knowledge-validator',
    checked: files.length,
    issues,
    ok: ok && files.length > 0,
    reason: files.length === 0 ? 'no .verity-mind/config documents to validate' : null,
  };
}

const result = check();
process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
process.exit(result.ok ? 0 : 1);
