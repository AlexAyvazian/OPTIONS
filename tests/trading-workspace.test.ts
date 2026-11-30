import { describe, expect, it, vi } from "vitest";
import { createTradingWorkspace } from "../src/app/trading-workspace.js";

const fixedNow = () => new Date("2026-11-30T09:00:00.000Z");

describe("createTradingWorkspace", () => {
  it("runs configured providers through raw evidence, freshness, signals, and synthesis in one call", async () => {
    const fetchImpl = vi.fn(
      async (input: string | URL | Request, _init?: RequestInit) => {
        const url = new URL(String(input));

        if (url.pathname === "/stable/news/stock") {
          return new Response(
            JSON.stringify([
              {
                symbol: "NVDA",
                publishedDate: "2026-11-30 08:58:00",
                title: "Nvidia headline",
              },
            ]),
            { status: 200 },
          );
        }

        if (url.pathname === "/stable/grades-consensus") {
          return new Response(
            JSON.stringify([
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
            { status: 200 },
          );
        }

        if (url.pathname === "/stable/price-target-consensus") {
          return new Response(
            JSON.stringify([
              {
                symbol: "NVDA",
                targetHigh: 250,
                targetLow: 180,
                targetConsensus: 225,
                targetMedian: 230,
              },
            ]),
            { status: 200 },
          );
        }

        if (
          url.pathname === "/stable/insider-trading/search" ||
          url.pathname === "/stable/insider-trading/statistics" ||
          url.pathname === "/stable/senate-trades" ||
          url.pathname === "/stable/house-trades"
        ) {
          return new Response(JSON.stringify([]), { status: 200 });
        }

        throw new Error(`Unexpected URL: ${url.toString()}`);
      },
    );

    const workspace = createTradingWorkspace(
      { FMP_API_KEY: "fmp-key" },
      { fetchImpl, now: fixedNow },
    );

    const result = await workspace.analyze({ symbol: "nvda" });

    expect(workspace.providerStatus.find((item) => item.id === "fmp")).toEqual({
      id: "fmp",
      name: "Financial Modeling Prep",
      configured: true,
      missing: [],
    });

    expect(result.snapshot.symbol).toBe("NVDA");
    expect(result.snapshot.failures).toEqual([]);
    expect(result.snapshot.evidence.map((item) => item.category)).toEqual([
      "news",
      "analyst-ratings",
      "price-targets",
      "insider-trades",
      "insider-statistics",
      "senate-trades",
      "house-trades",
    ]);

    expect(result.analysis.decisionEvidence).toHaveLength(7);
    expect(result.analysis.signals).toHaveLength(1);
    expect(result.analysis.signals[0]).toMatchObject({
      source: "Financial Modeling Prep",
      category: "analyst-ratings",
      direction: "bullish",
      strength: 0.8,
      confidence: 1,
    });
    expect(result.analysis.synthesis).toMatchObject({
      sources: ["Financial Modeling Prep"],
      bullishScore: 100,
      bearishScore: 0,
      bias: "bullish",
      conflict: false,
    });
    expect(result.derived.livePrice).toMatchObject({
      referencePrice: null,
      sourceCount: 0,
      agreement: "unavailable",
    });
    expect(result.derived.priceTarget).toMatchObject({
      medianTarget: 225,
      referencePrice: null,
      upsidePct: null,
      direction: "unavailable",
      sourceCount: 1,
    });
    expect(result.ownership).toEqual({
      insider: {
        source: "Financial Modeling Prep",
        recordCount: 0,
        purchaseCount: 0,
        saleCount: 0,
        purchasedShares: 0,
        soldShares: 0,
        purchaseValue: 0,
        saleValue: 0,
        latestTransactionDate: null,
        latestFilingDate: null,
        statistics: null,
      },
      government: {
        source: null,
        senate: {
          recordCount: 0,
          purchaseCount: 0,
          saleCount: 0,
          latestTransactionDate: null,
          latestDisclosureDate: null,
        },
        house: {
          recordCount: 0,
          purchaseCount: 0,
          saleCount: 0,
          latestTransactionDate: null,
          latestDisclosureDate: null,
        },
        combined: {
          recordCount: 0,
          purchaseCount: 0,
          saleCount: 0,
          latestDisclosureDate: null,
        },
      },
    });
    expect(result.options).toEqual({
      sources: [],
      crossSource: {
        sourceCount: 0,
        medianPutCallVolumeRatio: null,
        medianPutCallOpenInterestRatio: null,
        medianSpreadPct: null,
      },
    });
  });

  it("keeps successful provider analysis when another configured provider fails", async () => {
    const fetchImpl = vi.fn(
      async (input: string | URL | Request, _init?: RequestInit) => {
        const url = new URL(String(input));

        if (url.hostname === "api.stlouisfed.org") {
          return new Response(
            JSON.stringify({ error_code: 500, error_message: "temporary" }),
            { status: 500, statusText: "Internal Server Error" },
          );
        }

        if (url.pathname === "/stable/news/stock") {
          return new Response(JSON.stringify([]), { status: 200 });
        }

        if (url.pathname === "/stable/grades-consensus") {
          return new Response(
            JSON.stringify([
              {
                symbol: "AAPL",
                strongBuy: 10,
                buy: 50,
                hold: 30,
                sell: 10,
                strongSell: 0,
                consensus: "Buy",
              },
            ]),
            { status: 200 },
          );
        }

        if (url.pathname === "/stable/price-target-consensus") {
          return new Response(JSON.stringify([]), { status: 200 });
        }

        if (
          url.pathname === "/stable/insider-trading/search" ||
          url.pathname === "/stable/insider-trading/statistics" ||
          url.pathname === "/stable/senate-trades" ||
          url.pathname === "/stable/house-trades"
        ) {
          return new Response(JSON.stringify([]), { status: 200 });
        }

        throw new Error(`Unexpected URL: ${url.toString()}`);
      },
    );

    const workspace = createTradingWorkspace(
      {
        FMP_API_KEY: "fmp-key",
        FRED_API_KEY: "fred-key",
      },
      { fetchImpl, now: fixedNow },
    );

    const result = await workspace.analyze({
      symbol: "AAPL",
      macroSeries: ["DGS10"],
    });

    expect(result.snapshot.failures).toHaveLength(1);
    expect(result.snapshot.failures[0]).toMatchObject({
      source: "FRED",
      operation: "macro:DGS10",
      status: 500,
    });
    expect(result.analysis.synthesis.bias).toBe("bullish");
    expect(result.analysis.synthesis.sources).toEqual([
      "Financial Modeling Prep",
    ]);
  });

  it("returns a neutral analysis with provider status when no feeds are configured", async () => {
    const workspace = createTradingWorkspace({}, { now: fixedNow });
    const result = await workspace.analyze({ symbol: "SPY" });

    expect(result.snapshot.evidence).toEqual([]);
    expect(result.snapshot.failures).toEqual([]);
    expect(result.analysis.signals).toEqual([]);
    expect(result.derived.livePrice.referencePrice).toBeNull();
    expect(result.derived.priceTarget.medianTarget).toBeNull();
    expect(result.analysis.synthesis).toMatchObject({
      sources: [],
      bullishScore: 0,
      bearishScore: 0,
      netBias: 0,
      confidence: 0,
      conflict: false,
      bias: "neutral",
    });
    expect(workspace.providerStatus.every((item) => !item.configured)).toBe(true);
  });
});
