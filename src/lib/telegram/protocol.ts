/**
 * The pure half of the Telegram channel: what a message says and how a link
 * code is recognised. No imports, so the tests exercise this file itself.
 */

/** Telegram refuses a longer sendMessage text. */
export const MAX_MESSAGE_LENGTH = 4096;

export interface TelegramUpdate {
  update_id: number;
  message?: {
    text?: string;
    chat: { id: number; type: string; username?: string; first_name?: string };
  };
}

export interface StartCommand {
  code: string;
  chatId: string;
  /** What to show in the app, so the user can see which chat got linked. */
  chatName: string | null;
}

/**
 * Plain text, deliberately: venue and payment-method names come from third
 * parties, and with no parse_mode none of them can inject markup or a
 * disguised link. Only an absolute web link is appended -- an in-app path
 * means nothing inside Telegram.
 */
export function formatMessage(input: { title: string; body: string; link?: string }): string {
  const link = input.link && /^https?:\/\//i.test(input.link) ? `\n\n${input.link}` : '';
  const text = `${input.title}\n${input.body}`;
  const room = MAX_MESSAGE_LENGTH - link.length;
  return (text.length > room ? `${text.slice(0, room - 1)}…` : text) + link;
}

/**
 * `/start <code>` from a private chat, which is what the t.me deep link sends.
 * Groups are ignored: balances and trades should not land in a shared chat.
 */
export function parseStart(update: TelegramUpdate): StartCommand | null {
  const message = update.message;
  if (!message?.text || message.chat.type !== 'private') return null;

  const match = /^\/start(?:@\w+)?\s+([A-Za-z0-9_-]{16,64})\s*$/.exec(message.text);
  if (!match) return null;

  const { id, username, first_name: firstName } = message.chat;
  return {
    code: match[1],
    chatId: String(id),
    chatName: username ? `@${username}` : (firstName ?? null),
  };
}
