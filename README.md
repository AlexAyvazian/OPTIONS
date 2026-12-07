# OPTIONS / OptionGuard

OptionGuard is a multi-source trading intelligence application built around a strict order of operations:

**raw provider evidence → freshness checks → explicit provider signals → synthesized analysis**

The browser UI and API preserve source disagreement and provider failures instead of hiding them behind a single opaque recommendation.

## Working application

The repository now includes:

- a browser trading-intelligence workspace
- `GET /api/analyze?symbol=NVDA`
- `GET /health`
- provider configuration/status reporting
- raw source-by-source evidence with expandable provider payloads
- realtime freshness gating
- explicit analyst/sentiment signal extraction
- bullish/bearish synthesis and conflict detection
- a runnable Node 24 server

## Integrated evidence providers

The current runtime supports:

- **Tradier** — live quotes, option expirations, option chains and Greeks
- **Alpaca** — SIP stock snapshots and OPRA option chains
- **Massive** — stock and option snapshots
- **Unusual Whales** — unusual options flow and market news
- **Intrinio** — realtime unusual options activity and option chains
- **Benzinga** — news, analyst consensus/actions and unusual options activity
- **Financial Modeling Prep** — stock news, analyst consensus and price targets
- **FRED** — macroeconomic series
- **SEC EDGAR** — company submissions and XBRL company facts

See [ARCHITECTURE.md](./ARCHITECTURE.md) for the system design.

## Configuration

Configure whichever feeds you have access to through environment variables:

```text
TRADIER_ACCESS_TOKEN=
ALPACA_API_KEY_ID=
ALPACA_API_SECRET=
MASSIVE_API_KEY=
UNUSUAL_WHALES_API_KEY=
INTRINIO_API_KEY=
BENZINGA_API_KEY=
FMP_API_KEY=
FRED_API_KEY=
SEC_USER_AGENT=
```

Providers without complete credentials remain visible as unconfigured and are skipped. Credential values are not returned by the provider-status API.

## Local run

```bash
npm install
npm run typecheck
npm test
npm run build
npm start
```

The server listens on `PORT` when provided and otherwise uses port `3000`.

For local credentials, set the environment variables in your shell before `npm start`. In deployment, this project uses Cloudflare for API keys/secrets and Render for hosting. The committed `.env.example` contains only the variables the application may consume; it does not define a Supabase dependency.

## API

A basic analysis request:

```text
GET /api/analyze?symbol=NVDA
```

Optional query parameters:

```text
expiration=2026-12-18
cik=320193
macro=DGS10,VIXCLS,FEDFUNDS
```

The response contains the normalized request, provider status, raw evidence snapshot, provider failures, freshness decisions, explicit directional signals, and synthesis result.

## Verification

GitHub Actions runs on pushes and pull requests and verifies:

```bash
npm install
npm run typecheck
npm test
npm run build
```

It also starts the compiled production server and smoke-tests the health endpoint and browser application route.

## Remaining major build areas

- additional planned provider adapters such as Finnhub and Alpha Vantage
- persistent evidence/history storage
- technical-indicator models with explicitly documented formulas
- catalyst/event normalization
- portfolio and position context
- trade-structure/risk modeling
- journal and outcome tracking
