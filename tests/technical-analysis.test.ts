import { describe, expect, it } from "vitest";
import { deriveTechnicalAnalysis } from "../src/intelligence/technical-analysis.js";

describe("OptionGuard technical analysis", () => {
  it("derives transparent RSI, EMA, MACD, VWAP and support/resistance from bars", () => {
    const values = Array.from({ length: 60 }, (_, i) => ({
      symbol: "NVDA",
      timestamp: new Date(Date.UTC(2026, 11, 7, 14, i * 5)).toISOString(),
      open: 100 + i * 0.5,
      high: 101 + i * 0.5,
      low: 99 + i * 0.5,
      close: 100.5 + i * 0.5,
      volume: 1000 + i * 10,
    }));
    const result = deriveTechnicalAnalysis([{
      source: "Twelve Data",
      category: "market-bars",
      retrievedAt: "2026-12-07T19:00:00.000Z",
      data: values,
      raw: values,
    }]);
    expect(result.source).toBe("Twelve Data");
    expect(result.barCount).toBe(60);
    expect(result.latestPrice).toBeGreaterThan(100);
    expect(result.ema9).not.toBeNull();
    expect(result.ema21).not.toBeNull();
    expect(result.rsi14).not.toBeNull();
    expect(result.macd).not.toBeNull();
    expect(result.vwap).not.toBeNull();
    expect(result.support).not.toBeNull();
    expect(result.resistance).not.toBeNull();
    expect(result.trend).toBe("bullish");
  });
});
