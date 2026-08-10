import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { SourceAdapter } from '../core/types.js';
import { parseJSONC } from './jsonc.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

interface HookEntry {
  matcher: string;
  hooks: Array<{ type: string; command: string }>;
}

interface ClaudeSettings {
  hooks?: {
    PermissionRequest?: HookEntry[];
  };
}

const AGENTWATCH_HOOK_MARKER = 'agentwatch';

function hookCommand(): string {
  // Resolve the hook script path relative to this package's templates dir.
  // When installed globally, __dirname is <prefix>/lib/node_modules/agentwatch/dist/sourceAdapters
  const distDir = path.dirname(__dirname);
  const pkgRoot = path.dirname(distDir);
  const hookPath = path.join(pkgRoot, 'templates', 'hooks', 'claude-code.js');
  return `node ${JSON.stringify(hookPath)}`;
}

function settingsPath(targetPath: string): string {
  return path.join(targetPath, '.claude', 'settings.json');
}

function readSettings(filePath: string): ClaudeSettings {
  try {
    if (fs.existsSync(filePath)) {
      const raw = fs.readFileSync(filePath, 'utf-8');
      return parseJSONC<ClaudeSettings>(raw);
    }
  } catch (error) {
    console.error(`[ClaudeCode] Failed to read settings: ${error}`);
  }
  return {};
}

function writeSettings(filePath: string, settings: ClaudeSettings): void {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  fs.writeFileSync(filePath, JSON.stringify(settings, null, 2) + '\n');
}

async function detect(): Promise<boolean> {
  // Claude Code is installed if the CLI is on PATH, or ~/.claude exists.
  const home = process.env.HOME || process.env.USERPROFILE || '';
  if (fs.existsSync(path.join(home, '.claude'))) {
    return true;
  }
  try {
    const { execSync } = await import('child_process');
    execSync('claude --version', { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

async function install(targetPath: string): Promise<void> {
  const filePath = settingsPath(targetPath);
  const settings = readSettings(filePath);

  const existing = settings.hooks?.PermissionRequest ?? [];
  // Remove any existing agentwatch hook entries to avoid duplicates
  const filtered = existing.filter(
    (entry) => !entry.hooks.some((h) => h.command.includes(AGENTWATCH_HOOK_MARKER))
  );

  filtered.push({
    matcher: '*',
    hooks: [{ type: 'command', command: hookCommand() }],
  });

  settings.hooks = {
    ...settings.hooks,
    PermissionRequest: filtered,
  };

  writeSettings(filePath, settings);
  console.log(`[ClaudeCode] Installed PermissionRequest hook in ${filePath}`);
}

async function uninstall(targetPath: string): Promise<void> {
  const filePath = settingsPath(targetPath);
  if (!fs.existsSync(filePath)) {
    return;
  }
  const settings = readSettings(filePath);
  const existing = settings.hooks?.PermissionRequest ?? [];
  const filtered = existing.filter(
    (entry) => !entry.hooks.some((h) => h.command.includes(AGENTWATCH_HOOK_MARKER))
  );

  if (filtered.length === 0) {
    delete settings.hooks?.PermissionRequest;
  } else {
    settings.hooks = { ...settings.hooks, PermissionRequest: filtered };
  }

  // If hooks is now empty, remove it entirely
  if (settings.hooks && Object.keys(settings.hooks).length === 0) {
    delete settings.hooks;
  }

  writeSettings(filePath, settings);
  console.log(`[ClaudeCode] Removed agentwatch hook from ${filePath}`);
}

export const claudeCodeAdapter: SourceAdapter = {
  id: 'claude-code',
  detect,
  install,
  uninstall,
};
