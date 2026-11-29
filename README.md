<div align="center">

<img src="public/solcrm-logo.jpg" alt="SolCRM logo" width="96" />

# SolCRM

**From a Solana wallet to cash in your bank, from one workspace.**

Non-custodial · your own Binance key · web and Android

[**solcrm.tech**](https://solcrm.tech) · [Setup](docs/setup.md) · [Architecture](ARCHITECTURE.md) · [Changelog](CHANGELOG.md)

![Version](https://img.shields.io/badge/version-0.3.0-8b5cf6)
![Next.js](https://img.shields.io/badge/Next.js-16-black)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178c6)
![Solana](https://img.shields.io/badge/Solana-mainnet-14f195)

<img src="docs/screenshot.png" alt="SolCRM landing page" width="820" />

</div>

---

## How it works

```
Solana wallet  ──►  your Binance account  ──►  P2P or dealer  ──►  bank
   you sign           your own API key          you confirm
```

You sign in with a Solana wallet. There is no password, and the app never holds
your private key. Exchange actions go through **your own** Binance account, and
its API key is stored encrypted on the server.

## Features

| | |
|---|---|
| **Sell and buy SOL** | SOL ⇄ USDT with Binance Convert, optional withdrawal to a linked wallet |
| **Compare prices** | Binance P2P and BestChange dealers on one scale |
| **Price alerts** | Told when someone meets your price, in the app and in **Telegram** |
| **Auto-sell** | Converts and posts a P2P ad when a buyer pays enough (merchant accounts) |
| **Total balance** | Wallet, Binance and bank cards in USD, UAH or EUR |
| **Bank cards** | Read-only Monobank and Privat24 for Business |
| **PayPal bridge** | PYUSD transfers on Solana, signed in your wallet |
| **Android** | Capacitor app; Seed Vault signing on Solana Seeker |

Order status polling and P2P chat are absent on purpose: Binance's API does not
offer them.

Some integrations have not been tried against live accounts yet. See
[Known unverified](ARCHITECTURE.md#known-unverified) and test with small amounts.

## Quick start

Needs Node 20.9 or newer.

```bash
npm install
cp .env.example .env.local   # set APP_ENCRYPTION_KEY
npx prisma migrate dev
npm run dev                  # http://localhost:3000
```

Generate the encryption key with:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

Back it up together with the database. Without it, stored credentials cannot be
read.

## Configuration

Only `APP_ENCRYPTION_KEY` is required. Everything else is optional and described
in [.env.example](.env.example).

| Variable | Turns on |
|---|---|
| `SOLANA_RPC_URL` | A dedicated RPC endpoint |
| `BESTCHANGE_API_KEY` | Dealer prices |
| `TELEGRAM_BOT_TOKEN` | Telegram notifications |
| `BANKS_MONOBANK_ENABLED` | Monobank cards |
| `BANKS_PRIVAT_ENABLED` | Privat24 for Business |
| `PAYPAL_PYUSD_ENABLED` | PayPal bridge |

## Security

- The private key stays in your wallet.
- Binance keys and bank tokens are encrypted (AES-256-GCM) and never returned to
  the browser.
- Secrets are scrubbed from logs and errors.
- Money-moving calls are never blindly retried.

Details in the [security model](docs/security.md).

## Documentation

| Document | Contents |
|---|---|
| [Setup](docs/setup.md) | Accounts, Binance key permissions, RPC, BestChange, Auto-sell |
| [Features](docs/features.md) | Banks, total balance, Android, alerts, Telegram |
| [Security](docs/security.md) | Sign-in, sessions, key handling, rate limits |
| [Binance API](docs/binance-api.md) | What the API can and cannot do, measured |
| [Development](docs/development.md) | Tests, file layout, notes |
| [Architecture](ARCHITECTURE.md) | Boundaries, data flow, roadmap |
| [Deployment](deploy/prod/README.md) | Production server |

## Development

```bash
npm test          # unit tests
npm run lint
npm run build
npm run test:e2e  # Playwright responsive checks
```
