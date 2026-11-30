import { describe, expect, it, vi } from "vitest";
import { createAnalyzeHandler } from "../src/api/analyze.js";

const fixedNow = () => new Date("2026-11-30T09:30:00.000Z");

describe("createAnalyzeHandler", () => {
  it("returns a complete symbol-analysis response for GET /api/analyze", async () => {
    const fetchImpl = vi.fn(
      async (input: string | URL | Request, _init?: RequestInit) => {
        const url = new URL(String(input));

        if (url.pathname === "/stable/news/stock") {
          return new Response(JSON.stringify([]), { status: 200 });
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
                targetConsensus: 225,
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

    const handler = createAnalyzeHandler(
      { FMP_API_KEY: "fmp-key" },
      { fetchImpl, now: fixedNow },
    );

    const response = await handler(
      new Request(
        "https://optionguard.test/api/analyze?symbol=nvda&expiration=2026-12-18&macro=DGS10,VIXCLS&cik=320193",
      ),
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("application/json");

    const body = await response.json();
    expect(body.request).toEqual({
      symbol: "NVDA",
      expiration: "2026-12-18",
      macroSeries: ["DGS10", "VIXCLS"],
      cik: "320193",
    });
    expect(body.providerStatus.find((item: any) => item.id === "fmp")).toEqual({
      id: "fmp",
      name: "Financial Modeling Prep",
      configured: true,
      missing: [],
    });
    expect(body.snapshot.symbol).toBe("NVDA");
    expect(body.analysis.synthesis).toMatchObject({
      sources: ["Financial Modeling Prep"],
      bullishScore: 100,
      bearishScore: 0,
      bias: "bullish",
      conflict: false,
    });
    expect(body.derived.priceTarget).toMatchObject({
      medianTarget: 225,
      referencePrice: null,
      direction: "unavailable",
      sourceCount: 1,
    });
    expect(body.ownership.government.combined).toEqual({
      recordCount: 0,
      purchaseCount: 0,
      saleCount: 0,
      latestDisclosureDate: null,
    });
    expect(body.ownership.insider.recordCount).toBe(0);
    expect(body.aiDecision).toEqual({
      status: "unconfigured",
      model: null,
      responseId: null,
      decision: null,
      error: null,
    });
    expect(body.options).toEqual({
      sources: [],
      crossSource: {
        sourceCount: 0,
        medianPutCallVolumeRatio: null,
        medianPutCallOpenInterestRatio: null,
        medianSpreadPct: null,
      },
    });

    expect(JSON.stringify(body)).not.toContain("fmp-key");
  });

  it("normalizes repeated and comma-separated macro parameters without duplicates", async () => {
    const handler = createAnalyzeHandler({}, { now: fixedNow });
    const response = await handler(
      new Request(
        "https://optionguard.test/api/analyze?symbol=SPY&macro=DGS10,VIXCLS&macro=DGS10&macro=FEDFUNDS",
      ),
    );

    const body = await response.json();
    expect(response.status).toBe(200);
    expect(body.request.macroSeries).toEqual([
      "DGS10",
      "VIXCLS",
      "FEDFUNDS",
    ]);
  });

  it("returns 400 when symbol is missing", async () => {
    const handler = createAnalyzeHandler({}, { now: fixedNow });
    const response = await handler(
      new Request("https://optionguard.test/api/analyze"),
    );

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      error: "symbol query parameter is required",
    });
  });

  it("returns 400 for an invalid CIK", async () => {
    const handler = createAnalyzeHandler({}, { now: fixedNow });
    const response = await handler(
      new Request(
        "https://optionguard.test/api/analyze?symbol=AAPL&cik=not-a-cik",
      ),
    );

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      error: "cik must contain only digits",
    });
  });

  it("returns 405 for unsupported methods", async () => {
    const handler = createAnalyzeHandler({}, { now: fixedNow });
    const response = await handler(
      new Request("https://optionguard.test/api/analyze?symbol=SPY", {
        method: "POST",
      }),
    );

    expect(response.status).toBe(405);
    expect(response.headers.get("allow")).toBe("GET");
    expect(await response.json()).toEqual({
      error: "method not allowed",
    });
  });
});
