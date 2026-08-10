#!/usr/bin/env node

import { Command } from 'commander';
import { startDaemon } from './daemon/server.js';
import { loadConfig } from './config/index.js';
import { detectInstalled, getAdapter, getAdapters } from './sourceAdapters/registry.js';
import { runInit } from './cli/init.js';

const program = new Command();

program
  .name('agentwatch')
  .description('Watch your AI agents. Approve their actions. From anywhere.')
  .version('0.1.0');

program
  .command('init')
  .description('Run the interactive setup wizard')
  .action(async () => {
    await runInit();
  });

program
  .command('start')
  .description('Start the agentwatch daemon')
  .action(async () => {
    const config = loadConfig();
    console.log(`[agentwatch] Starting daemon on port ${config.daemonPort}...`);
    await startDaemon();
    console.log('[agentwatch] Daemon running. Press Ctrl+C to stop.');
  });

program
  .command('status')
  .description('Show agentwatch status')
  .action(() => {
    const config = loadConfig();
    console.log(`[agentwatch] Daemon port: ${config.daemonPort}`);
    console.log(`[agentwatch] Surfaces: ${config.surfaces.join(', ') || 'none'}`);
    console.log(`[agentwatch] Sources: ${config.sources.join(', ') || 'none'}`);
  });

program
  .command('install')
  .description('Install agentwatch hooks into the current project')
  .option('-s, --source <source>', 'Only install for a specific source (claude-code, cursor, opencode)')
  .action(async (opts: { source?: string }) => {
    const cwd = process.cwd();

    let targets;
    if (opts.source) {
      const adapter = getAdapter(opts.source);
      if (!adapter) {
        console.log(`[agentwatch] Unknown source: ${opts.source}. Supported: claude-code, cursor, opencode`);
        return;
      }
      targets = [adapter];
    } else {
      const installed = await detectInstalled();
      if (installed.length === 0) {
        console.log('[agentwatch] No supported AI tools detected on this machine.');
        console.log('[agentwatch] Supported: Claude Code, Cursor, OpenCode');
        return;
      }
      targets = installed;
    }

    for (const adapter of targets) {
      await adapter.install(cwd);
    }

    const config = loadConfig();
    const newSources = Array.from(new Set([...config.sources, ...targets.map((a) => a.id)]));
    config.sources = newSources;
    const { saveConfig } = await import('./config/index.js');
    saveConfig(config);

    console.log('[agentwatch] Install complete.');
  });

program
  .command('uninstall')
  .description('Remove agentwatch hooks from the current project')
  .option('-s, --source <source>', 'Only uninstall for a specific source')
  .action(async (opts: { source?: string }) => {
    const cwd = process.cwd();

    let targets;
    if (opts.source) {
      const adapter = getAdapter(opts.source);
      if (!adapter) {
        console.log(`[agentwatch] Unknown source: ${opts.source}. Supported: claude-code, cursor, opencode`);
        return;
      }
      targets = [adapter];
    } else {
      targets = getAdapters();
    }

    for (const adapter of targets) {
      await adapter.uninstall(cwd);
    }
    console.log('[agentwatch] Uninstall complete.');
  });

program.parse(process.argv);
