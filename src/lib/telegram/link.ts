import 'server-only';

import crypto from 'node:crypto';
import { prisma } from '../db';
import { SafeError, redact, safeLog } from '../binance/redact';
import { botToken, getBotUsername, getUpdates, sendMessage } from './client';
import { parseStart } from './protocol';

/**
 * Connecting an account to a Telegram chat.
 *
 * The app issues a one-time code inside a t.me link. Pressing Start in
 * Telegram sends that code to the bot, which proves the chat belongs to
 * whoever is signed in here. Nobody types a chat id, so nobody can point
 * their alerts at a stranger.
 *
 * Updates are read with getUpdates when the user asks, not through a webhook:
 * that needs no public URL and no second timer. It does mean the bot must be
 * dedicated to this deployment.
 */

const CODE_TTL_MS = 10 * 60 * 1000;
/** Upper bound on one sync, so a flooded bot cannot hold a request open. */
const MAX_PAGES = 10;

function hashCode(code: string): string {
  return crypto.createHash('sha256').update(code).digest('hex');
}

export interface TelegramStatus {
  /** Whether this server has a bot token at all. */
  configured: boolean;
  linked: boolean;
  chatName: string | null;
  /** A code was issued and has not been used or expired. */
  pending: boolean;
  lastError: string | null;
}

export async function telegramStatus(userId: string): Promise<TelegramStatus> {
  const row = await prisma.telegramLink.findUnique({ where: { userId } });
  return {
    configured: botToken() !== null,
    linked: Boolean(row?.chatId),
    chatName: row?.chatName ?? null,
    pending: Boolean(row?.codeExpiresAt && row.codeExpiresAt > new Date()),
    lastError: row?.lastError ?? null,
  };
}

/** Issue a code and the link that carries it. An existing chat stays linked. */
export async function startLink(userId: string): Promise<{ url: string }> {
  const username = await getBotUsername();
  const code = crypto.randomBytes(18).toString('base64url');
  const data = { codeHash: hashCode(code), codeExpiresAt: new Date(Date.now() + CODE_TTL_MS) };

  await prisma.telegramLink.upsert({
    where: { userId },
    create: { userId, ...data },
    update: data,
  });

  return { url: `https://t.me/${username}?start=${code}` };
}

/**
 * Read what the bot has received and bind every code that matches -- for any
 * account, because confirming an update removes it for all of them.
 */
async function syncUpdates(): Promise<void> {
  let offset: number | undefined;

  for (let page = 0; page < MAX_PAGES; page++) {
    const updates = await getUpdates(offset);
    if (updates.length === 0) return;

    for (const update of updates) {
      const start = parseStart(update);
      if (!start) continue;

      // Matching on the hash and clearing it in the same write makes the code
      // single-use.
      const { count } = await prisma.telegramLink.updateMany({
        where: { codeHash: hashCode(start.code), codeExpiresAt: { gt: new Date() } },
        data: {
          chatId: start.chatId,
          chatName: start.chatName,
          codeHash: null,
          codeExpiresAt: null,
          linkedAt: new Date(),
          lastError: null,
        },
      });
      if (count === 1) {
        await sendMessage(start.chatId, 'SolCRM is connected. Alerts will arrive here.').catch(
          (error: unknown) => safeLog.warn(`[telegram] greeting failed: ${redact(error)}`),
        );
      }
    }

    offset = updates[updates.length - 1].update_id + 1;
  }
}

let syncing: Promise<void> | null = null;

/** Telegram rejects two getUpdates at once, so concurrent callers share one. */
export async function confirmLink(userId: string): Promise<TelegramStatus> {
  syncing ??= syncUpdates().finally(() => {
    syncing = null;
  });
  await syncing;

  const status = await telegramStatus(userId);
  if (status.pending) {
    throw new SafeError(
      'Telegram has not received your Start yet. Open the link, press Start, then check again.',
      { status: 409 },
    );
  }
  if (!status.linked) {
    throw new SafeError('That link expired. Get a new one.', { status: 409 });
  }
  return status;
}

/** Deliver to the account's chat. Does nothing when none is linked. */
export async function deliver(userId: string, text: string): Promise<boolean> {
  const row = await prisma.telegramLink.findUnique({ where: { userId } });
  if (!row?.chatId) return false;

  try {
    await sendMessage(row.chatId, text);
  } catch (error) {
    // Kept so the app can say why Telegram went quiet.
    await prisma.telegramLink.updateMany({
      where: { userId },
      data: {
        lastError:
          error instanceof SafeError && error.status === 403
            ? 'Telegram says the bot is blocked. Unblock it, or disconnect and connect again.'
            : redact(error instanceof Error ? error.message : String(error)),
      },
    });
    throw error;
  }

  if (row.lastError) {
    await prisma.telegramLink.updateMany({ where: { userId }, data: { lastError: null } });
  }
  return true;
}

export async function unlink(userId: string): Promise<void> {
  await prisma.telegramLink.deleteMany({ where: { userId } });
}
