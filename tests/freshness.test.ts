import { describe, expect, it } from "vitest";
import {
  assessEvidenceFreshness,
  partitionDecisionEvidence,
} from "../src/intelligence/freshness.js";
import type { ProviderEnvelope } from "../src/providers/types.js";

const now = new Date("2026-11-30T07:30:00.000Z");

const envelope = (
  source: string,
  category: ProviderEnvelope<unknown>["category"],
  data: unknown,
): ProviderEnvelope<unknown> => ({
  source,
  category,
  retrievedAt: "2026-11-30T07:30:00.000Z",
  data,
  raw: { data },
});

describe("assessEvidenceFreshness", () => {
  it("marks a recent Alpaca SIP snapshot fresh from the provider event timestamp", () => {
    const result = assessEvidenceFreshness(
      envelope("Alpaca", "live-market", [
        {
          symbol: "NVDA",
          latestTrade: { t: "2026-11-30T07:29:55.000Z", p: 190.12 },
          latestQuote: { t: "2026-11-30T07:29:56.000Z", bp: 190.1, ap: 190.15 },
        },
      ]),
      now,
    );

    expect(result).toMatchObject({
      source: "Alpaca",
      category: "live-market",
      status: "fresh",
      observedAt: "2026-11-30T07:29:56.000Z",
      ageMs: 4000,
      maxAgeMs: 30000,
    });
  });

  it("marks a 15-minute-delayed Massive stock snapshot stale using epoch timestamps", () => {
    const delayedMs = Date.parse("2026-11-30T07:15:00.000Z");
    const result = assessEvidenceFreshness(
      envelope("Massive", "live-market", [
        {
          ticker: "NVDA",
          updated: delayedMs * 1_000_000,
          lastTrade: { t: delayedMs * 1_000_000 },
        },
      ]),
      now,
    );

    expect(result.status).toBe("stale");
    expect(result.observedAt).toBe("2026-11-30T07:15:00.000Z");
    expect(result.ageMs).toBe(15 * 60 * 1000);
  });

  it("marks free MarketData option snapshots stale from their provider update time", () => {
    const updated = Math.floor(Date.parse("2026-11-29T21:00:00.000Z") / 1000);
    const result = assessEvidenceFreshness(
      envelope("MarketData.app", "options-chain", [
        { symbol: "SPY261218C00600000", updated },
      ]),
      now,
    );

    expect(result.status).toBe("stale");
    expect(result.observedAt).toBe("2026-11-29T21:00:00.000Z");
  });


  it("uses Finnhub quote epoch seconds for live-market freshness", () => {
    const quoteTime = Math.floor(
      Date.parse("2026-11-30T07:29:55.000Z") / 1000,
    );
    const result = assessEvidenceFreshness(
      envelope("Finnhub", "live-market", [
        { symbol: "NVDA", c: 190.12, t: quoteTime },
      ]),
      now,
    );

    expect(result.status).toBe("fresh");
    expect(result.observedAt).toBe("2026-11-30T07:29:55.000Z");
    expect(result.ageMs).toBe(5000);
  });

  it("uses Intrinio unusual-activity timestamps for options-flow freshness", () => {
    const result = assessEvidenceFreshness(
      envelope("Intrinio", "options-flow", [
        {
          symbol: "NVDA",
          timestamp: "2026-11-30T07:29:10.000Z",
          type: "sweep",
        },
      ]),
      now,
    );

    expect(result.status).toBe("fresh");
    expect(result.maxAgeMs).toBe(120000);
    expect(result.ageMs).toBe(50000);
  });

  it("uses Unusual Whales created_at and marks old flow stale", () => {
    const result = assessEvidenceFreshness(
      envelope("Unusual Whales", "options-flow", [
        {
          ticker: "NVDA",
          created_at: "2026-11-30T07:25:00.000Z",
        },
      ]),
      now,
    );

    expect(result.status).toBe("stale");
    expect(result.observedAt).toBe("2026-11-30T07:25:00.000Z");
  });


  it("uses Benzinga updated epoch time for unusual-options freshness", () => {
    const updated = Math.floor(Date.parse("2026-11-30T07:29:20.000Z") / 1000);
    const result = assessEvidenceFreshness(
      envelope("Benzinga", "options-flow", [
        {
          ticker: "NVDA",
          sentiment: "BULLISH",
          cost_basis: "450000",
          updated,
        },
      ]),
      now,
    );

    expect(result.status).toBe("fresh");
    expect(result.observedAt).toBe("2026-11-30T07:29:20.000Z");
    expect(result.ageMs).toBe(40000);
  });

  it("marks realtime-sensitive evidence unknown when the provider event time is missing", () => {
    const result = assessEvidenceFreshness(
      envelope("Massive", "options-chain", [
        {
          details: { ticker: "O:NVDA261218C00200000" },
          implied_volatility: 0.42,
        },
      ]),
      now,
    );

    expect(result.status).toBe("unknown");
    expect(result.observedAt).toBeNull();
    expect(result.ageMs).toBeNull();
  });

  it("rejects materially future-dated provider timestamps instead of calling them fresh", () => {
    const result = assessEvidenceFreshness(
      envelope("Alpaca", "live-market", [
        {
          latestTrade: { t: "2026-11-30T07:31:00.000Z" },
        },
      ]),
      now,
    );

    expect(result.status).toBe("future");
    expect(result.ageMs).toBe(-60000);
  });


  it("gates Alpha Vantage realtime RSI by the indicator timestamp", () => {
    const result = assessEvidenceFreshness(
      envelope("Alpha Vantage", "technical-indicator", [
        { timestamp: "2026-11-30T07:25:00.000Z", rsi: 68.5 },
      ]),
      now,
    );

    expect(result).toMatchObject({
      status: "fresh",
      observedAt: "2026-11-30T07:25:00.000Z",
      ageMs: 300000,
      maxAgeMs: 600000,
    });
  });

  it("rejects stale Alpha Vantage RSI from the decision-eligible set", () => {
    const evidence = envelope("Alpha Vantage", "technical-indicator", [
      { timestamp: "2026-11-30T07:10:00.000Z", rsi: 75 },
    ]);

    const result = partitionDecisionEvidence([evidence], now);

    expect(result.eligible).toEqual([]);
    expect(result.rejected[0].freshness.status).toBe("stale");
  });

  it("marks non-realtime evidence not-applicable rather than stale", () => {
    const result = assessEvidenceFreshness(
      envelope("Financial Modeling Prep", "analyst-ratings", [
        { symbol: "NVDA", consensus: "Buy" },
      ]),
      now,
    );

    expect(result).toMatchObject({
      status: "not-applicable",
      observedAt: null,
      ageMs: null,
      maxAgeMs: null,
    });
  });
});

describe("partitionDecisionEvidence", () => {
  it("keeps fresh realtime evidence and non-realtime context, while rejecting stale or unverifiable realtime data", () => {
    const evidence = [
      envelope("Alpaca", "live-market", [
        { latestTrade: { t: "2026-11-30T07:29:58.000Z" } },
      ]),
      envelope("Massive", "live-market", [
        { updated: Date.parse("2026-11-30T07:10:00.000Z") * 1_000_000 },
      ]),
      envelope("MarketData.app", "options-chain", [
        {
          symbol: "NVDA261218C00200000",
          updated: Math.floor(Date.parse("2026-11-30T07:00:00.000Z") / 1000),
        },
      ]),
      envelope("Financial Modeling Prep", "analyst-ratings", [
        { symbol: "NVDA", consensus: "Buy" },
      ]),
    ];

    const result = partitionDecisionEvidence(evidence, now);

    expect(result.eligible.map((item) => item.source)).toEqual([
      "Alpaca",
      "Financial Modeling Prep",
    ]);
    expect(result.rejected.map((item) => ({
      source: item.evidence.source,
      status: item.freshness.status,
    }))).toEqual([
      { source: "Massive", status: "stale" },
      { source: "MarketData.app", status: "stale" },
    ]);
  });
});
