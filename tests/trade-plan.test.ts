import { describe, expect, it } from "vitest";
import { buildTradePlan } from "../src/intelligence/trade-plan.js";

const base = {
  symbol: "NVDA",
  referencePrice: 140,
  synthesis: { bias: "bullish" as const, confidence: 80, conflict: false },
  technicals: { trend: "bullish" as const, rsi14: 58, latestPrice: 140, support: 136, resistance: 146 },
  optionSource: {
    source: "Tradier",
    liquidity: "tight" as const,
    atmCall: { source: "Tradier", symbol: "NVDA261218C00140000", type: "call" as const, strike: 140, expiration: "2026-12-18", bid: 2.4, ask: 2.6, mid: 2.5, spreadPct: 8, volume: 500, openInterest: 3000, iv: .42, delta: .52, gamma: .04, theta: -.12, vega: .08 },
    atmPut: null,
  },
  social: { highestSeverity: "none" as const, newestAgeMinutes: null },
  accountSize: 50000,
  riskPct: 1,
  asOf: new Date("2026-12-07T14:30:00Z"),
};

describe("OptionGuard trade plan", () => {
  it("produces an entry setup with contract economics and position size when evidence aligns", () => {
    const result = buildTradePlan(base);
    expect(result.action).toBe("enter");
    expect(result.direction).toBe("bullish");
    expect(result.contract?.type).toBe("call");
    expect(result.contract?.maxLossPerContract).toBe(260);
    expect(result.contract?.breakeven).toBe(142.6);
    expect(result.positionSize?.contracts).toBe(1);
    expect(result.stopUnderlying).toBe(136);
    expect(result.targetUnderlying).toBe(146);
    expect(result.expectedMove).toMatchObject({
      dte: 11,
      iv: 0.42,
      move: 10.21,
      lower: 129.79,
      upper: 150.21,
    });
    expect(result.expectedMove?.movePct).toBe(7.29);
    expect(result.breakevenProbability).toMatchObject({
      probabilityPct: 38.64,
      threshold: 142.6,
      dte: 11,
      iv: 0.42,
    });
    expect(result.breakevenProbability?.method).toMatch(/lognormal/i);
  });


  it("prefers the ranked executable contract over the merely closest ATM strike", () => {
    const ranked = {
      ...base.optionSource.atmCall!,
      symbol: "NVDA261218C00135000",
      strike: 135,
      bid: 7.8,
      ask: 8,
      mid: 7.9,
      spreadPct: 2.531646,
      volume: 1000,
      openInterest: 5000,
      delta: 0.61,
    };
    const result = buildTradePlan({
      ...base,
      optionSource: {
        ...base.optionSource,
        bestCall: ranked,
        bestPut: null,
        bestCallScore: 88,
        bestPutScore: null,
      },
    });
    expect(result.contract).toMatchObject({
      symbol: "NVDA261218C00135000",
      strike: 135,
      selectionScore: 88,
    });
    expect(result.contract?.selectionMethod).toMatch(/ranked/i);
  });

  it("waits instead of chasing a fresh high-severity social catalyst", () => {
    const result = buildTradePlan({ ...base, social: { highestSeverity: "high" as const, newestAgeMinutes: 20 } });
    expect(result.action).toBe("wait");
    expect(result.warnings.join(" ")).toMatch(/social catalyst/i);
  });

  it("rejects a setup with a wide options market", () => {
    const result = buildTradePlan({ ...base, optionSource: { ...base.optionSource, liquidity: "wide" as const } });
    expect(result.action).toBe("reject");
  });
});
