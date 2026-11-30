import { describe, expect, it, vi } from "vitest";
import { createFmpClient } from "../src/providers/fmp.js";

const fixedNow = () => new Date("2026-11-30T06:50:00Z");

describe("FMP provider", () => {
  it("fetches stock news for a symbol using stable API authentication", async () => {
    const raw = [
      {
        symbol: "AAPL",
        publishedDate: "2026-11-30 08:00:00",
        title: "Apple headline",
      },
    ];
    const fetchImpl = vi.fn(
      async (_input: string | URL | Request, _init?: RequestInit) =>
        new Response(JSON.stringify(raw), { status: 200 }),
    );

    const client = createFmpClient({
      apiKey: "fmp-key",
      fetchImpl,
      now: fixedNow,
    });
    const result = await client.getStockNews("AAPL", 20);

    const [url] = fetchImpl.mock.calls[0];
    const parsed = new URL(String(url));
    expect(parsed.origin + parsed.pathname).toBe(
      "https://financialmodelingprep.com/stable/news/stock",
    );
    expect(parsed.searchParams.get("symbols")).toBe("AAPL");
    expect(parsed.searchParams.get("page")).toBe("0");
    expect(parsed.searchParams.get("limit")).toBe("20");
    expect(parsed.searchParams.get("apikey")).toBe("fmp-key");

    expect(result.source).toBe("Financial Modeling Prep");
    expect(result.category).toBe("news");
    expect(result.data).toEqual(raw);
    expect(result.raw).toEqual(raw);
  });

  it("fetches analyst grade consensus", async () => {
    const raw = [
      {
        symbol: "AAPL",
        strongBuy: 1,
        buy: 70,
        hold: 32,
        sell: 8,
        strongSell: 0,
        consensus: "Buy",
      },
    ];
    const fetchImpl = vi.fn(
      async (_input: string | URL | Request, _init?: RequestInit) =>
        new Response(JSON.stringify(raw), { status: 200 }),
    );

    const client = createFmpClient({
      apiKey: "fmp-key",
      fetchImpl,
      now: fixedNow,
    });
    const result = await client.getGradesConsensus("AAPL");

    const [url] = fetchImpl.mock.calls[0];
    const parsed = new URL(String(url));
    expect(parsed.pathname).toBe("/stable/grades-consensus");
    expect(parsed.searchParams.get("symbol")).toBe("AAPL");
    expect(parsed.searchParams.get("apikey")).toBe("fmp-key");
    expect(result.category).toBe("analyst-ratings");
    expect(result.data).toEqual(raw);
  });

  it("fetches analyst price-target consensus separately from ratings", async () => {
    const raw = [
      {
        symbol: "AAPL",
        targetHigh: 400,
        targetLow: 250,
        targetConsensus: 337.67,
        targetMedian: 340,
      },
    ];
    const fetchImpl = vi.fn(
      async (_input: string | URL | Request, _init?: RequestInit) =>
        new Response(JSON.stringify(raw), { status: 200 }),
    );

    const client = createFmpClient({
      apiKey: "fmp-key",
      fetchImpl,
      now: fixedNow,
    });
    const result = await client.getPriceTargetConsensus("AAPL");

    const [url] = fetchImpl.mock.calls[0];
    const parsed = new URL(String(url));
    expect(parsed.pathname).toBe("/stable/price-target-consensus");
    expect(parsed.searchParams.get("symbol")).toBe("AAPL");
    expect(result.category).toBe("price-targets");
    expect(result.data).toEqual(raw);
  });
});
