# Binance API constraints

## Verified API constraints

Checked against Binance's own first-party [P2P skill doc](https://github.com/binance/binance-skills-hub/blob/main/skills/binance/p2p/SKILL.md), not blog posts.

**Not possible via API — these stay manual in Binance's UI:**
- Creating an order on someone else's ad
- Sending/receiving P2P chat messages
- Releasing coins

Phase 3 is therefore scoped to **discovery + local record-keeping**, not full lifecycle management. This is a platform boundary, not a gap to engineer around — no scraping, no browser automation.

**Available without merchant status:**
- `GET /bapi/c2c/v1/public/c2c/agent/ad-list` — public ad search, no auth. Host is `www.binance.com`, **not** `api.binance.com`. Measured against the live endpoint on 2026-09-21:
  - Payload is `{ data: { items: [...] } }`, not a bare array.
  - **No pagination.** At most 10 ads come back, and `page` and `rows` are both ignored — `page=2` returns the same first ad as `page=1`. The 11th-best ad is unreachable; narrowing the query is the only way to see different ads.
  - `tradeMethodIdentifiers` does filter server-side, and must be a single plain string (`"PrivatBank"`), not a JSON array. An unknown identifier returns zero ads.
  - An unsupported market returns **success with zero items**, not an error, so a typo in `fiat` looks exactly like a thin market. RUB currently returns nothing at all, for any asset or direction.
  - Prices and amounts arrive as JSON **numbers**, not the decimal strings used everywhere money is arithmetic in this app. They are display-only.
  - *(2026-09-28)* `minTransAmount` / `maxTransAmount` are in the **asset** (SOL, USDT), not the fiat: a SOL/EUR ad's `9.5396` at `104.826` EUR is exactly a 1,000 EUR minimum. The ad list used to label them as fiat; fixed.
  - *(2026-09-28)* `transAmount` is **ignored** — 2, 500, 2000 and 100000 all return the same ten ads as no amount. The Amount field in *P2P ads* therefore does not narrow anything; Compare checks amounts against the limits itself.
- **Merchant links.** The ad list never returns the advertiser's number, so it is looked up in the search p2p.binance.com itself runs (`POST /bapi/c2c/v2/friendly/c2c/adv/search`, **undocumented**), which answers `advertiser.userNo` per `adv.advNo`; on 2026-09-28 its first 20 rows held all of the ad list's ads for every market tried. Each ad then links to `p2p.binance.com/en/advertiserDetail?advertiserNo=…`. The lookup is best effort: if it fails, ads link to themselves (`c2c.binance.com/en/adv?code={adNo}`, from Binance's P2P skill reference). `/en/adDetail?adNo=…` answers 404.
- `POST /sapi/v1/c2c/agent/orderMatch/getUserOrderDetail` — order status. Listed under standard-key endpoints, but **still unverified against a live key, and therefore still not built.** Status in the archive is manual until someone confirms this endpoint answers for a non-merchant key; `statusFromBinance` on `P2POrder` exists to mark the difference once it does.

**Simple Earn Flexible** — verified against a live key on 2026-09-21:
- `GET /sapi/v1/simple-earn/flexible/position` returns `{ total, rows }`. Each row carries `asset`, `productId` (`SOL001`, `USDT001`, …), `totalAmount` as a decimal **string**, and `canRedeem`.
- `POST /sapi/v1/simple-earn/flexible/redeem` with `productId` + `redeemAll=true` + `destAccount=SPOT` + `type=FAST` answers `{ redeemId, success }` and settles within seconds — the balance moves from `LD<ASSET>` to `<ASSET>` in spot. `redeemAll` and `amount` are mutually exclusive.
- The `LD<ASSET>` spot row and the position's `totalAmount` are **not the same number**. Redeeming moves the position total, so never present the spot figure as the amount that will be redeemed.

**Convert limits:** `/sapi/v1/convert/exchangeInfo` returns an **array**, not an object. SOL→USDT minimum is `0.000085` SOL. The maximum comes back in scientific notation (`9E+24`), which will not survive naive decimal-string handling if a max check is ever added.

**Signing change (effective 2026-01-15):** payloads must be percent-encoded *before* computing the HMAC. Older tutorials sign the raw string; that failure surfaces as a signature error easily mistaken for clock skew. Handled centrally in `sign.ts` — don't re-encode a payload after signing.
