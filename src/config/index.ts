import fs from 'fs';
import path from 'path';
import os from 'os';

export interface AgentwatchConfig {
  daemonPort: number;
  telegram?: {
    botToken: string;
    chatId: string;
  };
  surfaces: string[];
  sources: string[];
}

const CONFIG_DIR = path.join(os.homedir(), '.agentwatch');
const CONFIG_FILE = path.join(CONFIG_DIR, 'config.json');

const DEFAULT_CONFIG: AgentwatchConfig = {
  daemonPort: 7842,
  surfaces: ['telegram'],
  sources: [],
};

export function getConfigDir(): string {
  return CONFIG_DIR;
}

export function getConfigFile(): string {
  return CONFIG_FILE;
}

export function loadConfig(): AgentwatchConfig {
  try {
    if (fs.existsSync(CONFIG_FILE)) {
      const data = fs.readFileSync(CONFIG_FILE, 'utf-8');
      const parsed = JSON.parse(data) as Partial<AgentwatchConfig>;
      return {
        ...DEFAULT_CONFIG,
        ...parsed,
      };
    }
  } catch (error) {
    console.error('[Config] Failed to load config file:', error);
  }
  return { ...DEFAULT_CONFIG };
}

export function saveConfig(config: AgentwatchConfig): void {
  try {
    if (!fs.existsSync(CONFIG_DIR)) {
      fs.mkdirSync(CONFIG_DIR, { recursive: true });
    }
    fs.writeFileSync(CONFIG_FILE, JSON.stringify(config, null, 2));
  } catch (error) {
    console.error('[Config] Failed to save config file:', error);
  }
}

export function getDaemonPort(): number {
  return loadConfig().daemonPort;
}
