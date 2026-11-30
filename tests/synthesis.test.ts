import { describe, expect, it } from "vitest";
import { synthesizeSignals } from "../src/core/synthesize.js";
import type { RawSignal } from "../src/core/types.js";

const signal = (overrides: Partial<RawSignal>): RawSignal => ({
  source: "Tradier",
  category: "market",
  direction: "neutral",
  strength: 0.5,
  confidence: 0.8,
  timestamp: "2026-11-30T06:00:00Z",
  raw: { value: 1 },
  ...overrides,
});

describe("synthesizeSignals", () => {
  it("preserves source evidence instead of collapsing raw inputs", () => {
    const signals = [
      signal({ source: "Tradier", direction: "bullish" }),
      signal({ source: "Unusual Whales", category: "options-flow", direction: "bearish" }),
    ];

    const result = synthesizeSignals(signals);

    expect(result.rawSignals).toEqual(signals);
    expect(result.sources).toEqual(["Tradier", "Unusual Whales"]);
  });

  it("weights directional evidence by strength and source confidence", () => {
    const result = synthesizeSignals([
      signal({ source: "Tradier", direction: "bullish", strength: 1, confidence: 1 }),
      signal({ source: "Finnhub", direction: "bearish", strength: 0.5, confidence: 1 }),
    ]);

    expect(result.bullishScore).toBe(67);
    expect(result.bearishScore).toBe(33);
    expect(result.netBias).toBe(34);
    expect(result.bias).toBe("bullish");
  });

  it("flags disagreement when independent sources point both directions", () => {
    const result = synthesizeSignals([
      signal({ source: "Benzinga", direction: "bullish", strength: 0.8, confidence: 0.9 }),
      signal({ source: "Intrinio", direction: "bearish", strength: 0.7, confidence: 0.9 }),
    ]);

    expect(result.conflict).toBe(true);
    expect(result.bias).toBe("mixed");
  });

  it("does not manufacture conviction from neutral-only inputs", () => {
    const result = synthesizeSignals([
      signal({ source: "FRED", category: "macro", direction: "neutral" }),
    ]);

    expect(result.bullishScore).toBe(0);
    expect(result.bearishScore).toBe(0);
    expect(result.netBias).toBe(0);
    expect(result.confidence).toBe(0);
    expect(result.bias).toBe("neutral");
  });

  it("rejects out-of-range normalized signal values", () => {
    expect(() =>
      synthesizeSignals([
        signal({ source: "BadFeed", direction: "bullish", strength: 1.2 }),
      ]),
    ).toThrow(/strength/i);
  });
});
