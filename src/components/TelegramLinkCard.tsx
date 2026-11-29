'use client';

import { useCallback, useEffect, useState } from 'react';
import { SectionLabel, ErrorNote, Spinner, Chip, ExtLink } from './ui';
import { fetchJson, onMount } from './market-ui';

interface Status {
  configured: boolean;
  linked: boolean;
  chatName: string | null;
  pending: boolean;
  lastError: string | null;
  url?: string;
}

const ENDPOINT = '/api/account/telegram';

const BUTTON =
  'inline-flex items-center gap-1.5 rounded-md border border-border px-2.5 py-1.5 text-xs font-medium text-muted transition hover:text-foreground disabled:opacity-40';

/**
 * Connect Telegram, so alerts arrive when the app is closed. Renders nothing
 * on a server with no bot token: there is nothing the user could do about it.
 */
export function TelegramLinkCard() {
  const [status, setStatus] = useState<Status | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setStatus(await fetchJson<Status>(ENDPOINT));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not check Telegram.');
    }
  }, []);

  useEffect(() => onMount(load), [load]);

  const act = async (action: 'start' | 'confirm' | 'test' | 'disconnect') => {
    setBusy(action);
    setError(null);
    try {
      const next = await fetchJson<Status>(
        ENDPOINT,
        action === 'disconnect'
          ? { method: 'DELETE' }
          : {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ action }),
            },
      );
      setStatus(next);
      setUrl(next.url ?? null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'That did not work.');
      // A failed send records why on the server; show it.
      if (action === 'test') await load();
    } finally {
      setBusy(null);
    }
  };

  if (!status?.configured) return error ? <ErrorNote>{error}</ErrorNote> : null;

  const button = (action: Parameters<typeof act>[0], label: string) => (
    <button type="button" onClick={() => void act(action)} disabled={busy !== null} className={BUTTON}>
      {busy === action && <Spinner />}
      <span>{label}</span>
    </button>
  );

  return (
    <div>
      <SectionLabel trailing={status.linked ? <Chip tone="good">connected</Chip> : undefined}>
        Telegram
      </SectionLabel>
      <div className="space-y-2.5 rounded-xl border border-border bg-surface-subtle px-3.5 py-3.5">
        {error && <ErrorNote>{error}</ErrorNote>}
        {!error && status.linked && status.lastError && <ErrorNote>{status.lastError}</ErrorNote>}

        <p className="text-xs leading-relaxed text-muted">
          {status.linked
            ? `Price alerts and Auto-sell reports are also sent to ${status.chatName ?? 'your Telegram chat'}.`
            : url
              ? 'Open the link, press Start in Telegram, then come back and check. The link works once, for 10 minutes.'
              : 'Get alerts in Telegram too, so you hear about a price with the app closed.'}
        </p>

        <div className="flex flex-wrap items-center gap-2">
          {status.linked ? (
            <>
              {button('test', 'Send test message')}
              {button('disconnect', 'Disconnect')}
            </>
          ) : url ? (
            <>
              <ExtLink href={url}>
                <span className="text-xs font-medium text-accent">Open Telegram</span>
              </ExtLink>
              {button('confirm', 'I pressed Start')}
              {button('start', 'New link')}
            </>
          ) : (
            <>
              {button('start', 'Connect Telegram')}
              {status.pending && button('confirm', 'I pressed Start')}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
