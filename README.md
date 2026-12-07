# OPTIONS / OptionGuard

OptionGuard is an **options trading command center**. Its job is not to hide several feeds behind one opaque score. It preserves what each source actually reported, checks whether realtime evidence is fresh, and then builds a separate, inspectable trade plan.

The product order is:

**raw source evidence → freshness gate → source-reported signals → OptionGuard-derived technical/risk context → ENTER / WAIT / REJECT trade plan**

It does **not** place trades automatically.

## What the analysis returns

For a ticker, OptionGuard can now return:

- raw source-by-source evidence and provider failures
- live underlying reference price
- options expiration list and an automatically selected upcoming expiration when none is supplied
- fresh option chain / Greeks / bid-ask / volume / open interest from Tradier
- 5-minute OHLCV technical context with OptionGuard-derived EMA 9/21, RSI 14, MACD 12/26/9, VWAP and support/resistance
- analyst recommendation counts from the free Finnhub path
- independent recent-news evidence from Finnhub, The News API, Currents and GDELT
- public social-announcement evidence, including the best-effort public Truth Social feed used for Donald Trump posts
- automatic FRED macro context using DGS10, VIXCLS and FEDFUNDS unless overridden
- SEC ticker-to-CIK resolution, recent submissions and XBRL company facts
- official SEC Form 4 filing activity plus keyless Bargo House/Senate STOCK Act disclosures
- deterministic trade direction and action: **ENTER**, **WAIT**, or **REJECT**
- liquidity-ranked directional contract from the fresh primary chain using spread, delta, volume, open interest and moneyness
- IV/DTE expected-move range with the formula disclosed
- deduplicated news so syndicated copies do not count as separate catalysts
- browser-local trade journal with no database dependency
- contract ask, maximum premium loss, breakeven, underlying stop/invalidation and target
- optional account-size / risk-percent position sizing
- late-entry, overbought/oversold, source-conflict, fresh-social-catalyst and wide-spread warnings

Raw social posts remain visible. Any topic/ticker exposure mapping is explicitly labeled as OptionGuard-derived rather than attributed to the author.

## Free-first production data stack

The production runtime activates only the free-first stack:

| Source | Role | Credential |
| --- | --- | --- |
| Tradier | Primary live stocks/options, expirations, chain, Greeks | `TRADIER_ACCESS_TOKEN` |
| Twelve Data | 5-minute bars used for OptionGuard technical calculations | `TWELVE_DATA_API_KEY` |
| Finnhub | Quote, company news, recommendation trends | `FINNHUB_API_KEY` |
| The News API | Independent recent news search | `THE_NEWS_API_TOKEN` |
| Currents | Independent recent news search | `CURRENTS_API_KEY` |
| GDELT | Keyless news/event search | none |
| Truth Social public reader | Best-effort public announcements | none |
| FRED | Macro series | `FRED_API_KEY` |
| SEC EDGAR | Filings, XBRL, ticker-to-CIK map | `SEC_USER_AGENT` |
| Bargo Congress | Keyless House/Senate STOCK Act disclosures; visible attribution required | none |

`PUBLIC_FEEDS_ENABLED=true` explicitly enables GDELT, Bargo Congress, and the public Truth Social reader. This keeps tests/local runs from making accidental internet requests.

Paid-only paths are **not part of the production runtime**. In particular, the app no longer requires Alpaca SIP/OPRA, Massive realtime options, Unusual Whales API, Intrinio, Benzinga, Alpha Vantage premium data, or OpenAI API access.

Some legacy adapter/test files remain in the repository for regression/reference purposes; they are not instantiated by `createProviderRuntime`.

## Cloudflare secrets + Render hosting

Provider credentials belong in **Cloudflare**, not Render.

Production request flow:

```text
Browser
  ↓
Render web service
  ↓  OPTIONGUARD_GATEWAY_URL + one shared gateway secret
Cloudflare Worker (optionguard-api)
  ↓
Free provider APIs / public feeds
```

### Render environment

Only:

```text
OPTIONGUARD_GATEWAY_URL=
OPTIONGUARD_GATEWAY_SECRET=
```

### Cloudflare Worker secrets

```text
OPTIONGUARD_GATEWAY_SECRET=
TRADIER_ACCESS_TOKEN=
TWELVE_DATA_API_KEY=
FINNHUB_API_KEY=
THE_NEWS_API_TOKEN=
CURRENTS_API_KEY=
FRED_API_KEY=
SEC_USER_AGENT=
```

The checked-in `wrangler.toml` enables `PUBLIC_FEEDS_ENABLED=true`. Provider key values are never returned by the status API.

The Worker rejects `/api/analyze` calls unless the shared `x-optionguard-gateway-secret` header matches.

## API

Basic request:

```text
GET /api/analyze?symbol=NVDA
```

Useful optional parameters:

```text
expiration=2027-01-08
accountSize=50000
riskPct=1
social=realDonaldTrump,WhiteHouse
cik=1045810
macro=DGS10,VIXCLS,FEDFUNDS
```

If `expiration` is omitted, OptionGuard chooses an upcoming Tradier expiration, preferring approximately 30 DTE within a 14–60 day window.

If `macro` is omitted, the default macro series are DGS10, VIXCLS and FEDFUNDS.

If `cik` is omitted and SEC is configured, OptionGuard resolves the ticker against the official SEC company ticker map before fetching filings/company facts.

## Decision boundary

The current deterministic trade planner intentionally refuses to manufacture a trade.

It moves to **WAIT** when, for example:

- there is no fresh live reference price or chain
- directional evidence is weak/neutral
- source signals materially conflict
- derived technical trend contradicts the source direction
- bullish RSI is already overbought or bearish RSI is already oversold
- a high-severity public/social catalyst is less than an hour old

It moves to **REJECT** for conditions such as a wide options market or a selected contract exceeding the configured risk budget.

The selected contract is ranked transparently using executable spread, delta fit, volume, open interest, and moneyness. Nearest-to-money is only the fallback when a ranked candidate cannot be produced. The ranking is a deterministic heuristic, not a claim that it is mathematically globally optimal.

## Local verification

```bash
npm install
npm run typecheck
npm test
npm run build
npm start
```

The Node server uses `PORT` when provided and otherwise listens on 3000.

GitHub Actions verifies typecheck, the full test suite, production build, health endpoint, and browser-shell smoke test.
