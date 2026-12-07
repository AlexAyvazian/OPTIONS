import { describe, expect, it } from "vitest";
import { deriveOptionsAnalysis } from "../src/intelligence/derived-options-analysis.js";
import type { ProviderEnvelope } from "../src/providers/types.js";

const envelope = (
  source: string,
  data: unknown,
): ProviderEnvelope<unknown> => ({
  source,
  category: "options-chain",
  retrievedAt: "2026-11-30T09:30:00.000Z",
  data,
  raw: { data },
});

describe("deriveOptionsAnalysis", () => {
  it("summarizes Tradier chain metrics without cross-provider double counting", () => {
    const result = deriveOptionsAnalysis(
      [
        envelope("Tradier", [
          {
            symbol: "NVDA261218C00200000",
            option_type: "call",
            strike: 200,
            expiration_date: "2026-12-18",
            bid: 9.9,
            ask: 10.1,
            volume: 100,
            open_interest: 1000,
            greeks: { delta: 0.52, gamma: 0.02, theta: -0.12, vega: 0.2, mid_iv: 0.3 },
          },
          {
            symbol: "NVDA261218P00200000",
            option_type: "put",
            strike: 200,
            expiration_date: "2026-12-18",
            bid: 9.8,
            ask: 10.2,
            volume: 80,
            open_interest: 1200,
            greeks: { delta: -0.48, gamma: 0.02, theta: -0.11, vega: 0.19, mid_iv: 0.32 },
          },
        ]),
      ],
      198.5,
    );

    expect(result.sources).toHaveLength(1);
    expect(result.sources[0]).toMatchObject({
      source: "Tradier",
      contractCount: 2,
      callCount: 1,
      putCount: 1,
      totalVolume: 180,
      totalOpenInterest: 2200,
      putCallVolumeRatio: 0.8,
      putCallOpenInterestRatio: 1.2,
      medianSpreadPct: 3,
      liquidity: "tight",
    });
    expect(result.sources[0].atmCall).toMatchObject({
      symbol: "NVDA261218C00200000",
      type: "call",
      strike: 200,
      bid: 9.9,
      ask: 10.1,
      mid: 10,
      iv: 0.3,
      delta: 0.52,
      spreadPct: 2,
    });
    expect(result.sources[0].atmPut).toMatchObject({
      symbol: "NVDA261218P00200000",
      type: "put",
      strike: 200,
      iv: 0.32,
      delta: -0.48,
      spreadPct: 4,
    });
  });

  it("normalizes Alpaca OCC symbols and snapshot fields", () => {
    const result = deriveOptionsAnalysis(
      [
        envelope("Alpaca", [
          {
            symbol: "NVDA261218C00200000",
            impliedVolatility: 0.41,
            greeks: { delta: 0.49, gamma: 0.02, theta: -0.13, vega: 0.22 },
            latestQuote: { bp: 8.9, ap: 9.1 },
            dailyBar: { v: 250 },
          },
          {
            symbol: "NVDA261218P00200000",
            impliedVolatility: 0.43,
            greeks: { delta: -0.51, gamma: 0.02, theta: -0.12, vega: 0.21 },
            latestQuote: { bp: 9.4, ap: 9.6 },
            dailyBar: { v: 300 },
          },
        ]),
      ],
      199,
    );

    expect(result.sources[0]).toMatchObject({
      source: "Alpaca",
      contractCount: 2,
      callCount: 1,
      putCount: 1,
      totalVolume: 550,
      totalOpenInterest: null,
      putCallVolumeRatio: 1.2,
      putCallOpenInterestRatio: null,
    });
    expect(result.sources[0].atmCall).toMatchObject({
      type: "call",
      strike: 200,
      expiration: "2026-12-18",
      iv: 0.41,
      delta: 0.49,
    });
  });

  it("normalizes Massive and Intrinio provider shapes", () => {
    const result = deriveOptionsAnalysis(
      [
        envelope("Massive", [
          {
            details: {
              ticker: "O:NVDA261218C00200000",
              contract_type: "call",
              expiration_date: "2026-12-18",
              strike_price: 200,
            },
            last_quote: { bid: 8.8, ask: 9.2 },
            day: { volume: 120 },
            open_interest: 900,
            implied_volatility: 0.4,
            greeks: { delta: 0.5 },
          },
        ]),
        envelope("Intrinio", [
          {
            option: {
              ticker: "NVDA",
              expiration: "2026-12-18",
              strike: 200,
              type: "put",
            },
            price: {
              bid: 9.1,
              ask: 9.5,
              volume: 140,
              open_interest: 1100,
            },
            stats: {
              implied_volatility: 0.42,
              delta: -0.49,
              gamma: 0.02,
              theta: -0.12,
              vega: 0.2,
            },
          },
        ]),
      ],
      199,
    );

    expect(result.sources.map((item) => item.source)).toEqual([
      "Massive",
      "Intrinio",
    ]);
    expect(result.sources[0].atmCall).toMatchObject({
      symbol: "O:NVDA261218C00200000",
      strike: 200,
      iv: 0.4,
      delta: 0.5,
    });
    expect(result.sources[1].atmPut).toMatchObject({
      type: "put",
      strike: 200,
      iv: 0.42,
      delta: -0.49,
      openInterest: 1100,
      volume: 140,
    });
  });

  it("computes cross-source medians from provider summaries rather than summed duplicated activity", () => {
    const result = deriveOptionsAnalysis(
      [
        envelope("Tradier", [
          { option_type: "call", strike: 100, bid: 4.9, ask: 5.1, volume: 100, open_interest: 1000 },
          { option_type: "put", strike: 100, bid: 4.9, ask: 5.1, volume: 50, open_interest: 500 },
        ]),
        envelope("Intrinio", [
          {
            option: { type: "call", strike: 100 },
            price: { bid: 4.8, ask: 5.2, volume: 200, open_interest: 2000 },
          },
          {
            option: { type: "put", strike: 100 },
            price: { bid: 4.8, ask: 5.2, volume: 300, open_interest: 3000 },
          },
        ]),
      ],
      100,
    );

    expect(result.crossSource).toEqual({
      sourceCount: 2,
      medianPutCallVolumeRatio: 1,
      medianPutCallOpenInterestRatio: 1,
      medianSpreadPct: 6,
    });
  });


  it("ranks directional contracts by executable spread, delta, volume and open interest instead of blindly choosing ATM", () => {
    const result = deriveOptionsAnalysis(
      [
        envelope("Tradier", [
          {
            symbol: "NVDA261218C00200000",
            option_type: "call",
            strike: 200,
            expiration_date: "2026-12-18",
            bid: 4.55,
            ask: 5.45,
            volume: 8,
            open_interest: 40,
            greeks: { delta: 0.50, mid_iv: 0.40 },
          },
          {
            symbol: "NVDA261218C00195000",
            option_type: "call",
            strike: 195,
            expiration_date: "2026-12-18",
            bid: 7.85,
            ask: 8.10,
            volume: 850,
            open_interest: 4200,
            greeks: { delta: 0.62, mid_iv: 0.39 },
          },
        ]),
      ],
      199,
    );

    expect(result.sources[0].atmCall?.strike).toBe(200);
    expect(result.sources[0].bestCall).toMatchObject({
      strike: 195,
      spreadPct: 3.134796,
      delta: 0.62,
      volume: 850,
      openInterest: 4200,
    });
    expect(result.sources[0].bestCallScore).toBeGreaterThan(80);
  });

  it("ignores invalid quotes and returns unavailable metrics instead of manufacturing values", () => {
    const result = deriveOptionsAnalysis(
      [
        envelope("Tradier", [
          { option_type: "call", strike: 100, bid: 0, ask: 0, volume: 0, open_interest: 0 },
        ]),
      ],
      null,
    );

    expect(result.sources[0]).toMatchObject({
      totalVolume: 0,
      totalOpenInterest: 0,
      putCallVolumeRatio: null,
      putCallOpenInterestRatio: null,
      medianSpreadPct: null,
      liquidity: "unavailable",
      atmCall: null,
      atmPut: null,
    });
    expect(result.crossSource).toEqual({
      sourceCount: 1,
      medianPutCallVolumeRatio: null,
      medianPutCallOpenInterestRatio: null,
      medianSpreadPct: null,
    });
  });
});
