# Banks, balances, alerts and Android

## Bank cards (Monobank)

Off by default. Switch it on with `BANKS_MONOBANK_ENABLED=true` and restart.

### Legal note — read before enabling publicly

Monobank's **personal** API is intended for your own account. A service other
people use needs Monobank's **Corporate API**, which you request from Monobank
directly. This app is built behind a provider interface
(`src/lib/banks/types.ts`) so the token source can change from personal to
corporate without touching the models, routes or screens — but the flag ships
off, and the connect screen says so in plain language.

### What it does, and does not

- **Reads** card balances and recent transactions. Nothing else.
- **Never** initiates payments or transfers. The provider interface exposes no
  write operation, so this is a property of the code, not a policy.
- **Never** asks for a bank login, password, PIN, OTP, CVV or full card number.
  Card numbers are stored and displayed masked (`•• 4417`).
- **Encrypts** the token with the same AES-256-GCM helper as the Binance key.
  It is never returned to the browser and is scrubbed from logs and errors.
- **Disconnect deletes.** Removing a connection drops the token, the accounts
  and every stored transaction.
- **Purges** transactions older than `BANKS_RETENTION_DAYS` (default 90).

### Connecting

1. Open <https://api.monobank.ua> and sign in with the Monobank app.
2. Copy the personal token it issues.
3. Paste it in **Home → My cards**, tick the consent box, press *Check and
   connect*. The token is checked against Monobank before it is stored.

### Limits the app works within

Verified against the published spec on 2026-10-08:

| Limit | Value |
|---|---|
| Requests per token | **1 per 60 seconds** (both client-info and statement) |
| Statement window | **31 days + 1 hour** (2,682,000 s) per request |

Refreshes are queued per token and the UI shows the remaining wait instead of
retrying into a 429. Balances and transactions are fetched in separate calls so
one refresh stays inside the limit.

## Privat24 for Business (AutoClient)

Off by default. Switch it on with `BANKS_PRIVAT_ENABLED=true`.

**Business accounts only.** AutoClient exists for Privat24 **for Business**
(FOP or company). PrivatBank publishes no API for a personal card, so personal
cards are not supported here and the app does not pretend otherwise — the
planned path for those is statement import (CSV/XLSX export from Privat24),
which is not built yet.

### Connecting

1. In Privat24 for Business, open AutoClient and create an application.
2. Copy the **client id** and the **token**.
3. Paste both in **Home → My cards**, tick consent, press *Check and connect*.

### Verified against the live API (2026-10-08)

| | |
|---|---|
| Base | `https://acp.privatbank.ua/api` |
| Balances | `GET /statements/balance?startDate=DD-MM-YYYY` |
| Transactions | `GET /statements/transactions?startDate=DD-MM-YYYY` |
| Auth headers | `id` and `token` |
| Date format | **DD-MM-YYYY** — an ISO date is rejected |

The header names were confirmed by sending dummy values and getting
`VE014 Bad token format`: the server reached token validation, so it had
accepted the headers. Balance responses come back as `charset=cp1251`, so the
client decodes by the declared charset rather than assuming UTF-8.

AutoClient reports money as decimal strings in major units where Monobank uses
integer minor units; the adapter converts via string handling so no value
passes through a float.

## Total balance

**Home → Total balance** adds up every connected source in one currency
(USD, UAH or EUR; the list is easy to extend).

Fiat rates come from Monobank's public `/bank/currency`, which needs no token
and carries its own timestamp, so the page can say where a rate came from and
how old it is. The midpoint of buy and sell is used: a total is neither a
purchase nor a sale, so quoting one side would bias every figure.

The rules that make the number trustworthy:

- **Only connected sources count**, and the page lists which.
- **A failed refresh keeps its last value, marked stale.** A total that
  silently drops because one source timed out is worse than one that admits it
  is out of date.
- **Money in transit is shown separately.** SOL that has left the wallet but
  is not yet credited on Binance exists in neither balance, so it is listed on
  its own and never added twice.
- **Unpriceable assets are named, not dropped.** If SOL's price cannot be
  fetched, the page says SOL is missing from the total.
- **A credit limit is not your money.** Monobank's balance includes it, so the
  total uses `balance - creditLimit`.

### PayPal is never presented as live

There is no API for reading a consumer's PayPal balance, so this app cannot
know it and does not pretend to. PayPal appears under **Not counted**, labelled
"Not connected — transfers only". Only PYUSD moved through SolCRM is visible.

A PayPal receive address is treated as a destination, never as the user's
holding: its on-chain balance belongs to PayPal, so it is never read and never
added to the total.

## Android app

A Capacitor shell wraps the deployed site, so the phone talks to the same
server the browser does. On a Solana Seeker, Seed Vault signs transactions
natively through Mobile Wallet Adapter.

```bash
npm run android:release   # signed APK, verified before it is handed over
```

Because the APK carries no logic, deploying the server updates the app. See
[deploy/android/README.md](../deploy/android/README.md) for the toolchain (it needs
JDK 21, not 17), the signing setup, and what has not been tested on real
hardware.

## Price alerts

Alerts watch Binance P2P and the dealers for a price and tell you when someone
meets it. You make the trade yourself, which is the point: because the app
publishes nothing on your behalf, alerts need no P2P merchant status and work
on every account — unlike Auto-sell.

Set one in **Pro → Price alerts**: buy or sell, which coin, the price, and the
fiat. Optionally narrow it to one payment method, to Binance merchants only, or
to one venue type. One-shot alerts switch themselves off once they fire;
repeating ones go quiet for an hour instead, so a price sitting at your target
cannot notify you every minute. Ten alerts may run at once.

Notifications appear under the bell in the workspace header, with an unread
count; opening it marks them read. The in-app record is always written first
and other channels are senders layered on top (`src/lib/alerts/notify.ts`), so
a delivery failure never loses the message. Browser push is stubbed behind
`VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` and does nothing until per-device
subscriptions are stored — setting the keys alone does not start sending.

Two details that are easy to get wrong:

- **Rate limits.** Alerts are grouped by (coin, side, fiat, source) *before*
  anything is fetched, so ten alerts on SOL/UAH cost one round of requests
  rather than ten. Alerts also share Auto-sell's existing 60-second server
  timer instead of adding a second schedule against the same rate-limited APIs.
- **Which price counts.** Where a venue publishes a fee, the fee-adjusted price
  is both what the target is compared against and what the rows are ranked by.
  These have to be the same number: ranking on the headline price while judging
  the net one lets a dealer that advertises more but pays less win the ranking
  and then fail the target, hiding a qualifying offer behind it.

## Telegram notifications

Optional. Price alerts and Auto-sell reports are then sent to Telegram as well
as to the bell.

1. Create a bot with [@BotFather](https://t.me/BotFather) and put its token in
   `.env.local` as `TELEGRAM_BOT_TOKEN`. Run `npm run db:setup` once to add the
   table, then restart.
2. In the app, open **Pro → Price alerts → Connect Telegram**, open the link,
   press **Start**, then **I pressed Start**.

- The link carries a one-time code (10 minutes, only its hash stored), so a
  chat can only be connected by someone signed in to the account. Private chats
  only.
- The bot must be dedicated to this deployment. The app reads its messages with
  `getUpdates`, which fails while a webhook is set, and two servers sharing one
  bot would consume each other's codes.
- Messages are plain text. A failed delivery never loses the notification, and
  the card shows why it failed.
- **Not verified against a live bot yet.**
