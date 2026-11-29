import { userRoute } from '@/lib/auth/route';
import { SafeError } from '@/lib/binance/redact';
import { confirmLink, deliver, startLink, telegramStatus, unlink } from '@/lib/telegram/link';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return userRoute(request, 'GET /api/account/telegram', (user) => telegramStatus(user.id));
}

/**
 * action: 'start'   -- issue a one-time t.me link
 *         'confirm' -- check whether Start was pressed
 *         'test'    -- send a test message to the linked chat
 */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { action?: unknown };

  return userRoute(request, 'POST /api/account/telegram', async (user) => {
    if (body.action === 'start') {
      const { url } = await startLink(user.id);
      return { ...(await telegramStatus(user.id)), url };
    }
    if (body.action === 'confirm') return confirmLink(user.id);
    if (body.action === 'test') {
      const sent = await deliver(user.id, 'SolCRM test message. Alerts will look like this.');
      if (!sent) throw new SafeError('Connect Telegram first.', { status: 409 });
      return telegramStatus(user.id);
    }
    throw new SafeError('Unknown action.', { status: 400 });
  });
}

export async function DELETE(request: Request) {
  return userRoute(request, 'DELETE /api/account/telegram', async (user) => {
    await unlink(user.id);
    return telegramStatus(user.id);
  });
}
