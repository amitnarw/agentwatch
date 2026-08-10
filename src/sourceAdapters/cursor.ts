import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { SourceAdapter } from '../core/types.js';
import { parseJSONC } from './jsonc.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

interface CursorHook {
  type: string;
  command: string;
}

interface CursorHooksConfig {
  hooks?: Record<string, CursorHook[]>;
}

const AGENTWATCH_HOOK_MARKER = 'agentwatch';

// Cursor hook events we register. Gating events block; informational events pass through.
const CURSOR_EVENTS = [
  'beforeShellExecution',
  'beforeMCPExecution',
  'beforeReadFile',
  'afterFileEdit',
  'preToolUse',
  'postToolUse',
];

function hookCommand(): string {
  const distDir = path.dirname(__dirname);
  const pkgRoot = path.dirname(distDir);
  const hookPath = path.join(pkgRoot, 'templates', 'hooks', 'cursor.js');
  return `node ${JSON.stringify(hookPath)}`;
}

function hooksPath(targetPath: string): string {
  return path.join(targetPath, '.cursor', 'hooks.json');
}

function readHooks(filePath: string): CursorHooksConfig {
  try {
    if (fs.existsSync(filePath)) {
      const raw = fs.readFileSync(filePath, 'utf-8');
      return parseJSONC<CursorHooksConfig>(raw);
    }
  } catch (error) {
    console.error(`[Cursor] Failed to read hooks: ${error}`);
  }
  return {};
}

function writeHooks(filePath: string, config: CursorHooksConfig): void {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  fs.writeFileSync(filePath, JSON.stringify(config, null, 2) + '\n');
}

async function detect(): Promise<boolean> {
  const home = process.env.HOME || process.env.USERPROFILE || '';
  if (fs.existsSync(path.join(home, '.cursor'))) {
    return true;
  }
  try {
    const { execSync } = await import('child_process');
    execSync('cursor --version', { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

async function install(targetPath: string): Promise<void> {
  const filePath = hooksPath(targetPath);
  const config = readHooks(filePath);

  const hooks = config.hooks ?? {};

  for (const event of CURSOR_EVENTS) {
    const existing = hooks[event] ?? [];
    const filtered = existing.filter(
      (h) => !h.command.includes(AGENTWATCH_HOOK_MARKER)
    );
    filtered.push({ type: 'command', command: hookCommand() });
    hooks[event] = filtered;
  }

  config.hooks = hooks;
  writeHooks(filePath, config);
  console.log(`[Cursor] Installed hooks in ${filePath}`);
}

async function uninstall(targetPath: string): Promise<void> {
  const filePath = hooksPath(targetPath);
  if (!fs.existsSync(filePath)) {
    return;
  }
  const config = readHooks(filePath);
  const hooks = config.hooks ?? {};

  for (const event of CURSOR_EVENTS) {
    const existing = hooks[event] ?? [];
    const filtered = existing.filter(
      (h) => !h.command.includes(AGENTWATCH_HOOK_MARKER)
    );
    if (filtered.length === 0) {
      delete hooks[event];
    } else {
      hooks[event] = filtered;
    }
  }

  if (Object.keys(hooks).length === 0) {
    delete config.hooks;
  } else {
    config.hooks = hooks;
  }

  writeHooks(filePath, config);
  console.log(`[Cursor] Removed agentwatch hooks from ${filePath}`);
}

export const cursorAdapter: SourceAdapter = {
  id: 'cursor',
  detect,
  install,
  uninstall,
};
