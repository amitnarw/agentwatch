import { input, confirm } from '@inquirer/prompts';
import { loadConfig, saveConfig, getConfigDir } from '../config/index.js';

async function verifyBotToken(token: string): Promise<boolean> {
  try {
    const response = await fetch(`https://api.telegram.org/bot${token}/getMe`);
    const data = (await response.json()) as { ok: boolean; result?: { username?: string } };
    if (data.ok) {
      console.log(`[init] Connected to @${data.result?.username ?? 'bot'}`);
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

async function detectChatId(token: string): Promise<string | null> {
  // Send a test message to the bot, then poll getUpdates for the chat id.
  try {
    const response = await fetch(`https://api.telegram.org/bot${token}/getUpdates?timeout=1`);
    const data = (await response.json()) as {
      ok: boolean;
      result?: Array<{ message?: { chat?: { id: number } } }>;
    };
    if (data.ok && data.result && data.result.length > 0) {
      const chat = data.result[0].message?.chat;
      if (chat) {
        return String(chat.id);
      }
    }
  } catch {
    // ignore
  }
  return null;
}

export async function runInit(): Promise<void> {
  console.log('[init] agentwatch setup wizard');
  console.log('[init] Config will be stored in ' + getConfigDir());
  console.log('');

  const config = loadConfig();

  // Telegram bot token
  const botToken = await input({
    message: 'Telegram bot token (from @BotFather):',
    default: config.telegram?.botToken ?? '',
    validate: (value) => (value.trim() ? true : 'Bot token is required'),
  });

  const tokenValid = await verifyBotToken(botToken.trim());
  if (!tokenValid) {
    console.error('[init] Invalid bot token. Please check it and try again.');
    return;
  }

  // Chat ID — try to auto-detect first
  let chatId = config.telegram?.chatId ?? '';
  if (!chatId) {
    const detected = await detectChatId(botToken.trim());
    if (detected) {
      chatId = detected;
      console.log(`[init] Detected chat ID: ${chatId}`);
    }
  }

  if (!chatId) {
    chatId = await input({
      message: 'Telegram chat ID (send /start to the bot, then paste your chat ID):',
      validate: (value) => (value.trim() ? true : 'Chat ID is required'),
    });
  }

  // Surfaces
  const useTelegram = await confirm({
    message: 'Enable Telegram surface?',
    default: true,
  });

  const surfaces = useTelegram ? ['telegram'] : [];

  const newConfig = {
    ...config,
    telegram: {
      botToken: botToken.trim(),
      chatId: chatId.trim(),
    },
    surfaces,
  };

  saveConfig(newConfig);
  console.log('');
  console.log('[init] Configuration saved.');
  console.log('[init] Next steps:');
  console.log('  1. Run `agentwatch install` in each project you want to guard');
  console.log('  2. Run `agentwatch start` to launch the daemon');
}
