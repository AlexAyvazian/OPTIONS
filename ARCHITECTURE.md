# OptionGuard architecture

OptionGuard is an **insight-only, multi-source options decision-support system**. It has no brokerage connection and no order-placement path. Provider evidence, OptionGuard-derived calculations, historical options context and the final decision-support output are separate layers.

## Production topology

```text
Render static site
  ↓ HTTPS / CORS
Cloudflare Worker: optionguard-api
  ↓
Read-only provider APIs + public feeds
```

The Worker entrypoint is `src/cloudflare/worker.ts`. Browser calls are permitted only from the configured `OPTIONGUARD_ALLOWED_ORIGIN`; non-browser/internal calls can use `OPTIONGUARD_GATEWAY_SECRET`.

## Analysis flow

1. Normalize the ticker and optional analysis parameters.
2. Collect current underlying/technical/news/public-event evidence from configured read-only providers.
3. Collect MarketData.app free-plan options expirations and historical options-chain structure.
4. Assess time-sensitive evidence with the freshness gate.
5. Keep stale historical options data out of decision-eligible evidence.
6. Derive technical context, source synthesis, news/social catalysts and ownership activity.
7. Derive options structure/liquidity summaries from the historical chain without treating those quotes as executable.
8. Build a conservative decision-support result. Missing fresh options data forces `WAIT`; stale free-plan options data never becomes an executable contract recommendation.
9. Sanitize the public response so MarketData.app raw option rows are not redistributed.

## Active production sources

- Historical options structure: MarketData.app
- Current underlying quote, company news and analyst trends: Finnhub
- 5-minute bars: Twelve Data
- News: The News API, Currents, GDELT
- Public announcements: Truth Social public reader
- Macro: FRED
- Filings/company facts: SEC EDGAR
- Congressional disclosures: Bargo Congress

No brokerage/order API is instantiated by `createProviderRuntime`.

## MarketData.app boundary

The free MarketData.app path is used as historical research context. Its option-chain timestamps are assessed by the normal freshness system and are expected to be stale relative to realtime execution thresholds.

The public API may expose **derived aggregate results** such as contract counts, put/call ratios and aggregate spread/liquidity classifications, but it must not expose the raw MarketData.app option rows or raw payload.

## Current-context monitor

`/api/monitor` uses Finnhub to refresh the underlying quote only. It returns:

- current underlying last price and timestamp
- freshness state
- `option: null`
- `optionQuoteAvailable: false`

This endpoint does not monitor an option execution quote and cannot place a trade.

## Decision boundary

OptionGuard-derived values are never relabeled as provider recommendations.

The decision-support layer can use current underlying price, source synthesis, technical confirmation, event/news context and fresh evidence. Historical MarketData.app option structure remains visible as research context but does not satisfy the fresh-chain requirement.

No endpoint places, modifies or cancels a securities order. The user independently decides what to do in their own brokerage.

## Security and deployment

Provider credentials are Cloudflare Worker bindings/secrets, not browser values. The static frontend never receives provider credentials or the gateway secret.

`PUBLIC_FEEDS_ENABLED=true` controls keyless public feeds. The Render static origin is explicitly configured in `OPTIONGUARD_ALLOWED_ORIGIN`.

GitHub Actions typechecks, tests, builds and creates the deployable Worker bundle before production deployment.
