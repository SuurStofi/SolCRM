import 'server-only';

import { SafeError, registerSecret } from '../binance/redact';
import type { TelegramUpdate } from './protocol';

/**
 * Official Telegram Bot API, only the three methods this app needs.
 *
 * The token is part of the URL path, so the URL never goes into an error
 * message, and the token is registered with the scrubber as a backstop.
 */

const TIMEOUT_MS = 10_000;

export function botToken(): string | null {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  if (!token) return null;
  registerSecret(token);
  return token;
}

async function call<T>(method: string, body?: Record<string, unknown>): Promise<T> {
  const token = botToken();
  if (!token) throw new SafeError('Telegram is not set up on this server.', { status: 409 });

  let response: Response;
  try {
    response = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body ?? {}),
      cache: 'no-store',
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    throw new SafeError('Could not reach Telegram. Try again in a moment.');
  }

  const answer = (await response.json().catch(() => null)) as
    | { ok: true; result: T }
    | { ok: false; error_code?: number; description?: string }
    | null;

  if (!answer?.ok) {
    throw new SafeError(
      `Telegram refused ${method}: ${answer?.description ?? `HTTP ${response.status}`}`,
      // 403 is "the user blocked the bot", which callers handle differently.
      { status: answer?.error_code === 403 ? 403 : 502 },
    );
  }
  return answer.result;
}

let cachedUsername: { token: string; username: string } | null = null;

export async function getBotUsername(): Promise<string> {
  const token = botToken();
  if (token && cachedUsername?.token === token) return cachedUsername.username;

  const me = await call<{ username: string }>('getMe');
  cachedUsername = { token: token as string, username: me.username };
  return me.username;
}

/** Passing `offset` also confirms every earlier update, so it is not resent. */
export function getUpdates(offset?: number): Promise<TelegramUpdate[]> {
  return call<TelegramUpdate[]>('getUpdates', {
    offset,
    limit: 100,
    timeout: 0,
    allowed_updates: ['message'],
  });
}

export async function sendMessage(chatId: string, text: string): Promise<void> {
  await call('sendMessage', {
    chat_id: chatId,
    text,
    link_preview_options: { is_disabled: true },
  });
}
