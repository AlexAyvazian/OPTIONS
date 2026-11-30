import { describe, expect, it, vi } from "vitest";
import { createMassiveClient } from "../src/providers/massive.js";

const fixedNow = () => new Date("2026-11-30T07:20:00Z");

describe("Massive provider", () => {
  it("fetches a stock snapshot with bearer authentication", async () => {
    const raw = {
      status: "OK",
      ticker: {
        ticker: "AAPL",
        lastTrade: { p: 278.85, s: 100, t: 1796023199000000000 },
        lastQuote: { p: 278.8, P: 278.9, t: 1796023199000000000 },
      },
    };
    const fetchImpl = vi.fn(
      async (_input: string | URL | Request, _init?: RequestInit) =>
        new Response(JSON.stringify(raw), { status: 200 }),
    );

    const client = createMassiveClient({
      apiKey: "massive-key",
      fetchImpl,
      now: fixedNow,
    });
    const result = await client.getStockSnapshot("aapl");

    const [url, init] = fetchImpl.mock.calls[0];
    expect(String(url)).toBe(
      "https://api.massive.com/v2/snapshot/locale/us/markets/stocks/tickers/AAPL",
    );
    const headers = new Headers(init?.headers);
    expect(headers.get("Authorization")).toBe("Bearer massive-key");
    expect(headers.get("Accept")).toBe("application/json");

    expect(result.source).toBe("Massive");
    expect(result.category).toBe("live-market");
    expect(result.retrievedAt).toBe("2026-11-30T07:20:00.000Z");
    expect(result.data).toEqual([raw.ticker]);
    expect(result.raw).toEqual(raw);
  });

  it("fetches an exact-expiration option chain and follows Massive next_url pagination", async () => {
    const page1 = {
      status: "OK",
      results: [
        {
          details: {
            ticker: "O:AAPL261218C00300000",
            contract_type: "call",
            expiration_date: "2026-12-18",
            strike_price: 300,
          },
          greeks: { delta: 0.45, gamma: 0.02 },
          implied_volatility: 0.31,
          open_interest: 5000,
        },
      ],
      next_url:
        "https://api.massive.com/v3/snapshot/options/AAPL?cursor=next-cursor",
    };
    const page2 = {
      status: "OK",
      results: [
        {
          details: {
            ticker: "O:AAPL261218P00250000",
            contract_type: "put",
            expiration_date: "2026-12-18",
            strike_price: 250,
          },
          greeks: { delta: -0.2, gamma: 0.01 },
          implied_volatility: 0.29,
          open_interest: 3000,
        },
      ],
    };

    const fetchImpl = vi
      .fn<
        (
          input: string | URL | Request,
          init?: RequestInit,
        ) => Promise<Response>
      >()
      .mockResolvedValueOnce(
        new Response(JSON.stringify(page1), { status: 200 }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify(page2), { status: 200 }),
      );

    const client = createMassiveClient({
      apiKey: "massive-key",
      fetchImpl,
      now: fixedNow,
    });
    const result = await client.getOptionChain("AAPL", "2026-12-18");

    expect(fetchImpl).toHaveBeenCalledTimes(2);
    const firstUrl = new URL(String(fetchImpl.mock.calls[0][0]));
    expect(firstUrl.origin + firstUrl.pathname).toBe(
      "https://api.massive.com/v3/snapshot/options/AAPL",
    );
    expect(firstUrl.searchParams.get("expiration_date.gte")).toBe("2026-12-18");
    expect(firstUrl.searchParams.get("expiration_date.lte")).toBe("2026-12-18");

    expect(String(fetchImpl.mock.calls[1][0])).toBe(page1.next_url);

    expect(result.category).toBe("options-chain");
    expect(result.data).toEqual([...page1.results, ...page2.results]);
    expect(result.raw).toEqual({ pages: [page1, page2] });
  });


  it("refuses a cross-origin next_url before re-sending the API credential", async () => {
    const raw = {
      status: "OK",
      results: [],
      next_url: "https://example.com/steal?cursor=1",
    };
    const fetchImpl = vi.fn(
      async (_input: string | URL | Request, _init?: RequestInit) =>
        new Response(JSON.stringify(raw), { status: 200 }),
    );

    const client = createMassiveClient({
      apiKey: "massive-key",
      fetchImpl,
      now: fixedNow,
    });

    await expect(
      client.getOptionChain("AAPL", "2026-12-18"),
    ).rejects.toThrow(/origin/i);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("rejects a repeated next_url instead of looping forever", async () => {
    const repeated = {
      status: "OK",
      results: [],
      next_url: "https://api.massive.com/v3/snapshot/options/AAPL?cursor=same",
    };
    const fetchImpl = vi.fn(
      async (_input: string | URL | Request, _init?: RequestInit) =>
        new Response(JSON.stringify(repeated), { status: 200 }),
    );

    const client = createMassiveClient({
      apiKey: "massive-key",
      fetchImpl,
      now: fixedNow,
    });

    await expect(
      client.getOptionChain("AAPL", "2026-12-18"),
    ).rejects.toThrow(/repeated.*next_url/i);
  });
});
