import fs from 'fs';
import path from 'path';
import os from 'os';

export type Mode = 'desk' | 'away';

interface ModeState {
  mode: Mode;
  lastUpdated: string;
}

const MODE_FILE = path.join(os.homedir(), '.agentwatch', 'mode.json');

let currentMode: Mode = 'away';

function load(): void {
  try {
    if (fs.existsSync(MODE_FILE)) {
      const data = fs.readFileSync(MODE_FILE, 'utf-8');
      const state = JSON.parse(data) as ModeState;
      if (state.mode === 'desk' || state.mode === 'away') {
        currentMode = state.mode;
      }
    }
  } catch (error) {
    console.error('[Mode] Failed to load mode file:', error);
  }
}

function save(): void {
  try {
    const dir = path.dirname(MODE_FILE);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    const state: ModeState = {
      mode: currentMode,
      lastUpdated: new Date().toISOString(),
    };
    fs.writeFileSync(MODE_FILE, JSON.stringify(state, null, 2));
  } catch (error) {
    console.error('[Mode] Failed to save mode file:', error);
  }
}

export function getMode(): Mode {
  return currentMode;
}

export function setMode(mode: Mode): void {
  if (currentMode === mode) {
    return;
  }
  const oldMode = currentMode;
  currentMode = mode;
  save();
  console.log(`[Mode] Changed: ${oldMode} -> ${mode}`);
}

export function isAwayMode(): boolean {
  return currentMode === 'away';
}

export function isDeskMode(): boolean {
  return currentMode === 'desk';
}

load();
