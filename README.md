# OPTIONS / OptionGuard

OptionGuard is a multi-source trading intelligence application designed to show the trader the raw evidence first and the synthesized analysis second.

## Core principle

The app does **not** ask one market-data provider for a quote and then let AI guess. It deliberately combines overlapping sources across:

- live equity and options pricing
- options chains, Greeks, IV, open interest and volume
- unusual options activity and flow
- analyst ratings, price targets, upgrades and downgrades
- breaking news and catalysts
- SEC filings and fundamentals
- insider and government trading
- macroeconomic data
- technical indicators

Conflicts between sources are preserved and surfaced rather than hidden.

## Current foundation

The repository now contains the first source-normalization and synthesis contract plus unit tests. The initial synthesis engine:

- preserves the original raw source evidence
- tracks unique contributing providers
- weights directional evidence by signal strength and source confidence
- reports bullish and bearish evidence separately
- detects conflicting sources
- returns a transparent directional bias and confidence score

See [ARCHITECTURE.md](./ARCHITECTURE.md) for the system design.

## Provider configuration

Copy `.env.example` to your local environment configuration and add the credentials for the providers you activate. Never put production secrets directly in committed source files.

## Development

```bash
npm install
npm run typecheck
npm test
```

## Next build stages

1. Provider adapters and raw response storage
2. Live symbol workspace
3. Options-chain and flow intelligence
4. News / analyst / catalyst aggregation
5. SEC and fundamentals ingestion
6. Multi-source evidence dashboard
7. OptionGuard analysis/explanation layer
8. Journal and outcome tracking
