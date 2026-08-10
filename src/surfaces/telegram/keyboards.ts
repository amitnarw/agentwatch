export interface InlineKeyboardButton {
  text: string;
  callback_data: string;
}

export interface InlineKeyboard {
  inline_keyboard: InlineKeyboardButton[][];
}

export function buildApprovalKeyboard(requestId: string): InlineKeyboard {
  return {
    inline_keyboard: [
      [
        { text: '✅ Accept', callback_data: `approve:${requestId}` },
        { text: '❌ Reject', callback_data: `reject:${requestId}` },
      ],
      [{ text: '✏️ Custom', callback_data: `custom:${requestId}` }],
    ],
  };
}

export function buildCommandKeyboard(): InlineKeyboard {
  return {
    inline_keyboard: [
      [
        { text: 'Status', callback_data: 'cmd:status' },
        { text: 'Away', callback_data: 'cmd:away' },
        { text: 'Desk', callback_data: 'cmd:desk' },
      ],
      [{ text: 'Clear', callback_data: 'cmd:clear' }],
    ],
  };
}

export function escapeMarkdown(text: string): string {
  const specialChars = /([_*[`~>#+\-=|{}.!\\()\[\]])/g;
  return text.replace(specialChars, '\\$&');
}

export function formatApprovalMessage(
  toolName: string,
  toolInput: unknown,
  requestId: string
): { text: string; reply_markup: InlineKeyboard } {
  const escapedTool = escapeMarkdown(toolName);
  const inputStr = typeof toolInput === 'string'
    ? toolInput
    : JSON.stringify(toolInput, null, 2);
  const escapedInput = escapeMarkdown(inputStr.substring(0, 500));

  let text = `*Tool Call Requested*\n\n`;
  text += `Tool: \`${escapedTool}\`\n\n`;
  text += `Input:\n\`\`\`\n${escapedInput}\n\`\`\`\n`;

  return {
    text,
    reply_markup: buildApprovalKeyboard(requestId),
  };
}
