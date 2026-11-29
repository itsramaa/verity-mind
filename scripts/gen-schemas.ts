import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import { BackupIndexSchema, EngineeringConfigSchema, ManifestSchema } from '../src/core/schema.js';

/**
 * Generate the JSON Schemas that ship in `assets/schemas`.
 *
 * The Zod definitions in `src/core/schema.ts` are the source of truth; this
 * script projects them into JSON Schema so anything that is not Node can still
 * validate the files VERITY MIND writes - and so a CI check can catch drift
 * between the two. Run it as part of every build, and with `--check` to fail
 * when the committed files no longer match.
 */

interface SchemaDef {
  file: string;
  title: string;
  $id: string;
  schema: z.ZodType;
}

const DEFS: SchemaDef[] = [
  {
    file: 'manifest.schema.json',
    title: 'VERITY MIND ownership manifest',
    $id: 'https://verity-mind.dev/schemas/manifest.schema.json',
    schema: ManifestSchema,
  },
  {
    file: 'engineering-config.schema.json',
    title: 'VERITY MIND project intelligence config',
    $id: 'https://verity-mind.dev/schemas/engineering-config.schema.json',
    schema: EngineeringConfigSchema,
  },
  {
    file: 'backup-index.schema.json',
    title: 'VERITY MIND backup index',
    $id: 'https://verity-mind.dev/schemas/backup-index.schema.json',
    schema: BackupIndexSchema,
  },
];

function render(def: SchemaDef): string {
  const generated = z.toJSONSchema(def.schema, { io: 'output' }) as Record<string, unknown>;
  const document = {
    ...generated,
    $id: def.$id,
    title: def.title,
    $schema: 'https://json-schema.org/draft/2020-12/schema',
  };
  // Keep a stable key order: the metadata first, the body after.
  const ordered = {
    $schema: document.$schema,
    $id: document.$id,
    title: document.title,
    ...generated,
  };
  return `${JSON.stringify(ordered, null, 2)}\n`;
}

function main(): void {
  const outDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'schemas');
  const checkOnly = process.argv.includes('--check');

  mkdirSync(outDir, { recursive: true });

  let drifted = false;
  for (const def of DEFS) {
    const rendered = render(def);
    const target = path.join(outDir, def.file);

    if (checkOnly) {
      const existing = existsSync(target) ? readFileSync(target, 'utf8') : null;
      // Compare line-ending- and BOM-insensitively: a CRLF checkout (Windows CI)
      // must not read as "drifted" against the LF the generator produces.
      const existingNormalized =
        existing === null ? null : existing.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
      if (existingNormalized !== rendered) {
        drifted = true;
        process.stderr.write(`[gen:schemas] out of date: ${def.file}\n`);
      }
      continue;
    }

    writeFileSync(target, rendered, 'utf8');
    process.stdout.write(`[gen:schemas] wrote ${def.file}\n`);
  }

  if (checkOnly && drifted) {
    process.stderr.write('[gen:schemas] committed schemas do not match the Zod source. Run `npm run gen:schemas`.\n');
    process.exitCode = 1;
  }
}

main();
