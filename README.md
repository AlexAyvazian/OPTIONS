# OPTIONS / OptionGuard

OptionGuard is an **insight-only options decision-support dashboard**. It does not connect to a brokerage, submit orders, or provide buy/sell execution controls. It preserves what each source actually reported, gates time-sensitive evidence by freshness, and separates current market context from historical options structure.

The product order is:

**source evidence → freshness gate → current context → historical options structure → OptionGuard-derived analysis → WAIT / REJECT / directional insight**

## What the analysis returns

For a ticker, OptionGuard can return:

- current underlying reference price and 5-minute OHLCV context
- OptionGuard-derived EMA 9/21, RSI 14, MACD 12/26/9, VWAP and support/resistance
- historical/free-plan options expirations, chain structure, Greeks, volume, open interest and spread aggregates from MarketData.app
- analyst recommendation counts from Finnhub
- independent recent-news evidence from Finnhub, The News API, Currents and GDELT
- public social-announcement evidence, including the best-effort public Truth Social reader
- FRED macro context using DGS10, VIXCLS and FEDFUNDS unless overridden
- SEC ticker-to-CIK resolution, recent submissions, XBRL company facts and Form 4 activity
- keyless Bargo House/Senate STOCK Act disclosures
- deduplicated news, freshness status, source failures and conflict warnings
- a browser-local journal with no database dependency

MarketData.app's free options data is intentionally treated as **historical context**, not as an executable quote. Historical option rows can contribute to derived liquidity/structure summaries, but they are excluded from fresh-entry decisions and raw MarketData rows are not redistributed through the public API.

## Free-first production data stack

| Source | Role | Credential |
| --- | --- | --- |
| MarketData.app | Historical options expirations, chain structure and Greeks | `MARKETDATA_TOKEN` |
| Twelve Data | 5-minute bars for OptionGuard technical calculations | `TWELVE_DATA_API_KEY` |
| Finnhub | Current underlying quote, company news, recommendation trends | `FINNHUB_API_KEY` |
| The News API | Independent recent news search | `THE_NEWS_API_TOKEN` |
| Currents | Independent recent news search | `CURRENTS_API_KEY` |
| GDELT | Keyless news/event search | none |
| Truth Social public reader | Best-effort public announcements | none |
| FRED | Macro series | `FRED_API_KEY` |
| SEC EDGAR | Filings, XBRL, ticker-to-CIK map | `SEC_USER_AGENT` |
| Bargo Congress | Keyless House/Senate STOCK Act disclosures | none |

`PUBLIC_FEEDS_ENABLED=true` explicitly enables GDELT, Bargo Congress and the public Truth Social reader.

No brokerage/order API is part of the production runtime. Paid realtime options paths are not required.

## Hosting

Production request flow:

```text
Browser on Render static site
  ↓
Cloudflare Worker (optionguard-api)
  ↓
Read-only provider APIs / public feeds
```

The static site calls the Cloudflare Worker directly. The Worker permits the configured Render origin through CORS and retains a shared gateway secret for non-browser/internal callers.

### Cloudflare Worker configuration

```text
OPTIONGUARD_GATEWAY_SECRET=
OPTIONGUARD_ALLOWED_ORIGIN=https://optionguard-7l0c.onrender.com
PUBLIC_FEEDS_ENABLED=true
MARKETDATA_TOKEN=
TWELVE_DATA_API_KEY=
FINNHUB_API_KEY=
THE_NEWS_API_TOKEN=
CURRENTS_API_KEY=
FRED_API_KEY=
SEC_USER_AGENT=
```

Provider credential values are never returned by the status API.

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

If `expiration` is omitted, OptionGuard chooses an upcoming MarketData.app expiration, preferring approximately 30 DTE within a 14–60 day window.

`GET /api/monitor?symbol=NVDA` monitors the **underlying only** through Finnhub. It does not return an option execution quote and does not connect to a brokerage.

## Decision boundary

OptionGuard refuses to present stale historical option quotes as executable data. The planner stays at **WAIT** when it lacks a fresh options chain, even if historical options structure is available for research.

No endpoint in the production runtime places, modifies or cancels an order.

## Local verification

```bash
npm install
npm run typecheck
npm test
npm run build
npm start
```

GitHub Actions verifies typecheck, the full test suite, production build, health endpoint and browser-shell smoke test.
