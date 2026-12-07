# OptionGuard architecture

OptionGuard is a multi-source options decision-support system. Raw provider evidence, OptionGuard-derived calculations, and the final trade plan are separate layers.

## Production topology

```text
Browser
  ↓
Render web service
  ↓
Cloudflare Worker gateway
  ↓
Free provider APIs + keyless public feeds
```

Render receives only the Cloudflare Worker URL and one shared gateway secret. Provider credentials live in Cloudflare Worker secrets.

The Worker entrypoint is `src/cloudflare/worker.ts`. It requires `x-optionguard-gateway-secret` for analysis requests.

## Evidence flow

1. **Ingest** provider-native data with source and retrieval timestamps.
2. **Preserve raw evidence** so the browser can show the provider payload or original public post.
3. **Freshness gate** realtime market, chain and bar evidence.
4. **Extract source-reported directional signals** only where the provider actually reported a direction/recommendation.
5. **Derive technical context** separately from raw 5-minute bars.
6. **Derive social catalyst exposure** separately while retaining the exact post text.
7. **Normalize options** for spread/liquidity/ATM contract inspection without summing overlapping providers.
8. **Build the trade plan** from fresh market price, source synthesis, technical confirmation, social/event risk, options liquidity and optional account risk budget.

## Active free-first sources

- Primary live equities/options: Tradier
- Technical bars: Twelve Data
- Quote/news/analyst recommendations: Finnhub free-path endpoints
- Independent news: The News API, Currents, GDELT
- Direct social/public announcements: best-effort public Truth Social reader
- Filings/fundamentals: SEC EDGAR
- Macro: FRED
- Insider filing activity: official SEC Form 4 / 4-A filing metadata
- Congressional disclosures: keyless Bargo Congress feed derived from official STOCK Act filings

Paid-only adapters are not instantiated by the production provider runtime. FMP is also excluded because the exact ownership/congressional endpoint entitlement was not verified as free.

## Free-only guardrails

The production runtime does not activate:

- Alpaca SIP/OPRA paid feeds
- Massive realtime paid options feeds
- Unusual Whales paid API
- Intrinio paid API
- Benzinga paid API
- Alpha Vantage premium realtime endpoints
- OpenAI API

Legacy adapter files may remain for historical/regression reference, but they do not appear in the active provider status list or evidence snapshot.

## Evidence model

Every raw evidence block retains:

- provider/source
- category
- retrieval timestamp
- normalized data used internally
- raw provider payload

Every directional signal separately retains:

- provider/source
- category
- direction
- strength
- confidence
- timestamp
- the evidence/method that produced the normalized signal

OptionGuard-derived values are never relabeled as provider recommendations.

## Trade-plan rules

The deterministic planner emits:

- `enter`
- `wait`
- `reject`

and, when evidence permits:

- bullish/bearish direction
- selected call/put
- strike and expiration
- executable ask
- premium-at-risk / max loss for a long option
- breakeven
- underlying entry reference
- technical stop/invalidation
- technical target
- optional position size from account size and configured risk percent
- reasons
- warnings
- missing evidence

The contract-selection rule is intentionally transparent: rank freshness-eligible directional contracts by executable spread, delta fit, volume, open interest, and moneyness; use nearest-to-money only as a fallback.

## Social catalyst layer

The social layer is first-class evidence rather than ordinary news.

For public posts it retains:

- author handle/name
- exact normalized post text
- exact post timestamp
- source URL
- age
- OptionGuard-derived topic tags
- OptionGuard-derived potentially affected tickers/sectors
- catalyst severity

Fresh high-severity social catalysts can force a trade from ENTER to WAIT to avoid chasing an initial reaction.

The Truth Social integration uses a best-effort public Mastodon-style read and is failure-isolated. It must not be described as a guaranteed official free Truth Social API.

## Technical layer

Twelve Data 5-minute bars are used to calculate, inside OptionGuard:

- EMA 9
- EMA 21
- RSI 14
- MACD 12/26/9
- rolling 78-bar VWAP
- 20-bar support
- 20-bar resistance

These are OptionGuard calculations. They are not provider recommendations.

## Automatic context

When the user does not supply an options expiration, Tradier expirations are inspected and OptionGuard prefers a roughly 30-DTE expiration inside a 14–60 day window.

When macro series are not supplied, the default FRED set is:

- DGS10
- VIXCLS
- FEDFUNDS

When SEC is configured and no CIK is supplied, OptionGuard resolves the ticker against the official SEC company ticker map.

## Decision-support boundary

OptionGuard does not autonomously place trades. It produces inspectable evidence, risk context, and a trade plan. A user must still decide whether to act.
