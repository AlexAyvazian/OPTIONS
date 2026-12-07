# OptionGuard architecture

OptionGuard is a multi-source trading intelligence system. Its core rule is that raw source evidence and synthesized analysis are separate products.

## Data flow

1. **Ingest** provider-native data with source and retrieval timestamps.
2. **Preserve raw evidence** so the UI can show exactly what each provider reported.
3. **Normalize** provider-specific fields into common market, options, analyst, news, catalyst, fundamentals, flow, and macro signal contracts.
4. **Score each signal** with a direction, strength, and confidence value.
5. **Synthesize** normalized signals without deleting disagreement.
6. **Explain** the final bias, confidence, conflicts, catalysts, and risks with links back to source evidence.

## Source layers

- Live equities/options: Tradier, Alpaca, Massive
- Options flow / positioning: Unusual Whales, Intrinio, Benzinga
- Analyst ratings / news / catalysts: Benzinga, Finnhub, Financial Modeling Prep, Alpha Vantage
- Fundamentals / filings: SEC EDGAR, Financial Modeling Prep, Finnhub
- Macro: FRED and economic calendars
- AI reasoning: OpenAI
- API keys / secrets: Cloudflare
- Hosting: Render

## Non-negotiable evidence model

Every normalized signal retains:

- provider/source
- category
- retrieval timestamp
- raw provider payload
- normalized direction
- normalized strength
- normalized confidence

The application must never silently replace conflicting provider signals with a single opaque answer.

## Decision-support boundary

The first version produces evidence, bias, conflict detection, scenario analysis, and risk-aware trade structure ideas. It does not autonomously place trades.
