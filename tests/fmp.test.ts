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
    
  it("fetches ticker-specific insider trades from the stable search endpoint", async () => {
    const raw = [
      {
        symbol: "NVDA",
        filingDate: "2026-11-29",
        transactionDate: "2026-11-27",
        reportingName: "Example Executive",
        typeOfOwner: "officer: CEO",
        acquisitionOrDisposition: "A",
        securitiesTransacted: 10000,
        price: 180,
        transactionType: "P-Purchase",
      },
    ];
    const fetchImpl = vi.fn(
      async (_input: string | URL | Request, _init?: RequestInit) =>
        new Response(JSON.stringify(raw), { status: 200 }),
    );
    const client = createFmpClient({ apiKey: "fmp-key", fetchImpl, now: fixedNow });

    const result = await client.getInsiderTrades("nvda", 100);

    const [url] = fetchImpl.mock.calls[0];
    const parsed = new URL(String(url));
    expect(parsed.pathname).toBe("/stable/insider-trading/search");
    expect(parsed.searchParams.get("symbol")).toBe("NVDA");
    expect(parsed.searchParams.get("page")).toBe("0");
    expect(parsed.searchParams.get("limit")).toBe("100");
    expect(parsed.searchParams.get("apikey")).toBe("fmp-key");
    expect(result.category).toBe("insider-trades");
    expect(result.data).toEqual(raw);
  });

  it("fetches ticker-specific insider statistics separately", async () => {
    const raw = [
      {
        symbol: "NVDA",
        year: 2026,
        quarter: 4,
        acquiredTransactions: 7,
        disposedTransactions: 12,
        totalAcquired: 125000,
        totalDisposed: 250000,
        totalPurchases: 3,
        totalSales: 8,
      },
    ];
    const fetchImpl = vi.fn(
      async (_input: string | URL | Request, _init?: RequestInit) =>
        new Response(JSON.stringify(raw), { status: 200 }),
    );
    const client = createFmpClient({ apiKey: "fmp-key", fetchImpl, now: fixedNow });

    const result = await client.getInsiderStatistics("NVDA");

    const [url] = fetchImpl.mock.calls[0];
    const parsed = new URL(String(url));
    expect(parsed.pathname).toBe("/stable/insider-trading/statistics");
    expect(parsed.searchParams.get("symbol")).toBe("NVDA");
    expect(result.category).toBe("insider-statistics");
    expect(result.data).toEqual(raw);
  });

  it("fetches Senate and House trades for a ticker as separate government evidence", async () => {
    const senateRaw = [
      {
        symbol: "NVDA",
        firstName: "Example",
        lastName: "Senator",
        chamber: "Senate",
        transactionDate: "2026-11-05",
        disclosureDate: "2026-11-25",
        type: "Purchase",
        amount: "$1,001 - $15,000",
      },
    ];
    const houseRaw = [
      {
        symbol: "NVDA",
        firstName: "Example",
        lastName: "Representative",
        transactionDate: "2026-11-10",
        disclosureDate: "2026-11-26",
        type: "Sale",
        amount: "$15,001 - $50,000",
      },
    ];
    const fetchImpl = vi
      .fn<(input: string | URL | Request, init?: RequestInit) => Promise<Response>>()
      .mockResolvedValueOnce(new Response(JSON.stringify(senateRaw), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify(houseRaw), { status: 200 }));

    const client = createFmpClient({ apiKey: "fmp-key", fetchImpl, now: fixedNow });
    const senate = await client.getSenateTrades("NVDA", 100);
    const house = await client.getHouseTrades("NVDA", 100);

    const senateUrl = new URL(String(fetchImpl.mock.calls[0][0]));
    expect(senateUrl.pathname).toBe("/stable/senate-trades");
    expect(senateUrl.searchParams.get("symbol")).toBe("NVDA");
    expect(senateUrl.searchParams.get("page")).toBe("0");
    expect(senateUrl.searchParams.get("limit")).toBe("100");

    const houseUrl = new URL(String(fetchImpl.mock.calls[1][0]));
    expect(houseUrl.pathname).toBe("/stable/house-trades");
    expect(houseUrl.searchParams.get("symbol")).toBe("NVDA");

    expect(senate.category).toBe("government-trades");
    expect(house.category).toBe("government-trades");
    expect(senate.data).toEqual(senateRaw);
    expect(house.data).toEqual(houseRaw);
  });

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
