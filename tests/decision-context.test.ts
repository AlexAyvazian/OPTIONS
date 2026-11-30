import { describe, expect, it } from "vitest";
import { buildAiDecisionContext } from "../src/ai/decision-context.js";
import type { ProviderEnvelope } from "../src/providers/types.js";

const envelope = (
  source: string,
  category: ProviderEnvelope<unknown>["category"],
  data: unknown,
): ProviderEnvelope<unknown> => ({
  source,
  category,
  retrievedAt: "2026-11-30T10:00:00.000Z",
  data,
  raw: { secretInternalShape: true, data },
});

describe("buildAiDecisionContext", () => {
  it("builds a bounded context without raw option chains or signal raw payloads", () => {
    const context = buildAiDecisionContext({
      symbol: "NVDA",
      generatedAt: "2026-11-30T10:00:00.000Z",
      evidence: [
        envelope("Tradier", "options-chain", Array.from({ length: 2000 }, (_, i) => ({ i }))),
        envelope("Benzinga", "news", Array.from({ length: 40 }, (_, i) => ({ title: "Story " + i }))),
        envelope("SEC EDGAR", "filings", { filing: "8-K", note: "material event" }),
      ],
      analysis: {
        signals: [
          {
            source: "Finnhub",
            category: "analyst-ratings",
            direction: "bullish",
            strength: 0.7,
            confidence: 1,
            timestamp: "2026-11-30T09:59:00.000Z",
            raw: { shouldNotLeak: true },
          },
        ],
        synthesis: {
          rawSignals: [],
          sources: ["Finnhub"],
          bullishScore: 100,
          bearishScore: 0,
          netBias: 100,
          confidence: 70,
          conflict: false,
          bias: "bullish",
        },
        rejectedRealtime: [
          {
            evidence: envelope("Massive", "live-market", [{ updated: 1 }]),
            freshness: {
              source: "Massive",
              category: "live-market",
              status: "stale",
              observedAt: "2026-11-30T09:40:00.000Z",
              ageMs: 1200000,
              maxAgeMs: 30000,
            },
          },
        ],
        freshness: [],
        decisionEvidence: [],
      },
      derived: { livePrice: { referencePrice: 190.12 } },
      options: { crossSource: { sourceCount: 3 } },
      ownership: { insider: { purchaseCount: 1, saleCount: 2 } },
      failures: [
        {
          source: "Alpha Vantage",
          operation: "news-sentiment",
          message: "Unexpected URL with api key SHOULD_NOT_LEAK",
          status: 403,
        },
      ],
    });

    expect(context.symbol).toBe("NVDA");
    expect(context.signals).toEqual([
      {
        source: "Finnhub",
        category: "analyst-ratings",
        direction: "bullish",
        strength: 0.7,
        confidence: 1,
        timestamp: "2026-11-30T09:59:00.000Z",
      },
    ]);
    expect(context.evidence.map((item) => item.category)).toEqual([
      "news",
      "filings",
    ]);
    expect((context.evidence[0].data as unknown[])).toHaveLength(20);
    expect(JSON.stringify(context)).not.toContain("shouldNotLeak");
    expect(JSON.stringify(context)).not.toContain("SHOULD_NOT_LEAK");
    expect(JSON.stringify(context)).not.toContain("options-chain");
    expect(context.rejectedRealtime).toEqual([
      {
        source: "Massive",
        category: "live-market",
        status: "stale",
      },
    ]);
    expect(context.failures).toEqual([
      {
        source: "Alpha Vantage",
        operation: "news-sentiment",
        status: 403,
      },
    ]);
  });

  it("caps oversized object evidence rather than sending an unbounded object", () => {
    const context = buildAiDecisionContext({
      symbol: "AAPL",
      generatedAt: "2026-11-30T10:00:00.000Z",
      evidence: [
        envelope("SEC EDGAR", "fundamentals", {
          huge: "x".repeat(20000),
          useful: "company facts",
        }),
      ],
      analysis: {
        signals: [],
        synthesis: {
          rawSignals: [],
          sources: [],
          bullishScore: 0,
          bearishScore: 0,
          netBias: 0,
          confidence: 0,
          conflict: false,
          bias: "neutral",
        },
        rejectedRealtime: [],
        freshness: [],
        decisionEvidence: [],
      },
      derived: {},
      options: {},
      ownership: {},
      failures: [],
    });

    expect(context.evidence).toHaveLength(1);
    expect(context.evidence[0].data).toMatchObject({
      truncated: true,
    });
    expect(JSON.stringify(context.evidence[0].data).length).toBeLessThan(9000);
  });
});
