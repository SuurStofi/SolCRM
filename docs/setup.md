# Setup and configuration

## Setup

```bash
npm install
cp .env.example .env.local   # then set APP_ENCRYPTION_KEY, see below
npx prisma migrate dev       # creates / upgrades prisma/dev.db
npm run dev                  # http://localhost:3000
```

Needs Node ≥ 20.9 (Next 16). `better-sqlite3` is a native module built for whichever Node ran `npm install`; switching Node versions afterwards needs `npm rebuild better-sqlite3`.

### 1. Encryption key (required)

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

Put the output in `.env.local` as `APP_ENCRYPTION_KEY`. It encrypts every user's stored Binance key. **Back it up with `prisma/dev.db`** — if it is lost or changed, stored keys become unreadable and everyone has to paste theirs again.

`BINANCE_API_KEY` / `BINANCE_API_SECRET` in `.env.local` are **no longer read**. Each account adds its own key in the app.

### 2. Accounts

Open the app, connect Phantom, press **Sign in**. The wallet signs a one-time text message (not a transaction — nothing is broadcast, no fee). A wallet signing in for the first time gets a new account.

- **Link more wallets:** switch to the other wallet in the extension, then press *Link this wallet* under Account. That wallet signs too, proving it is yours. Any linked wallet can sign in.
- **Unlink:** allowed while at least one other wallet remains — the last wallet is the only way back in, since there is no password.
- A wallet belongs to one account. Linking a wallet already on another account is refused rather than moved.

### 3. Your Binance API key

Create one at **Binance → Account → API Management** and paste it under **Account → Binance API key**.

| Permission | Needed for | Notes |
|---|---|---|
| Enable Reading | ✅ everything | balances, deposits, deposit address |
| Enable Spot & Margin Trading | ✅ Convert (sell and buy) | leave off if you only want to look |
| **Enable Withdrawals** | only with **auto-withdraw on** | refused while auto-withdraw is off; when on, the key **must** also be IP-restricted |

The key is checked against Binance before it is saved, stored encrypted (AES-256-GCM, bound to your account id), and never sent back to the browser — the UI only ever sees its last 4 characters.

If you restrict the key to trusted IPs, allowlist **the IP of the machine running this server**, not your own browser's.

> Heads-up on Convert: several developers report `-1002 not authorized` on `getQuote` even with Spot & Margin enabled, sometimes needing a fresh key. The error is surfaced verbatim rather than hidden.

### 4. Buying SOL

**Buy SOL** spends USDT on your Binance with Convert (quote → confirm, like selling). Where the SOL goes is a per-account setting under **Account → Bought SOL**:

| Auto-withdraw | What happens | Key requirement |
|---|---|---|
| **Off** (default) | SOL stays on your Binance balance; withdraw it yourself in Binance | withdrawals must be **off** |
| **On** | after the buy, the server withdraws the SOL to the linked wallet you picked | withdrawals **on** + **IP-restricted** to this server |

- Withdrawals only ever go to a wallet linked to the account.
- Turning auto-withdraw **off** is refused while the stored key can still withdraw (checked live against Binance), so the setting never leaves a withdrawal-capable key behind.
- A failed withdrawal never undoes the buy: the SOL stays on Binance and the purchase offers *Retry withdrawal*.
- **No double sends.** The withdrawal is recorded (with its own `withdrawOrderId`) *before* it is sent; 5xx answers are not retried; a retry first looks the previous attempt up on Binance and adopts it if it did not fail; a double click loses a compare-and-set on the state. Likewise a buy whose accept got no answer is never re-quoted until its order is checked.
- **Not verified against a live key yet:** `/sapi/v1/capital/withdraw/apply`, `/withdraw/history` filtered by `withdrawOrderId`, and `/capital/config/getall`. In particular, whether Binance deducts the network fee from `amount` or charges it on top is unconfirmed — the app withdraws `min(bought, free SOL)`, so if the fee is charged on top, the first withdrawal may be refused for balance and needs a retry. Try it with a small amount first.

### 5. Solana RPC (optional — works out of the box)

**No configuration needed.** Wallet RPC calls route through `/api/solana/rpc`, a server-side proxy.

That proxy is not an optimization, it's a requirement: public endpoints like `api.mainnet-beta.solana.com` return `403 Access forbidden` to any request carrying an `Origin` header, so the browser cannot call them directly. The proxy re-issues the call server-side, where no `Origin` is sent, and allowlists only the JSON-RPC methods this app uses.

To use a dedicated endpoint (e.g. [Helius](https://helius.dev)) for better reliability, prefer the **server-side** variable so the key is never shipped to the browser:

```
SOLANA_RPC_URL=https://mainnet.helius-rpc.com/?api-key=YOUR_KEY
```

`NEXT_PUBLIC_SOLANA_RPC_URL` also works and bypasses the proxy entirely — only use it for an endpoint that permits browser origins, and **never** put a key you care about behind a `NEXT_PUBLIC_` name, since those are embedded in the client bundle.

### 6. BestChange (optional — Dealer and Compare tabs)

The dashboard has three tabs:

| Tab | What it does |
|---|---|
| **P2P** | wallet → Binance: everything above (sell/buy SOL, P2P ads, order archive) and **Autotrade** |
| **Dealer** | dealers on [BestChange](https://www.bestchange.com) that **buy or sell** SOL, USDT (Solana) or USDC (Solana) through e-money, bank accounts and cards, picked the way BestChange lists them — payment system, then currency (*Bank card* → USD, RUB, UAH …; *WebMoney* → WMZ, WME; PayPal, YooMoney, Volet, Alipay …). Each offer is set against Binance P2P |
| **Compare** | dealer offers and Binance P2P for one crypto, side and fiat, on one scale (fiat per 1 unit), sortable by price; filters for Binance merchants only, payment method, and whether an amount fits |

BestChange serves rates to partners only. Get a free key at [bestchange.com/partner](https://www.bestchange.com/partner/) (Profile → *API to get exchange rates*) and add it to `.env.local`:

```
BESTCHANGE_API_KEY=your_32_character_key
```

Without it the Dealer tab says how to connect and Compare shows Binance only. One key serves the whole server, so both tabs require sign-in, like P2P search.

- **Rails** are BestChange's groups *Digital currencies*, *Bank accounts and cards* and *Online banking* — taken from the data, not a hand-kept list. *Money transfers* (WU, MoneyGram, Ria) and cash are left out: both are collected as cash.
- **Payment systems** come from BestChange's `ps` number: rails sharing one are a system, and their common leading words are its name.
- **Fiat of a rail** is read off the end of its code (`SBERRUB` → RUB). WebMoney's `WMZ` / `WME` are pegged to USD / EUR; anything else without an ISO suffix is left out of Compare.
- **Measured on 2026-09-28 with a live key:** `rate`, `rankrate` and a presence's `best` are always units of the FROM currency per 1 unit of the TO currency. Buying (fiat → SOL) that is fiat per SOL already (Sberbank RUB → SOL: `10585`); selling it is the inverse (SOL → Sberbank RUB: `0.0000916`). `inmin` / `inmax` are in the FROM currency, `reserve` in the TO currency; `inmax` is often far above the reserve, which is the real cap. Rows arrive unsorted.
- **Binance side:** P2P ads for the crypto itself (selling lists buyers, buying lists sellers), and for SOL also the route via USDT at the spot price. `publisherType` is ignored by the ad list, so *merchants only* filters on the ads' own `userType`. Neither route includes network fees or the Convert spread.
- The exchange itself happens on the dealer's site, and P2P orders on Binance. Nothing in these two tabs sends money.

### 7. Autotrade (P2P tab)

When armed, the server checks Binance P2P every 60 s for a **USDT buyer** in your fiat who pays at least your price and whose limits take the whole amount. On a match it:

1. checks everything it can first — the account may publish ads (`getAvailableAdsCategory` includes `mass`), the chosen payment methods are still on it, the SOL is on Binance, the amount clears Convert's minimum — and if anything is missing, **switches off without converting** and says why;
2. **switches itself off** (a compare-and-set, so the timer and *Check now* cannot both trade), then converts the SOL to USDT with Convert;
3. publishes a fixed-price **SELL ad** for that USDT at the buyer's price.

Why an ad: Binance has no API for ordering on someone else's ad, so selling to that buyer directly is impossible. Orders on your ad, and releasing the USDT, stay manual in Binance.

- **Needs P2P merchant status.** Binance's ad endpoints (`/sapi/v1/c2c/agent/ads/*`) are merchant-only. The key also needs *Enable Spot & Margin Trading* for Convert.
- **Not verified against a live key:** the C2C agent ad endpoints (`getAvailableAdsCategory`, `getPayMethodByUserId`, `ads/post`), taken from Binance's [P2P skill reference](https://github.com/binance/binance-skills-hub/blob/main/skills/binance/p2p/references/agent-sapi-api.md). Try it with a small amount first.
- Each leg is recorded before it is sent. A convert with no answer stays put for *Check order*; an ad with no answer stays put until you check Binance (*Ad is not on Binance* allows a retry). A refused ad keeps the USDT on Binance and offers *Retry ad*.
- **Preview** (while off) shows what a check would find, trading nothing, and works before a key is linked.
- The checks run in the server process: they stop when the server stops. `src/instrumentation.ts` starts them at boot.
