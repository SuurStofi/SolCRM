# Security model

## Security model

- **Wallet sign-in (SIWS).** The server issues a message naming the site, the wallet and a random nonce; the wallet signs it; the server verifies the ed25519 signature. Each challenge is deleted by the first verification attempt and expires after 5 minutes, so a captured signature cannot be replayed.
- **Sessions.** Random 256-bit token in an `HttpOnly`, `SameSite=Lax` cookie (`Secure` in production); only its SHA-256 is stored. Writes from another origin are refused as well.
- **Per-user isolation.** Every transfer run and P2P record belongs to an account; another user's id answers as not found. A transfer can only be started from a wallet linked to the account.
- **Per-user Binance keys.** Signed Binance calls only run inside `withBinanceCredentials` with the caller's own decrypted key (`AsyncLocalStorage`); a signed call outside it fails instead of falling back to any other key.
- **Non-custodial wallet.** The app never sees your Solana private key. It reads public chain data and (in Phase 2) builds unsigned transactions you approve in Phantom.
- **Binance secrets are server-side only.** `src/lib/binance/client.ts` imports `server-only`, so importing it from a client component is a build error, not a runtime leak. The secret never reaches the browser.
- **Secrets scrubbed from all output.** Every log line and error passes through `redact.ts`, which strips API keys, secrets, and `signature=` values — including from stack traces and network error objects. Verified against signed URLs, header echoes, JSON bodies, stack traces, and env dumps.
- **Shared IP budget.** Most Binance limits are per IP, and all accounts share this server's IP — one busy account can slow the others, and an HTTP 418 ban stops everyone. P2P ad search therefore requires sign-in too.
- **Rate limits respected, and visible.** HTTP 429 backs off honoring `Retry-After`; HTTP 418 (IP ban) is a hard stop that refuses all further calls, since retrying while banned extends the ban. The dashboard polls `/api/binance/status` and shows a banner while either is in effect — without it a backoff is indistinguishable from a hung spinner.
- **Failed connections are retried, completed ones are not.** A request that never reached Binance (`UND_ERR_CONNECT_TIMEOUT`, `ECONNREFUSED`, `ENOTFOUND`, `EAI_AGAIN`) is safe to re-send and is retried. Anything that failed mid-flight is not: `acceptQuote` and the Earn redemption execute on receipt, so re-sending one that may have landed is worse than reporting a failure.
- **Clock skew handled.** Server time is sampled once per process and the offset applied to every signed request.
