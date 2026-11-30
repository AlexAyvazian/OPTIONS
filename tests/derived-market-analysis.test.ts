import { describe, expect, it } from "vitest";
import { deriveMarketAnalysis } from "../src/intelligence/derived-market-analysis.js";
import type { ProviderEnvelope } from "../src/providers/types.js";

const envelope = (
  source: string,
  category: ProviderEnvelope<unknown>["category"],
  data: unknown,
): ProviderEnvelope<unknown> => ({
  source,
  category,
  retrievedAt: "2026-11-30T09:00:00.000Z",
  data,
  raw: { data },
});

describe("deriveMarketAnalysis", () => {
  it("builds a reference price from fresh multi-provider live-market evidence", () => {
    const result = deriveMarketAnalysis([
      envelope("Tradier", "live-market", [{ symbol: "NVDA", last: 100 }]),
      envelope("Alpaca", "live-market", [
        { symbol: "NVDA", latestTrade: { p: 100 } },
      ]),
      envelope("Massive", "live-market", [
        { ticker: "NVDA", lastTrade: { p: 100.2 } },
      ]),
      envelope("Finnhub", "live-market", [{ symbol: "NVDA", c: 100 }]),
    ]);

    expect(result.livePrice.referencePrice).toBe(100);
    expect(result.livePrice.sourceCount).toBe(4);
    expect(result.livePrice.agreement).toBe("aligned");
    expect(result.livePrice.thresholdPct).toBe(0.25);
    expect(result.livePrice.points).toEqual([
      { source: "Tradier", price: 100, field: "last" },
      { source: "Alpaca", price: 100, field: "latestTrade.p" },
      { source: "Massive", price: 100.2, field: "lastTrade.p" },
      { source: "Finnhub", price: 100, field: "c" },
    ]);
    expect(result.livePrice.maxDeviationPct).toBeCloseTo(0.2, 6);
  });

  it("flags materially divergent live price feeds without choosing one provider as truth", () => {
    const result = deriveMarketAnalysis([
      envelope("Tradier", "live-market", [{ last: 100 }]),
      envelope("Finnhub", "live-market", [{ c: 102 }]),
    ]);

    expect(result.livePrice.referencePrice).toBe(101);
    expect(result.livePrice.agreement).toBe("divergent");
    expect(result.livePrice.maxDeviationPct).toBeCloseTo(0.990099, 6);
  });

  it("keeps a single live feed usable but labels agreement as single-source", () => {
    const result = deriveMarketAnalysis([
      envelope("Finnhub", "live-market", [{ c: 190.12 }]),
    ]);

    expect(result.livePrice).toMatchObject({
      referencePrice: 190.12,
      sourceCount: 1,
      agreement: "single-source",
      maxDeviationPct: 0,
    });
  });

  it("derives median analyst target upside from independent provider target fields", () => {
    const result = deriveMarketAnalysis([
      envelope("Tradier", "live-market", [{ last: 100 }]),
      envelope("Financial Modeling Prep", "price-targets", [
        { targetConsensus: 120, targetMedian: 121 },
      ]),
      envelope("Finnhub", "price-targets", [
        { targetMean: 122, targetMedian: 123 },
      ]),
      envelope("Benzinga", "analyst-ratings", [
        { consensus_price_target: 118, consensus_rating: "BUY" },
      ]),
    ]);

    expect(result.priceTarget.points).toEqual([
      {
        source: "Financial Modeling Prep",
        target: 120,
        field: "targetConsensus",
      },
      { source: "Finnhub", target: 122, field: "targetMean" },
      {
        source: "Benzinga",
        target: 118,
        field: "consensus_price_target",
      },
    ]);
    expect(result.priceTarget.medianTarget).toBe(120);
    expect(result.priceTarget.referencePrice).toBe(100);
    expect(result.priceTarget.upsidePct).toBe(20);
    expect(result.priceTarget.direction).toBe("bullish");
    expect(result.priceTarget.thresholdPct).toBe(5);
    expect(result.priceTarget.sourceCount).toBe(3);
  });

  it("labels target-derived direction bearish or neutral using the explicit threshold", () => {
    const bearish = deriveMarketAnalysis([
      envelope("Finnhub", "live-market", [{ c: 100 }]),
      envelope("Finnhub", "price-targets", [{ targetMean: 90 }]),
    ]);
    expect(bearish.priceTarget).toMatchObject({
      upsidePct: -10,
      direction: "bearish",
      thresholdPct: 5,
    });

    const neutral = deriveMarketAnalysis([
      envelope("Finnhub", "live-market", [{ c: 100 }]),
      envelope("Finnhub", "price-targets", [{ targetMean: 104 }]),
    ]);
    expect(neutral.priceTarget).toMatchObject({
      upsidePct: 4,
      direction: "neutral",
      thresholdPct: 5,
    });
  });

  it("does not invent a target direction when there is no eligible live reference price", () => {
    const result = deriveMarketAnalysis([
      envelope("Finnhub", "price-targets", [{ targetMean: 220 }]),
    ]);

    expect(result.livePrice.referencePrice).toBeNull();
    expect(result.livePrice.agreement).toBe("unavailable");
    expect(result.priceTarget).toMatchObject({
      medianTarget: 220,
      referencePrice: null,
      upsidePct: null,
      direction: "unavailable",
    });
  });


  it("exposes Alpha Vantage RSI as an OptionGuard-derived technical condition", () => {
    const result = deriveMarketAnalysis([
      envelope("Alpha Vantage", "technical-indicator", [
        { timestamp: "2026-11-30T08:40:00.000Z", rsi: 72.5 },
        { timestamp: "2026-11-30T08:35:00.000Z", rsi: 68.2 },
      ]),
    ]);

    expect(result.technical.rsi).toEqual({
      source: "Alpha Vantage",
      value: 72.5,
      timestamp: "2026-11-30T08:40:00.000Z",
      condition: "overbought",
      oversoldThreshold: 30,
      overboughtThreshold: 70,
    });
  });

  it("labels RSI oversold, neutral, or unavailable without turning it into a provider recommendation", () => {
    const oversold = deriveMarketAnalysis([
      envelope("Alpha Vantage", "technical-indicator", [
        { timestamp: "2026-11-30T08:40:00.000Z", rsi: 25 },
      ]),
    ]);
    expect(oversold.technical.rsi.condition).toBe("oversold");

    const neutral = deriveMarketAnalysis([
      envelope("Alpha Vantage", "technical-indicator", [
        { timestamp: "2026-11-30T08:40:00.000Z", rsi: 55 },
      ]),
    ]);
    expect(neutral.technical.rsi.condition).toBe("neutral");

    const unavailable = deriveMarketAnalysis([]);
    expect(unavailable.technical.rsi).toEqual({
      source: null,
      value: null,
      timestamp: null,
      condition: "unavailable",
      oversoldThreshold: 30,
      overboughtThreshold: 70,
    });
  });


  it("derives imminent earnings timing risk from the next Benzinga event", () => {
    const result = deriveMarketAnalysis(
      [
        envelope("Benzinga", "earnings-catalyst", [
          {
            ticker: "NVDA",
            date: "2026-12-04",
            time: "16:00:00",
            date_confirmed: 1,
            importance: 5,
          },
          {
            ticker: "NVDA",
            date: "2026-10-01",
            time: "16:00:00",
          },
        ]),
      ],
      { now: new Date("2026-11-30T12:00:00.000Z") },
    );

    expect(result.catalysts.earnings).toEqual({
      source: "Benzinga",
      date: "2026-12-04",
      time: "16:00:00",
      daysUntil: 4,
      risk: "imminent",
      confirmed: true,
    });
  });

  it("labels farther earnings as near or clear and leaves missing events unavailable", () => {
    const near = deriveMarketAnalysis(
      [
        envelope("Benzinga", "earnings-catalyst", [
          { date: "2026-12-20", time: "08:00:00", date_confirmed: 0 },
        ]),
      ],
      { now: new Date("2026-11-30T12:00:00.000Z") },
    );
    expect(near.catalysts.earnings).toMatchObject({
      daysUntil: 20,
      risk: "near",
      confirmed: false,
    });

    const clear = deriveMarketAnalysis(
      [
        envelope("Benzinga", "earnings-catalyst", [
          { date: "2027-01-15", time: "16:00:00" },
        ]),
      ],
      { now: new Date("2026-11-30T12:00:00.000Z") },
    );
    expect(clear.catalysts.earnings).toMatchObject({
      daysUntil: 46,
      risk: "clear",
    });

    const unavailable = deriveMarketAnalysis([], {
      now: new Date("2026-11-30T12:00:00.000Z"),
    });
    expect(unavailable.catalysts.earnings).toEqual({
      source: null,
      date: null,
      time: null,
      daysUntil: null,
      risk: "unavailable",
      confirmed: null,
    });
  });

  it("reports latest guidance metadata without deriving bullish or bearish direction", () => {
    const result = deriveMarketAnalysis(
      [
        envelope("Benzinga", "guidance-catalyst", [
          { ticker: "NVDA", date: "2026-11-28", period: "Q4" },
          { ticker: "NVDA", date: "2026-08-20", period: "Q3" },
        ]),
      ],
      { now: new Date("2026-11-30T12:00:00.000Z") },
    );

    expect(result.catalysts.guidance).toEqual({
      source: "Benzinga",
      latestDate: "2026-11-28",
      recordCount: 2,
    });
  });

  it("ignores nonpositive and nonnumeric market values", () => {
    const result = deriveMarketAnalysis([
      envelope("Tradier", "live-market", [{ last: 0 }]),
      envelope("Finnhub", "live-market", [{ c: "not-a-price" }]),
      envelope("Financial Modeling Prep", "price-targets", [
        { targetConsensus: -10 },
      ]),
    ]);

    expect(result.livePrice.points).toEqual([]);
    expect(result.priceTarget.points).toEqual([]);
  });
});
