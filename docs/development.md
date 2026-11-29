# Development

## Tests

```bash
npm test
```

Node's built-in runner, no extra framework. The suite covers the parts where a
quiet mistake would mean a wrong number rather than a crash:

- **Money conversion** in all three shapes the providers send — Monobank's
  integer minor units, Privat's major-unit decimal strings, PYUSD's six
  decimals — checked against exact integers, including values a float gets
  wrong.
- **Total-balance rules**: stale sources keeping their value, in-transit money
  not double-counted, PayPal excluded even when a figure is typed by hand,
  unpriceable assets named rather than dropped, and a credit limit not counted
  as the holder's money.
- **Bank response parsing** against hand-written payloads in the documented
  shape.
- **Merchant status**: that an uncertain answer is never read as permission,
  and that the preflight refuses before anything is converted.
- **Price alerts**: the buy/sell comparison at and either side of the target,
  the fee-adjusted price deciding rather than the headline one, cooldowns, and
  that alerts on one market are grouped into a single fetch.

No test calls a real bank or a real market, and no real token appears in the
suite.

## Layout

```
src/
├─ app/
│  ├─ page.tsx                    shell; Dashboard picks sign-in or panels
│  └─ api/                        server-only routes
│     ├─ auth/
│     │  ├─ challenge/            one-time message to sign (LOGIN / LINK)
│     │  ├─ verify/               check signature; start session or link wallet
│     │  ├─ logout/
│     │  └─ me/                   account summary (no secrets)
│     ├─ account/
│     │  ├─ wallets/              unlink a wallet
│     │  ├─ binance/              verify + store / remove own API key
│     │  └─ settings/             auto-withdraw on/off
│     ├─ binance/
│     │  ├─ account/              balances + key permissions
│     │  ├─ deposits/             recent deposit records
│     │  ├─ deposit-address/      SOL deposit address
│     │  └─ earn/redeem/          Simple Earn Flexible -> Spot
│     ├─ buy/
│     │  ├─ info/                 spendable USDT, convert minimum, withdrawal fee
│     │  ├─ convert/              quote / accept (irreversible) / status
│     │  ├─ withdraw/             send (or retry) / check a withdrawal
│     │  └─ list/                 recent purchases
│     ├─ flow/                    transfer/convert run lifecycle
│     │  ├─ create/               deposit address + intent record
│     │  ├─ submitted/            signing leg: awaiting / broadcast / failed
│     │  ├─ check-credit/         chain confirmation + Binance credit
│     │  ├─ convert/              quote, then accept (irreversible)
│     │  └─ list/                 recent runs
│     ├─ exchange/
│     │  ├─ rails/                e-money / bank / card rails per crypto and side
│     │  └─ offers/               dealer offers + Binance reference
│     ├─ compare/                 dealers vs Binance P2P, one scale
│     ├─ autotrade/               settings, runs, check now, run actions
│     ├─ alerts/                 price alerts (GET/POST/PATCH/DELETE)
│     ├─ notifications/          notification feed + mark all read
│     ├─ p2p/
│     │  ├─ ads/                  public ad search
│     │  └─ orders/               local order archive (GET/POST/PATCH)
│     └─ solana/rpc/              RPC proxy (see above)
├─ components/
│  ├─ AuthProvider.tsx            session state, sign-in / link via signMessage
│  ├─ Dashboard.tsx               sign-in screen or the three tabs
│  ├─ ExchangePanel.tsx           Dealer tab (BestChange)
│  ├─ ComparePanel.tsx            Compare tab
│  ├─ market-ui.tsx               shared bits of those two tabs
│  ├─ AutoTradePanel.tsx          autotrade settings and runs
│  ├─ PriceAlertsPanel.tsx       price alerts (Pro tab)
│  ├─ NotificationBell.tsx       header bell + unread count
│  ├─ AccountPanel.tsx            linked wallets, Binance key
│  ├─ WalletProvider.tsx          wallet adapter, client-side only
│  ├─ WalletPanel.tsx             SOL balance, SPL tokens, tx history
│  ├─ BinancePanel.tsx            balances, permissions, deposits, Earn redeem
│  ├─ TransferPanel.tsx           sell: send SOL, track the run, convert to USDT
│  ├─ BuyPanel.tsx                buy: USDT -> SOL, optional withdrawal
│  ├─ P2PAdsPanel.tsx             ad discovery
│  ├─ P2POrdersPanel.tsx          manual order archive
│  └─ ui.tsx                      shared primitives
└─ lib/
   ├─ auth/
   │  ├─ siws.ts                  challenges + ed25519 verification
   │  ├─ session.ts               cookie sessions
   │  ├─ encryption.ts            AES-256-GCM for stored keys
   │  └─ route.ts                 userRoute(): session, origin, user's Binance key
   ├─ account/store.ts            users and linked wallets
   ├─ binance/
   │  ├─ sign.ts                  HMAC + percent-encoding + clock skew
   │  ├─ client.ts                429 backoff, 418 hard stop, request-scoped credentials
   │  ├─ credentials.ts           per-user key storage (encrypted) + key policy
   │  ├─ withdraw.ts              SOL withdrawal: config, apply, history
   │  ├─ account.ts               read-only queries
   │  ├─ convert.ts               quote / accept / order status
   │  ├─ earn.ts                  Flexible positions + redemption
   │  ├─ p2p.ts                   public ad search (see limits above)
   │  ├─ market.ts                public spot price
   │  ├─ c2c.ts                   P2P ad publishing (merchant, unverified)
   │  ├─ redact.ts                secret scrubbing
   │  └─ route-helpers.ts         uniform scrubbed error responses
   ├─ bestchange/
   │  ├─ client.ts                API v2 client, mirrors, caching
   │  └─ market.ts                rails, payment systems, offers (buy and sell)
   ├─ autotrade/
   │  ├─ machine.ts               run state machine
   │  ├─ store.ts                 persistence, compare-and-set, claim
   │  ├─ engine.ts                trigger, preflight, convert, publish
   │  ├─ merchant.ts              merchant status, cached, never assumed
   │  └─ scheduler.ts             60 s background timer (autotrade + alerts)
   ├─ telegram/                   bot client, chat linking, message format
   ├─ alerts/
   │  ├─ engine.ts                grouped price checks, cooldowns, firing
   │  └─ notify.ts                notification record + sender list
   ├─ compare.ts                  crypto <-> fiat across dealers and Binance
   ├─ solana/
   │  ├─ read.ts                  balance, SPL tokens, tx history
   │  └─ transfer.ts              fees, max sendable, send + confirm
   ├─ buy/
   │  ├─ machine.ts               purchase state machine
   │  ├─ store.ts                 persistence, compare-and-set transitions
   │  └─ withdraw.ts              withdrawal leg (no double sends)
   ├─ decimal.ts                  exact decimal-string math
   ├─ flow/
   │  ├─ machine.ts               transfer state machine
   │  └─ store.ts                 persistence + audited transitions
   └─ p2p/store.ts                order archive persistence
```

The `TransferFlow` state machine (`src/lib/flow/machine.ts`) already models the Phase 2 legs, including the case that matters: convert failing *after* a successful transfer leaves funds on Binance and is resumable from `CONVERT_FAILED` without re-sending SOL. On-chain confirmation and Binance credit are tracked as separate states because Binance credit lags the chain.

## Notes

- **Legacy records.** Runs and P2P records made before accounts existed have no owner and are hidden from everyone. To adopt them into your account, sign in once, then:

  ```bash
  npx prisma db execute --stdin <<'SQL'
  UPDATE TransferFlow SET userId = (SELECT userId FROM Wallet WHERE address = 'YOUR_WALLET_ADDRESS') WHERE userId IS NULL;
  UPDATE P2POrder     SET userId = (SELECT userId FROM Wallet WHERE address = 'YOUR_WALLET_ADDRESS') WHERE userId IS NULL;
  SQL
  ```
- **Back up `prisma/dev.db` together with `APP_ENCRYPTION_KEY`.** It is a single SQLite file with no redundancy, and it is the only record of accounts, transfer flows — and, once Phase 3 lands, of P2P orders, which exist nowhere else at all. Binance and the chain can tell you a deposit happened; neither can rebuild which run it belonged to or what you noted about it. Copy it somewhere outside the repo, along with `.env.local`, before the history is worth keeping.
- `AGENTS.md` / `CLAUDE.md` are generated by Next.js 16; set `agentRules: false` in `next.config.ts` to disable.
- The Prisma datasource URL lives in `prisma.config.ts` (Prisma 7 moved it out of `schema.prisma`).

## Website and workspace

The public landing page lives at `/`; the wallet-authenticated workspace lives at `/app`. Existing `/#home`, `/#market`, `/#p2p`, `/#exchange`, and `/#compare` bookmarks redirect to their matching workspace views. The workspace keeps panels mounted when switching tools so in-progress quotes and transfers retain their state.

The interface uses a dark purple theme with reduced-motion support. The original brand asset is `public/solcrm-logo.jpg`; regenerate browser and Apple icons with `node scripts/make-icons.mjs`.
