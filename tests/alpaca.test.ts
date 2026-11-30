import { describe, expect, it, vi } from "vitest";
import { createAlpacaClient } from "../src/providers/alpaca.js";

const fixedNow = () => new Date("2026-11-30T07:10:00Z");

describe("Alpaca provider", () => {
  it("fetches full-SIP stock snapshots with Alpaca key headers", async () => {
    const raw = {
      AAPL: {
        latestTrade: { p: 278.85, s: 100, t: "2026-11-30T07:09:59Z" },
        latestQuote: { bp: 278.8, ap: 278.9, t: "2026-11-30T07:09:59Z" },
      },
      NVDA: {
        latestTrade: { p: 190.12, s: 50, t: "2026-11-30T07:09:58Z" },
        latestQuote: { bp: 190.1, ap: 190.15, t: "2026-11-30T07:09:58Z" },
      },
    };
    const fetchImpl = vi.fn(
      async (_input: string | URL | Request, _init?: RequestInit) =>
        new Response(JSON.stringify(raw), { status: 200 }),
    );

    const client = createAlpacaClient({
      apiKeyId: "alpaca-key",
      apiSecretKey: "alpaca-secret",
      fetchImpl,
      now: fixedNow,
    });
    const result = await client.getStockSnapshots(["AAPL", "NVDA"]);

    const [url, init] = fetchImpl.mock.calls[0];
    const parsed = new URL(String(url));
    expect(parsed.origin + parsed.pathname).toBe(
      "https://data.alpaca.markets/v2/stocks/snapshots",
    );
    expect(parsed.searchParams.get("symbols")).toBe("AAPL,NVDA");
    expect(parsed.searchParams.get("feed")).toBe("sip");

    const headers = new Headers(init?.headers);
    expect(headers.get("APCA-API-KEY-ID")).toBe("alpaca-key");
    expect(headers.get("APCA-API-SECRET-KEY")).toBe("alpaca-secret");
    expect(headers.get("Accept")).toBe("application/json");

    expect(result.source).toBe("Alpaca");
    expect(result.category).toBe("live-market");
    expect(result.retrievedAt).toBe("2026-11-30T07:10:00.000Z");
    expect(result.data).toEqual([
      { symbol: "AAPL", ...raw.AAPL },
      { symbol: "NVDA", ...raw.NVDA },
    ]);
    expect(result.raw).toEqual(raw);
  });

  it("fetches an exact-expiration OPRA option chain and follows pagination", async () => {
    const page1 = {
      snapshots: {
        AAPL261218C00300000: {
          greeks: { delta: 0.45, gamma: 0.02 },
          impliedVolatility: 0.31,
          latestQuote: { bp: 8.1, ap: 8.3 },
        },
      },
      next_page_token: "next-token",
    };
    const page2 = {
      snapshots: {
        AAPL261218P00250000: {
          greeks: { delta: -0.2, gamma: 0.01 },
          impliedVolatility: 0.29,
          latestQuote: { bp: 2.1, ap: 2.2 },
        },
      },
      next_page_token: null,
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

    const client = createAlpacaClient({
      apiKeyId: "alpaca-key",
      apiSecretKey: "alpaca-secret",
      fetchImpl,
      now: fixedNow,
    });
    const result = await client.getOptionChain("aapl", "2026-12-18");

    expect(fetchImpl).toHaveBeenCalledTimes(2);

    const firstUrl = new URL(String(fetchImpl.mock.calls[0][0]));
    expect(firstUrl.origin + firstUrl.pathname).toBe(
      "https://data.alpaca.markets/v1beta1/options/snapshots/AAPL",
    );
    expect(firstUrl.searchParams.get("feed")).toBe("opra");
    expect(firstUrl.searchParams.get("limit")).toBe("1000");
    expect(firstUrl.searchParams.get("expiration_date")).toBe("2026-12-18");
    expect(firstUrl.searchParams.get("page_token")).toBeNull();

    const secondUrl = new URL(String(fetchImpl.mock.calls[1][0]));
    expect(secondUrl.searchParams.get("page_token")).toBe("next-token");

    expect(result.category).toBe("options-chain");
    expect(result.data).toEqual([
      { symbol: "AAPL261218C00300000", ...page1.snapshots.AAPL261218C00300000 },
      { symbol: "AAPL261218P00250000", ...page2.snapshots.AAPL261218P00250000 },
    ]);
    expect(result.raw).toEqual({ pages: [page1, page2] });
  });

  it("requires both key ID and secret key", () => {
    expect(() =>
      createAlpacaClient({ apiKeyId: "key", apiSecretKey: "   " }),
    ).toThrow(/secret/i);
  });
});
