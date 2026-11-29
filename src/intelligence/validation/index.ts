import path from 'node:path';
import YAML from 'yaml';
import { isDirectory, listRelativeFiles, readTextIfExists } from '../../core/fs-atomic.js';
import { EngineeringConfigSchema } from '../../core/schema.js';

/**
 * Validation of the intelligence documents this package reads and writes.
 *
 * The shipped project templates are checked on every `doctor` run, so a broken
 * template is caught on the release machine before it is ever copied into a
 * user's project - and because these files must survive a round-trip through
 * `/verity update`, they are parsed by a YAML library that preserves comments
 * rather than one that does not.
 */

export interface ValidationResult {
  checked: number;
  broken: Array<{ file: string; reason: string }>;
}

export async function validateEngineeringTemplates(root: string): Promise<ValidationResult> {
  const result: ValidationResult = { checked: 0, broken: [] };

  if (!(await isDirectory(root))) {
    result.broken.push({ file: root, reason: 'directory missing' });
    return result;
  }

  const yamlFiles = (await listRelativeFiles(root)).filter((relative) => /\.(ya?ml)$/i.test(relative));

  for (const relative of yamlFiles) {
    const file = path.join(root, ...relative.split('/'));
    const text = await readTextIfExists(file);
    if (text === null) continue;

    result.checked += 1;
    let parsed: unknown;
    try {
      parsed = YAML.parse(text);
    } catch (error) {
      result.broken.push({ file: relative, reason: error instanceof Error ? error.message : String(error) });
      continue;
    }

    // Config files carry machine-readable metadata and must satisfy the schema.
    // scanners.yml is a runtime config, not an engineering config - skip schema validation.
    if (relative.startsWith('config/') && !relative.startsWith('config/scanners')) {
      const match = EngineeringConfigSchema.safeParse(parsed);
      if (!match.success) {
        result.broken.push({ file: relative, reason: match.error.issues[0]?.message ?? 'invalid shape' });
      }
    }
  }

  return result;
}
