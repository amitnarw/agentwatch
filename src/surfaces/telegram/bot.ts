import { InlineKeyboard } from './keyboards.js';
import { resolveApproval } from '../../core/queue.js';
import { ApprovalDecision } from '../../core/types.js';

let token = '';
let offset = 0;
let running = false;
let pollInterval: ReturnType<typeof setInterval> | null = null;
let lastSentTime = 0;
const MESSAGE_RATE_LIMIT = 1000;
let consecutiveErrors = 0;
const MAX_CONSECUTIVE_ERRORS = 5;
const BASE_BACKOFF_MS = 2000;
const MAX_BACKOFF_MS = 60000;

interface TelegramMessage {
  message_id: number;
  chat: { id: number };
}

interface TelegramUpdate {
  update_id: number;
  message?: {
    message_id: number;
    chat: { id: number };
    text?: string;
    reply_to_message_id?: number;
  };
  callback_query?: {
    id: string;
    message?: { message_id: number; chat: { id: number } };
    data?: string;
  };
}

interface TelegramGetUpdatesResponse {
  ok: boolean;
  result?: TelegramUpdate[];
  description?: string;
}

interface TelegramSendResponse {
  ok: boolean;
  result?: TelegramMessage;
  description?: string;
}

interface EditMessageResult {
  ok: boolean;
  result?: TelegramMessage;
  description?: string;
  error_code?: number;
  parameters?: { retry_after?: number };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function setToken(newToken: string): void {
  token = newToken;
}

export async function startBot(): Promise<void> {
  if (!token || token === 'placeholder_token') {
    console.log('[Telegram] Bot token not configured, skipping bot start');
    return;
  }
  await setMyCommands();
  running = true;
  console.log('[Telegram] Bot started');
  poll();
}

export function stopBot(): void {
  running = false;
  if (pollInterval) {
    clearInterval(pollInterval);
    pollInterval = null;
  }
  console.log('[Telegram] Bot stopped');
}

async function poll(): Promise<void> {
  while (running) {
    try {
      await fetchUpdates();
      consecutiveErrors = 0;
    } catch (error) {
      consecutiveErrors++;
      const errorMsg = error instanceof Error ? error.message : String(error);
      console.error(`[Telegram] Poll error (${consecutiveErrors}): ${errorMsg}`);
      if (consecutiveErrors >= MAX_CONSECUTIVE_ERRORS) {
        const backoffMs = Math.min(
          BASE_BACKOFF_MS * Math.pow(2, consecutiveErrors - 1),
          MAX_BACKOFF_MS
        );
        await sleep(backoffMs);
      } else {
        await sleep(5000);
      }
    }
  }
}

async function fetchUpdates(): Promise<void> {
  const url = `https://api.telegram.org/bot${token}/getUpdates?offset=${offset}&timeout=1`;
  const response = await fetch(url);
  const data = (await response.json()) as TelegramGetUpdatesResponse;

  if (!data.ok) {
    handleTelegramAPIError(data.description);
    return;
  }

  if (!data.result || data.result.length === 0) {
    return;
  }

  for (const update of data.result) {
    await processUpdate(update);
    offset = update.update_id + 1;
  }
}

function handleTelegramAPIError(description?: string): void {
  if (!description) return;
  if (
    description.includes('bot was blocked by user') ||
    description.includes('Forbidden: bot was blocked by the user')
  ) {
    console.warn('[Telegram] Bot was blocked by user. Consider /start to re-enable.');
    return;
  }
  if (description.includes('Too many requests') || description.includes('rate limit')) {
    console.warn('[Telegram] Rate limited by Telegram API. Backing off...');
    sleep(60000);
    return;
  }
  if (description.includes('Unauthorized') || description.includes('invalid token')) {
    console.error('[Telegram] Invalid bot token. Please check TELEGRAM_BOT_TOKEN.');
    stopBot();
    return;
  }
  console.error(`[Telegram] API error: ${description}`);
}

async function processUpdate(update: TelegramUpdate): Promise<void> {
  try {
    if (update.callback_query) {
      const { id, data, message } = update.callback_query;
      if (data && message) {
        await answerCallback(id);
        const callbackParts = data.split(':');
        const action = callbackParts[0];
        const requestId = callbackParts.slice(1).join(':');
        await handleCallback(action, requestId, message.chat.id);
      }
    }

    if (update.message) {
      const { chat, text } = update.message;
      if (text && text.startsWith('/')) {
        await handleCommand(text, chat.id);
      }
    }
  } catch (error) {
    console.error('[Telegram] Error processing update:', error);
  }
}

async function handleCallback(
  action: string,
  requestId: string,
  chatId: number
): Promise<void> {
  switch (action) {
    case 'approve':
      resolveApproval(requestId, { decision: 'approve' });
      await sendMessage(chatId, '✅ Approved');
      break;
    case 'reject':
      resolveApproval(requestId, { decision: 'reject', reason: 'rejected by user' });
      await sendMessage(chatId, '❌ Rejected');
      break;
    case 'custom':
      await sendMessage(chatId, '✏️ Custom feedback is not yet implemented.');
      break;
    case 'cmd':
      await handleCommand(`/${requestId}`, chatId);
      break;
    default:
      console.warn(`[Telegram] Unknown callback action: ${action}`);
  }
}

async function handleCommand(command: string, chatId: number): Promise<void> {
  const parts = command.split(' ');
  const cmd = parts[0]?.toLowerCase();
  switch (cmd) {
    case '/start':
      await sendMessage(chatId, 'Welcome to agentwatch! Use the buttons below.');
      break;
    case '/away':
      await sendMessage(chatId, 'Switched to AWAY mode. Tool calls will require approval.');
      break;
    case '/desk':
      await sendMessage(chatId, 'Switched to DESK mode. All requests pass through.');
      break;
    case '/status':
      await sendMessage(chatId, 'agentwatch is running.');
      break;
    case '/clear':
      await sendMessage(chatId, 'Cleared.');
      break;
    default:
      break;
  }
}

async function answerCallback(queryId: string): Promise<void> {
  try {
    const url = `https://api.telegram.org/bot${token}/answerCallbackQuery?callback_query_id=${queryId}`;
    await fetch(url);
  } catch (error) {
    console.error('[Telegram] answerCallbackQuery error:', error);
  }
}

export async function sendMessage(
  chatId: number,
  text: string,
  replyMarkup?: InlineKeyboard
): Promise<boolean> {
  try {
    await doSendMessage(chatId, text, replyMarkup);
    return true;
  } catch (error) {
    console.error('[Telegram] sendMessage error:', error);
    return false;
  }
}

async function doSendMessage(
  chatId: number,
  text: string,
  replyMarkup?: InlineKeyboard
): Promise<TelegramMessage | null> {
  const now = Date.now();
  const timeSinceLast = now - lastSentTime;
  if (timeSinceLast < MESSAGE_RATE_LIMIT) {
    await sleep(MESSAGE_RATE_LIMIT - timeSinceLast);
  }

  const url = `https://api.telegram.org/bot${token}/sendMessage`;
  const bodyObj: Record<string, unknown> = {
    chat_id: chatId,
    text,
    parse_mode: 'Markdown',
  };
  if (replyMarkup) {
    bodyObj.reply_markup = replyMarkup;
  }

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(bodyObj),
  });
  const data = (await response.json()) as TelegramSendResponse;

  if (!data.ok) {
    handleTelegramAPIError(data.description);
    console.warn(`[Telegram] sendMessage failed: ${data.description}`);
    return null;
  }

  lastSentTime = Date.now();
  return data.result ?? null;
}

async function setMyCommands(): Promise<void> {
  const url = `https://api.telegram.org/bot${token}/setMyCommands`;
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        commands: [
          { command: 'start', description: 'Show welcome message' },
          { command: 'away', description: 'Turn on approval mode' },
          { command: 'desk', description: 'Turn off approval mode' },
          { command: 'status', description: 'Show status' },
          { command: 'clear', description: 'Clear state' },
        ],
      }),
    });
    const data = (await response.json()) as { ok: boolean };
    if (!data.ok) {
      console.warn('[Telegram] setMyCommands failed');
    }
  } catch (error) {
    console.warn('[Telegram] setMyCommands error:', error);
  }
}

export async function editMessage(
  chatId: number,
  messageId: number,
  text: string,
  replyMarkup?: InlineKeyboard
): Promise<boolean> {
  const url = `https://api.telegram.org/bot${token}/editMessageText`;
  try {
    const bodyObj: Record<string, unknown> = {
      chat_id: chatId,
      message_id: messageId,
      text,
      parse_mode: 'Markdown',
    };
    if (replyMarkup) {
      bodyObj.reply_markup = replyMarkup;
    }
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(bodyObj),
    });
    const data = (await response.json()) as EditMessageResult;
    if (!data.ok) {
      if (data.error_code === 429) {
        const retryAfter = data.parameters?.retry_after ?? 5;
        await sleep(retryAfter * 1000);
        return editMessage(chatId, messageId, text, replyMarkup);
      }
      console.warn(`[Telegram] editMessage failed: ${data.description}`);
      return false;
    }
    return true;
  } catch (error) {
    console.error('[Telegram] editMessage error:', error);
    return false;
  }
}
