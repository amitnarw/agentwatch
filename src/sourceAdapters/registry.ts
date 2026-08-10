import { SourceAdapter } from '../core/types.js';
import { claudeCodeAdapter } from './claudeCode.js';
import { cursorAdapter } from './cursor.js';
import { opencodeAdapter } from './opencode.js';

const adapters: Map<string, SourceAdapter> = new Map();

export function registerAdapter(adapter: SourceAdapter): void {
  adapters.set(adapter.id, adapter);
}

export function getAdapter(id: string): SourceAdapter | null {
  return adapters.get(id) ?? null;
}

export function getAdapters(): SourceAdapter[] {
  return Array.from(adapters.values());
}

export async function detectInstalled(): Promise<SourceAdapter[]> {
  const installed: SourceAdapter[] = [];
  for (const adapter of adapters.values()) {
    if (await adapter.detect()) {
      installed.push(adapter);
    }
  }
  return installed;
}

registerAdapter(claudeCodeAdapter);
registerAdapter(cursorAdapter);
registerAdapter(opencodeAdapter);
