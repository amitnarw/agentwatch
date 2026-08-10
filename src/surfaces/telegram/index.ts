import { Surface, ApprovalRequest, ApprovalDecision } from '../../core/types.js';
import { enqueueApproval, generateRequestId } from '../../core/queue.js';
import { formatApprovalMessage } from './keyboards.js';
import { startBot, stopBot, sendMessage, setToken } from './bot.js';
import { loadConfig } from '../../config/index.js';

let chatId: number | null = null;

function getChatId(): number | null {
  if (chatId !== null) {
    return chatId;
  }
  const config = loadConfig();
  if (config.telegram?.chatId) {
    chatId = parseInt(config.telegram.chatId, 10);
    return chatId;
  }
  return null;
}

async function start(): Promise<void> {
  const config = loadConfig();
  if (config.telegram?.botToken) {
    setToken(config.telegram.botToken);
  }
  await startBot();
}

async function stop(): Promise<void> {
  stopBot();
}

async function present(req: ApprovalRequest): Promise<ApprovalDecision> {
  const targetChatId = getChatId();
  if (targetChatId === null) {
    console.error('[Telegram] No chat ID configured. Run `agentwatch init` first.');
    return { decision: 'reject', reason: 'no chat id configured' };
  }

  const requestId = req.requestId ?? generateRequestId();
  const { text, reply_markup } = formatApprovalMessage(
    req.toolName,
    req.toolInput,
    requestId
  );

  const decisionPromise = enqueueApproval({ ...req, requestId });
  await sendMessage(targetChatId, text, reply_markup);
  return decisionPromise;
}

export const telegramSurface: Surface = {
  id: 'telegram',
  start,
  stop,
  present,
};
