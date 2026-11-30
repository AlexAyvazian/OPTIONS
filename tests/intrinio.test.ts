import { describe, expect, it, vi } from "vitest";
import { createIntrinioClient } from "../src/providers/intrinio.js";

const fixedNow = () => new Date("2026-11-30T07:00:00Z");

describe("Intrinio provider", () => {
  it("fetches ticker-specific unusual options activity with realtime source and bearer auth", async () => {
    const raw = {
      trades: [
        {
          symbol: "NVDA",
          timestamp: "2026-11-30T06:59:00Z",
          type: "sweep",
          total_value: 1500000,
          sentiment: "Bullish",
        },
      ],
    };
    const fetchImpl = vi.fn(
      async (_input: string | URL | Request, _init?: RequestInit) =>
        new Response(JSON.stringify(raw), { status: 200 }),
    );

    const client = createIntrinioClient({
      apiKey: "intrinio-key",
      fetchImpl,
      now: fixedNow,
    });
    const result = await client.getUnusualActivity("nvda");

    const [url, init] = fetchImpl.mock.calls[0];
    const parsed = new URL(String(url));
    expect(parsed.origin + parsed.pathname).toBe(
      "https://api-v2.intrinio.com/options/unusual_activity/NVDA",
    );
    expect(parsed.searchParams.get("source")).toBe("realtime");

    const headers = new Headers(init?.headers);
    expect(headers.get("Authorization")).toBe("Bearer intrinio-key");
    expect(headers.get("Accept")).toBe("application/json");

    expect(result.source).toBe("Intrinio");
    expect(result.category).toBe("options-flow");
    expect(result.retrievedAt).toBe("2026-11-30T07:00:00.000Z");
    expect(result.data).toEqual(raw.trades);
    expect(result.raw).toEqual(raw);
  });

  it("fetches a realtime option chain with Greeks and implied volatility", async () => {
    const raw = {
      chain: [
        {
          option: {
            ticker: "NVDA",
            expiration: "2026-12-18",
            strike: 200,
            type: "call",
          },
          price: {
            last: 9.1,
            bid: 9,
            ask: 9.2,
            volume: 1200,
            open_interest: 5000,
          },
          stats: {
            implied_volatility: 0.42,
            delta: 0.48,
            gamma: 0.02,
            theta: -0.12,
            vega: 0.21,
            underlying_price: 198.5,
          },
        },
      ],
    };
    const fetchImpl = vi.fn(
      async (_input: string | URL | Request, _init?: RequestInit) =>
        new Response(JSON.stringify(raw), { status: 200 }),
    );

    const client = createIntrinioClient({
      apiKey: "intrinio-key",
      fetchImpl,
      now: fixedNow,
    });
    const result = await client.getOptionChain("NVDA", "2026-12-18");

    const [url] = fetchImpl.mock.calls[0];
    const parsed = new URL(String(url));
    expect(parsed.origin + parsed.pathname).toBe(
      "https://api-v2.intrinio.com/options/chain/NVDA/2026-12-18/realtime",
    );
    expect(parsed.searchParams.get("source")).toBe("realtime");
    expect(parsed.searchParams.get("show_stats")).toBe("true");
    expect(parsed.searchParams.get("moneyness")).toBe("all");

    expect(result.source).toBe("Intrinio");
    expect(result.category).toBe("options-chain");
    expect(result.data).toEqual(raw.chain);
    expect(result.raw).toEqual(raw);
  });

  it("requires an API key", () => {
    expect(() => createIntrinioClient({ apiKey: "   " })).toThrow(/API key/i);
  });
});
