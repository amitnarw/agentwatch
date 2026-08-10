import fs from 'fs';
import path from 'path';
import { SourceAdapter } from '../core/types.js';
import { parseJSONC } from './jsonc.js';

interface OpenCodeConfig {
  $schema?: string;
  permission?: Record<string, unknown>;
}

// OpenCode has NO native hook mechanism (unlike Claude Code / Cursor).
// The best we can do is configure it to "ask" for dangerous tools, so the
// user is prompted in OpenCode's own TUI. Telegram routing is not possible
// for OpenCode without a CLI wrapper (out of scope for v0.1.0).
//
// These tools default to "ask" so every dangerous action requires approval.
const ASK_TOOLS: Record<string, string> = {
  bash: 'ask',
  edit: 'ask',
  task: 'ask',
  webfetch: 'ask',
  websearch: 'ask',
  external_directory: 'ask',
  doom_loop: 'ask',
};

function configPath(targetPath: string): string {
  return path.join(targetPath, 'opencode.json');
}

function readConfig(filePath: string): OpenCodeConfig {
  try {
    if (fs.existsSync(filePath)) {
      const raw = fs.readFileSync(filePath, 'utf-8');
      return parseJSONC<OpenCodeConfig>(raw);
    }
  } catch (error) {
    console.error(`[OpenCode] Failed to read config: ${error}`);
  }
  return {};
}

function writeConfig(filePath: string, config: OpenCodeConfig): void {
  fs.writeFileSync(filePath, JSON.stringify(config, null, 2) + '\n');
}

async function detect(): Promise<boolean> {
  try {
    const { execSync } = await import('child_process');
    execSync('opencode --version', { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

async function install(targetPath: string): Promise<void> {
  const filePath = configPath(targetPath);
  const config = readConfig(filePath);

  const permission = config.permission ?? {};

  // Only set "ask" for tools we haven't already configured.
  // We never override an explicit user setting.
  for (const [tool, value] of Object.entries(ASK_TOOLS)) {
    if (permission[tool] === undefined) {
      permission[tool] = value;
    }
  }

  config.permission = permission;
  writeConfig(filePath, config);
  console.log(`[OpenCode] Configured "ask" permissions in ${filePath}`);
  console.log('[OpenCode] Note: OpenCode has no hook mechanism. Approvals happen in its own TUI, not Telegram.');
}

async function uninstall(targetPath: string): Promise<void> {
  const filePath = configPath(targetPath);
  if (!fs.existsSync(filePath)) {
    return;
  }
  const config = readConfig(filePath);
  const permission = config.permission ?? {};

  // Remove only the tools we added (those matching ASK_TOOLS defaults).
  for (const tool of Object.keys(ASK_TOOLS)) {
    if (permission[tool] === 'ask') {
      delete permission[tool];
    }
  }

  if (Object.keys(permission).length === 0) {
    delete config.permission;
  } else {
    config.permission = permission;
  }

  writeConfig(filePath, config);
  console.log(`[OpenCode] Removed agentwatch permissions from ${filePath}`);
}

export const opencodeAdapter: SourceAdapter = {
  id: 'opencode',
  detect,
  install,
  uninstall,
};
