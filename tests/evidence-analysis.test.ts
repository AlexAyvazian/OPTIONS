import { describe, expect, it } from "vitest";
import {
  analyzeEvidence,
  deriveSignalsFromEvidence,
} from "../src/intelligence/evidence-analysis.js";
import type { ProviderEnvelope } from "../src/providers/types.js";

const now = new Date("2026-11-30T08:00:00.000Z");

const envelope = (
  source: string,
  category: ProviderEnvelope<unknown>["category"],
  data: unknown,
): ProviderEnvelope<unknown> => ({
  source,
  category,
  retrievedAt: "2026-11-30T08:00:00.000Z",
  data,
  raw: { data },
});

describe("deriveSignalsFromEvidence", () => {
  it("derives a bullish FMP analyst signal from the source-reported consensus and vote mix", () => {
    const evidence = [
      envelope("Financial Modeling Prep", "analyst-ratings", [
        {
          symbol: "NVDA",
          strongBuy: 10,
          buy: 60,
          hold: 25,
          sell: 5,
          strongSell: 0,
          consensus: "Buy",
        },
      ]),
    ];

    const signals = deriveSignalsFromEvidence(evidence);

    expect(signals).toHaveLength(1);
    expect(signals[0]).toMatchObject({
      source: "Financial Modeling Prep",
      category: "analyst-ratings",
      direction: "bullish",
      strength: 0.7,
      confidence: 1,
      timestamp: "2026-11-30T08:00:00.000Z",
    });
    expect(signals[0].raw).toEqual({
      method: "source-reported analyst consensus",
      evidence: evidence[0].data,
    });
  });

  it("maps Hold analyst consensus to neutral without inventing a bullish or bearish recommendation", () => {
    const signals = deriveSignalsFromEvidence([
      envelope("Financial Modeling Prep", "analyst-ratings", [
        {
          symbol: "AAPL",
          strongBuy: 10,
          buy: 20,
          hold: 50,
          sell: 15,
          strongSell: 5,
          consensus: "Hold",
        },
      ]),
    ]);

    expect(signals[0]).toMatchObject({
      direction: "neutral",
      strength: 0.5,
      confidence: 1,
    });
  });


  it("derives a Finnhub analyst signal from published recommendation counts", () => {
    const evidence = envelope("Finnhub", "analyst-ratings", [
      {
        symbol: "NVDA",
        strongBuy: 10,
        buy: 60,
        hold: 25,
        sell: 5,
        strongSell: 0,
        period: "2026-11-01",
      },
    ]);

    const signals = deriveSignalsFromEvidence([evidence]);

    expect(signals).toHaveLength(1);
    expect(signals[0]).toMatchObject({
      source: "Finnhub",
      category: "analyst-ratings",
      direction: "bullish",
      strength: 0.7,
      confidence: 1,
      timestamp: "2026-11-30T08:00:00.000Z",
    });
    expect(signals[0].raw).toEqual({
      method: "source-reported recommendation counts",
      evidence: evidence.data,
    });
  });


  it("derives Finnhub's aggregate technical signal from its published signal and counts", () => {
    const evidence = envelope("Finnhub", "technical-analysis", [
      {
        technicalAnalysis: {
          count: { buy: 70, neutral: 20, sell: 10 },
          signal: "buy",
        },
        trend: { adx: 28, trending: true },
      },
    ]);

    const signals = deriveSignalsFromEvidence([evidence]);

    expect(signals).toHaveLength(1);
    expect(signals[0]).toMatchObject({
      source: "Finnhub",
      category: "technical-analysis",
      direction: "bullish",
      strength: 0.7,
      confidence: 1,
      timestamp: "2026-11-30T08:00:00.000Z",
    });
    expect(signals[0].raw).toEqual({
      method: "source-reported aggregate technical signal",
      evidence: evidence.data,
    });
  });

  it("derives Finnhub news sentiment from published bullish and bearish percentages", () => {
    const evidence = envelope("Finnhub", "news-sentiment", [
      {
        sentiment: {
          bullishPercent: 0.75,
          bearishPercent: 0.25,
        },
        symbol: "NVDA",
      },
    ]);

    const signals = deriveSignalsFromEvidence([evidence]);

    expect(signals).toHaveLength(1);
    expect(signals[0]).toMatchObject({
      source: "Finnhub",
      category: "news-sentiment",
      direction: "bullish",
      strength: 0.5,
      confidence: 1,
      timestamp: "2026-11-30T08:00:00.000Z",
    });
    expect(signals[0].raw).toEqual({
      method: "source-reported news sentiment percentages",
      evidence: evidence.data,
    });
  });

  it("does not turn support/resistance levels into a directional provider recommendation", () => {
    const signals = deriveSignalsFromEvidence([
      envelope("Finnhub", "support-resistance", [
        { levels: [180, 190, 205] },
      ]),
    ]);

    expect(signals).toEqual([]);
  });

  it("aggregates Intrinio source-reported flow sentiment by trade value", () => {
    const evidence = envelope("Intrinio", "options-flow", [
      {
        symbol: "NVDA",
        timestamp: "2026-11-30T07:59:30.000Z",
        sentiment: "Bullish",
        total_value: 1_500_000,
      },
      {
        symbol: "NVDA",
        timestamp: "2026-11-30T07:59:25.000Z",
        sentiment: "Bearish",
        total_value: 500_000,
      },
      {
        symbol: "NVDA",
        timestamp: "2026-11-30T07:59:20.000Z",
        sentiment: "Neutral",
        total_value: 500_000,
      },
    ]);

    const signals = deriveSignalsFromEvidence([evidence]);

    expect(signals).toHaveLength(1);
    expect(signals[0]).toMatchObject({
      source: "Intrinio",
      category: "options-flow",
      direction: "bullish",
      strength: 0.5,
      confidence: 0.8,
      timestamp: "2026-11-30T07:59:30.000Z",
    });
    expect(signals[0].raw).toEqual({
      method: "source-reported sentiment weighted by total_value",
      evidence: evidence.data,
    });
  });


  it("derives Benzinga analyst consensus from source-reported rating distribution", () => {
    const evidence = envelope("Benzinga", "analyst-ratings", [
      {
        consensus_rating: "BUY",
        aggregate_ratings: {
          strong_buy: 7,
          buy: 12,
          hold: 5,
          sell: 2,
          strong_sell: 0,
        },
        updated_at: "2026-11-30T07:58:00Z",
      },
    ]);

    const signals = deriveSignalsFromEvidence([evidence]);

    expect(signals).toHaveLength(1);
    expect(signals[0]).toMatchObject({
      source: "Benzinga",
      category: "analyst-ratings",
      direction: "bullish",
      strength: 19 / 26,
      confidence: 1,
    });
    expect(signals[0].raw).toEqual({
      method: "source-reported analyst consensus",
      evidence: evidence.data,
    });
  });

  it("aggregates Benzinga source-reported unusual-options sentiment by cost basis", () => {
    const evidence = envelope("Benzinga", "options-flow", [
      {
        ticker: "NVDA",
        sentiment: "BULLISH",
        cost_basis: "900000",
        updated: Math.floor(Date.parse("2026-11-30T07:59:40Z") / 1000),
      },
      {
        ticker: "NVDA",
        sentiment: "BEARISH",
        cost_basis: "300000",
        updated: Math.floor(Date.parse("2026-11-30T07:59:35Z") / 1000),
      },
      {
        ticker: "NVDA",
        sentiment: "NEUTRAL",
        cost_basis: "300000",
        updated: Math.floor(Date.parse("2026-11-30T07:59:30Z") / 1000),
      },
    ]);

    const signals = deriveSignalsFromEvidence([evidence]);

    expect(signals).toHaveLength(1);
    expect(signals[0]).toMatchObject({
      source: "Benzinga",
      category: "options-flow",
      direction: "bullish",
      strength: 0.5,
      confidence: 0.8,
      timestamp: "2026-11-30T07:59:40.000Z",
    });
    expect(signals[0].raw).toEqual({
      method: "source-reported sentiment weighted by cost_basis",
      evidence: evidence.data,
    });
  });


  it("derives Alpha Vantage news sentiment only from its ticker-specific published labels", () => {
    const evidence = envelope("Alpha Vantage", "news-sentiment", [
      {
        time_published: "20261130T073000",
        ticker_sentiment: [
          {
            ticker: "NVDA",
            relevance_score: "0.8",
            ticker_sentiment_score: "0.35",
            ticker_sentiment_label: "Bullish",
          },
        ],
      },
      {
        time_published: "20261130T072500",
        ticker_sentiment: [
          {
            ticker: "NVDA",
            relevance_score: "0.2",
            ticker_sentiment_score: "-0.2",
            ticker_sentiment_label: "Somewhat-Bearish",
          },
        ],
      },
    ]);

    const signals = deriveSignalsFromEvidence([evidence]);

    expect(signals).toHaveLength(1);
    expect(signals[0]).toMatchObject({
      source: "Alpha Vantage",
      category: "news-sentiment",
      direction: "bullish",
      strength: 0.6,
      confidence: 1,
      timestamp: "2026-11-30T08:00:00.000Z",
    });
    expect(signals[0].raw).toEqual({
      method: "source-reported ticker sentiment labels weighted by relevance",
      evidence: evidence.data,
    });
  });

  it("does not misrepresent Alpha Vantage RSI as a provider recommendation", () => {
    const signals = deriveSignalsFromEvidence([
      envelope("Alpha Vantage", "technical-indicator", [
        { timestamp: "2026-11-30T07:55:00.000Z", rsi: 75 },
      ]),
    ]);

    expect(signals).toEqual([]);
  });

  it("does not manufacture directional signals from raw market or option-chain evidence", () => {
    const signals = deriveSignalsFromEvidence([
      envelope("Alpaca", "live-market", [
        {
          symbol: "NVDA",
          latestTrade: { p: 190, t: "2026-11-30T07:59:58.000Z" },
        },
      ]),
      envelope("Massive", "options-chain", [
        {
          details: { ticker: "O:NVDA261218C00200000" },
          implied_volatility: 0.42,
        },
      ]),
    ]);

    expect(signals).toEqual([]);
  });
});

describe("analyzeEvidence", () => {
  it("excludes stale realtime sentiment before signal derivation and synthesis", () => {
    const evidence = [
      envelope("Intrinio", "options-flow", [
        {
          symbol: "NVDA",
          timestamp: "2026-11-30T07:50:00.000Z",
          sentiment: "Bearish",
          total_value: 2_000_000,
        },
      ]),
      envelope("Financial Modeling Prep", "analyst-ratings", [
        {
          symbol: "NVDA",
          strongBuy: 20,
          buy: 60,
          hold: 20,
          sell: 0,
          strongSell: 0,
          consensus: "Buy",
        },
      ]),
    ];

    const analysis = analyzeEvidence(evidence, now);

    expect(analysis.decisionEvidence.map((item) => item.source)).toEqual([
      "Financial Modeling Prep",
    ]);
    expect(analysis.rejectedRealtime).toHaveLength(1);
    expect(analysis.rejectedRealtime[0].freshness).toMatchObject({
      source: "Intrinio",
      status: "stale",
    });
    expect(analysis.signals).toHaveLength(1);
    expect(analysis.synthesis).toMatchObject({
      sources: ["Financial Modeling Prep"],
      bullishScore: 100,
      bearishScore: 0,
      bias: "bullish",
      conflict: false,
    });
  });

  it("surfaces conflict when fresh explicit provider signals disagree", () => {
    const evidence = [
      envelope("Intrinio", "options-flow", [
        {
          symbol: "NVDA",
          timestamp: "2026-11-30T07:59:30.000Z",
          sentiment: "Bearish",
          total_value: 1_000_000,
        },
      ]),
      envelope("Financial Modeling Prep", "analyst-ratings", [
        {
          symbol: "NVDA",
          strongBuy: 20,
          buy: 60,
          hold: 20,
          sell: 0,
          strongSell: 0,
          consensus: "Buy",
        },
      ]),
    ];

    const analysis = analyzeEvidence(evidence, now);

    expect(analysis.signals.map((signal) => ({
      source: signal.source,
      direction: signal.direction,
    }))).toEqual([
      { source: "Intrinio", direction: "bearish" },
      { source: "Financial Modeling Prep", direction: "bullish" },
    ]);
    expect(analysis.synthesis.conflict).toBe(true);
    expect(analysis.synthesis.sources).toEqual([
      "Intrinio",
      "Financial Modeling Prep",
    ]);
  });
});
