#!/usr/bin/env node
/**
 * environment-detector - report the runtime, package manager, and tools that
 * VERITY MIND can rely on in this project.
 *
 * Read-only. Prints a JSON object to stdout and exits 0 on success, 1 when it
 * cannot determine the basics.
 */
import { existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';

function detect() {
  const root = process.cwd();
  const lockfiles = ['package-lock.json', 'yarn.lock', 'pnpm-lock.yaml', 'bun.lockb', 'Cargo.lock', 'go.sum', 'requirements.txt'];
  const packageManager = lockfiles
    .filter((file) => existsSync(path.join(root, file)))
    .map((file) => ({ file, manager: file.startsWith('package-lock') ? 'npm' : file === 'yarn.lock' ? 'yarn' : file === 'pnpm-lock.yaml' ? 'pnpm' : file === 'bun.lockb' ? 'bun' : file }));

  const tools = [];
  for (const tool of ['git', 'graphify']) {
    try {
      execFileSync(tool, ['--version'], { stdio: 'ignore' });
      tools.push(tool);
    } catch {
      // tool not on PATH; leave it out of the report.
    }
  }

  const hasManifest = existsSync(path.join(root, 'package.json'));
  const ok = hasManifest || tools.includes('git');
  return {
    node: process.versions.node,
    platform: process.platform,
    root,
    packageManagers: packageManager,
    tools,
    manifest: hasManifest,
    ok,
  };
}

const result = detect();
process.stdout.write(`${JSON.stringify({ script: 'environment-detector', ...result }, null, 2)}\n`);
process.exit(result.ok ? 0 : 1);
