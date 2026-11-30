import { describe, expect, it, vi } from "vitest";
import { createFinnhubClient } from "../src/providers/finnhub.js";

const fixedNow = () => new Date("2026-11-30T08:30:00Z");

describe("Finnhub provider", () => {
  it("fetches a live quote and preserves the provider timestamp", async () => {
    const raw = {
      c: 190.12,
      d: 2.14,
      dp: 1.138,
      h: 191.4,
      l: 186.2,
      o: 187.8,
      pc: 187.98,
      t: 1796027398,
    };
    const fetchImpl = vi.fn(
      async (_input: string | URL | Request, _init?: RequestInit) =>
        new Response(JSON.stringify(raw), { status: 200 }),
    );

    const client = createFinnhubClient({
      apiKey: "finnhub-key",
      fetchImpl,
      now: fixedNow,
    });
    const result = await client.getQuote("nvda");

    const [url, init] = fetchImpl.mock.calls[0];
    const parsed = new URL(String(url));
    expect(parsed.origin + parsed.pathname).toBe(
      "https://finnhub.io/api/v1/quote",
    );
    expect(parsed.searchParams.get("symbol")).toBe("NVDA");
    expect(parsed.searchParams.get("token")).toBe("finnhub-key");
    expect(new Headers(init?.headers).get("Accept")).toBe("application/json");

    expect(result.source).toBe("Finnhub");
    expect(result.category).toBe("live-market");
    expect(result.retrievedAt).toBe("2026-11-30T08:30:00.000Z");
    expect(result.data).toEqual([{ symbol: "NVDA", ...raw }]);
    expect(result.raw).toEqual(raw);
  });

  it("fetches company news for an explicit date window", async () => {
    const raw = [
      {
        category: "company",
        datetime: 1796027000,
        headline: "Nvidia headline",
        id: 123,
        related: "NVDA",
        source: "Example",
        summary: "Summary",
        url: "https://example.com/story",
      },
    ];
    const fetchImpl = vi.fn(
      async (_input: string | URL | Request, _init?: RequestInit) =>
        new Response(JSON.stringify(raw), { status: 200 }),
    );

    const client = createFinnhubClient({
      apiKey: "finnhub-key",
      fetchImpl,
      now: fixedNow,
    });
    const result = await client.getCompanyNews(
      "NVDA",
      "2026-11-27",
      "2026-11-30",
    );

    const [url] = fetchImpl.mock.calls[0];
    const parsed = new URL(String(url));
    expect(parsed.origin + parsed.pathname).toBe(
      "https://finnhub.io/api/v1/company-news",
    );
    expect(parsed.searchParams.get("symbol")).toBe("NVDA");
    expect(parsed.searchParams.get("from")).toBe("2026-11-27");
    expect(parsed.searchParams.get("to")).toBe("2026-11-30");
    expect(parsed.searchParams.get("token")).toBe("finnhub-key");

    expect(result.category).toBe("news");
    expect(result.data).toEqual(raw);
    expect(result.raw).toEqual(raw);
  });

  it("fetches analyst recommendation trends", async () => {
    const raw = [
      {
        buy: 42,
        hold: 8,
        period: "2026-11-01",
        sell: 1,
        strongBuy: 14,
        strongSell: 0,
        symbol: "NVDA",
      },
    ];
    const fetchImpl = vi.fn(
      async (_input: string | URL | Request, _init?: RequestInit) =>
        new Response(JSON.stringify(raw), { status: 200 }),
    );

    const client = createFinnhubClient({
      apiKey: "finnhub-key",
      fetchImpl,
      now: fixedNow,
    });
    const result = await client.getRecommendationTrends("NVDA");

    const [url] = fetchImpl.mock.calls[0];
    const parsed = new URL(String(url));
    expect(parsed.origin + parsed.pathname).toBe(
      "https://finnhub.io/api/v1/stock/recommendation",
    );
    expect(parsed.searchParams.get("symbol")).toBe("NVDA");
    expect(parsed.searchParams.get("token")).toBe("finnhub-key");

    expect(result.category).toBe("analyst-ratings");
    expect(result.data).toEqual(raw);
    expect(result.raw).toEqual(raw);
  });

  it("fetches analyst price-target consensus separately", async () => {
    const raw = {
      lastUpdated: "2026-11-29",
      symbol: "NVDA",
      targetHigh: 260,
      targetLow: 180,
      targetMean: 225.4,
      targetMedian: 230,
    };
    const fetchImpl = vi.fn(
      async (_input: string | URL | Request, _init?: RequestInit) =>
        new Response(JSON.stringify(raw), { status: 200 }),
    );

    const client = createFinnhubClient({
      apiKey: "finnhub-key",
      fetchImpl,
      now: fixedNow,
    });
    const result = await client.getPriceTarget("NVDA");

    const [url] = fetchImpl.mock.calls[0];
    const parsed = new URL(String(url));
    expect(parsed.origin + parsed.pathname).toBe(
      "https://finnhub.io/api/v1/stock/price-target",
    );
    expect(parsed.searchParams.get("symbol")).toBe("NVDA");
    expect(parsed.searchParams.get("token")).toBe("finnhub-key");

    expect(result.category).toBe("price-targets");
    expect(result.data).toEqual([raw]);
    expect(result.raw).toEqual(raw);
  });


  it("fetches Finnhub aggregate technical analysis at the requested resolution", async () => {
    const raw = {
      technicalAnalysis: {
        count: { buy: 7, neutral: 2, sell: 1 },
        signal: "buy",
      },
      trend: { adx: 27.2, trending: true },
    };
    const fetchImpl = vi.fn(
      async (_input: string | URL | Request, _init?: RequestInit) =>
        new Response(JSON.stringify(raw), { status: 200 }),
    );

    const client = createFinnhubClient({
      apiKey: "finnhub-key",
      fetchImpl,
      now: fixedNow,
    });
    const result = await client.getAggregateIndicator("nvda", "5");

    const [url] = fetchImpl.mock.calls[0];
    const parsed = new URL(String(url));
    expect(parsed.origin + parsed.pathname).toBe(
      "https://finnhub.io/api/v1/scan/technical-indicator",
    );
    expect(parsed.searchParams.get("symbol")).toBe("NVDA");
    expect(parsed.searchParams.get("resolution")).toBe("5");
    expect(parsed.searchParams.get("token")).toBe("finnhub-key");

    expect(result.category).toBe("technical-analysis");
    expect(result.data).toEqual([raw]);
    expect(result.raw).toEqual(raw);
  });

  it("fetches support and resistance levels separately from technical direction", async () => {
    const raw = { levels: [180.5, 190, 205.25] };
    const fetchImpl = vi.fn(
      async (_input: string | URL | Request, _init?: RequestInit) =>
        new Response(JSON.stringify(raw), { status: 200 }),
    );

    const client = createFinnhubClient({
      apiKey: "finnhub-key",
      fetchImpl,
      now: fixedNow,
    });
    const result = await client.getSupportResistance("NVDA", "5");

    const [url] = fetchImpl.mock.calls[0];
    const parsed = new URL(String(url));
    expect(parsed.origin + parsed.pathname).toBe(
      "https://finnhub.io/api/v1/scan/support-resistance",
    );
    expect(parsed.searchParams.get("symbol")).toBe("NVDA");
    expect(parsed.searchParams.get("resolution")).toBe("5");

    expect(result.category).toBe("support-resistance");
    expect(result.data).toEqual([raw]);
    expect(result.raw).toEqual(raw);
  });

  it("fetches Finnhub company news sentiment as a separate evidence block", async () => {
    const raw = {
      buzz: {
        articlesInLastWeek: 143,
        buzz: 0.9565,
        weeklyAverage: 149.5,
      },
      companyNewsScore: 0.8301,
      sectorAverageBullishPercent: 0.6429,
      sectorAverageNewsScore: 0.523,
      sentiment: {
        bearishPercent: 0.25,
        bullishPercent: 0.75,
      },
      symbol: "NVDA",
    };
    const fetchImpl = vi.fn(
      async (_input: string | URL | Request, _init?: RequestInit) =>
        new Response(JSON.stringify(raw), { status: 200 }),
    );

    const client = createFinnhubClient({
      apiKey: "finnhub-key",
      fetchImpl,
      now: fixedNow,
    });
    const result = await client.getNewsSentiment("NVDA");

    const [url] = fetchImpl.mock.calls[0];
    const parsed = new URL(String(url));
    expect(parsed.origin + parsed.pathname).toBe(
      "https://finnhub.io/api/v1/news-sentiment",
    );
    expect(parsed.searchParams.get("symbol")).toBe("NVDA");
    expect(parsed.searchParams.get("token")).toBe("finnhub-key");

    expect(result.category).toBe("news-sentiment");
    expect(result.data).toEqual([raw]);
    expect(result.raw).toEqual(raw);
  });

  it("requires an API key", () => {
    expect(() => createFinnhubClient({ apiKey: "   " })).toThrow(/API key/i);
  });
});
