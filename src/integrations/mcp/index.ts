import path from 'node:path';
import { isFile } from '../../core/fs-atomic.js';
import type { InstallContext } from '../../core/context.js';

/**
 * MCP server configuration discovery, read-only.
 *
 * Reports which config files exist so `doctor` can point at them; it does not
 * parse every server's schema, because that would mean VERITY MIND owning other
 * people's configurations - exactly what this product forbids.
 */

export type McpDiscovery = {
  files: string[];
  projectConfig: string | null;
  globalConfig: string | null;
};

export async function discoverMcp(ctx: InstallContext): Promise<McpDiscovery> {
  const candidates = [
    { role: 'project' as const, file: path.join(ctx.projectRoot, '.cursor', 'mcp.json') },
    { role: 'project' as const, file: path.join(ctx.projectRoot, '.mcp.json') },
    { role: 'global' as const, file: path.join(ctx.home, '.cursor', 'mcp.json') },
  ];

  const files: string[] = [];
  let projectConfig: string | null = null;
  let globalConfig: string | null = null;

  for (const candidate of candidates) {
    if (await isFile(candidate.file)) {
      files.push(candidate.file);
      if (candidate.role === 'project') projectConfig = candidate.file;
      else globalConfig = candidate.file;
    }
  }

  return { files, projectConfig, globalConfig };
}
