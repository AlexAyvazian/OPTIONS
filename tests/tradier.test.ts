import { describe, expect, it, vi } from "vitest";
import { createTradierClient } from "../src/providers/tradier.js";
import { ProviderHttpError } from "../src/providers/http.js";

const fixedNow = () => new Date("2026-11-30T06:30:00Z");

describe("Tradier provider", () => {
  it("fetches live quotes with auth and preserves the raw provider payload", async () => {
    const raw = {
      quotes: {
        quote: {
          symbol: "AAPL",
          last: 278.85,
          bid: 278.8,
          ask: 278.9,
          volume: 123456,
        },
      },
    };
    const fetchImpl = vi.fn(async (_input: string | URL | Request, _init?: RequestInit) =>
      new Response(JSON.stringify(raw), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );

    const client = createTradierClient({
      accessToken: "tradier-token",
      fetchImpl,
      now: fixedNow,
    });
    const result = await client.getQuotes(["AAPL", "SPY"], true);

    expect(fetchImpl).toHaveBeenCalledTimes(1);
    const [url, init] = fetchImpl.mock.calls[0];
    const parsed = new URL(String(url));
    expect(parsed.origin + parsed.pathname).toBe("https://api.tradier.com/v1/markets/quotes");
    expect(parsed.searchParams.get("symbols")).toBe("AAPL,SPY");
    expect(parsed.searchParams.get("greeks")).toBe("true");
    expect(new Headers(init?.headers).get("Authorization")).toBe("Bearer tradier-token");
    expect(new Headers(init?.headers).get("Accept")).toBe("application/json");

    expect(result.source).toBe("Tradier");
    expect(result.category).toBe("live-market");
    expect(result.retrievedAt).toBe("2026-11-30T06:30:00.000Z");
    expect(result.data).toEqual([raw.quotes.quote]);
    expect(result.raw).toEqual(raw);
  });

  it("fetches an option chain with Greeks and normalizes a single contract into an array", async () => {
    const option = {
      symbol: "AAPL261218C00300000",
      option_type: "call",
      strike: 300,
      expiration_date: "2026-12-18",
      bid: 8.1,
      ask: 8.3,
      open_interest: 500,
      greeks: { delta: 0.45, gamma: 0.02, theta: -0.11, vega: 0.2, mid_iv: 0.31 },
    };
    const fetchImpl = vi.fn(async (_input: string | URL | Request, _init?: RequestInit) =>
      new Response(JSON.stringify({ options: { option } }), { status: 200 }),
    );

    const client = createTradierClient({ accessToken: "token", fetchImpl, now: fixedNow });
    const result = await client.getOptionChain("AAPL", "2026-12-18", true);

    const [url] = fetchImpl.mock.calls[0];
    const parsed = new URL(String(url));
    expect(parsed.pathname).toBe("/v1/markets/options/chains");
    expect(parsed.searchParams.get("symbol")).toBe("AAPL");
    expect(parsed.searchParams.get("expiration")).toBe("2026-12-18");
    expect(parsed.searchParams.get("greeks")).toBe("true");
    expect(result.category).toBe("options-chain");
    expect(result.data).toEqual([option]);
  });

  it("fetches valid option expirations before chain lookup", async () => {
    const raw = {
      expirations: {
        expiration: [
          { date: "2026-12-18", contract_size: 100, expiration_type: "standard" },
          { date: "2026-12-24", contract_size: 100, expiration_type: "weeklys" },
        ],
      },
    };
    const fetchImpl = vi.fn(async (_input: string | URL | Request, _init?: RequestInit) =>
      new Response(JSON.stringify(raw), { status: 200 }),
    );

    const client = createTradierClient({ accessToken: "token", fetchImpl, now: fixedNow });
    const result = await client.getOptionExpirations("AAPL");

    const [url] = fetchImpl.mock.calls[0];
    const parsed = new URL(String(url));
    expect(parsed.pathname).toBe("/v1/markets/options/expirations");
    expect(parsed.searchParams.get("symbol")).toBe("AAPL");
    expect(parsed.searchParams.get("includeAllRoots")).toBe("false");
    expect(parsed.searchParams.get("contractSize")).toBe("true");
    expect(parsed.searchParams.get("expirationType")).toBe("true");
    expect(result.category).toBe("options-expirations");
    expect(result.data).toEqual(raw.expirations.expiration);
  });

  it("returns an empty list for an empty Tradier option-chain response", async () => {
    const fetchImpl = vi.fn(async (_input: string | URL | Request, _init?: RequestInit) =>
      new Response(JSON.stringify({ options: null }), { status: 200 }),
    );
    const client = createTradierClient({ accessToken: "token", fetchImpl, now: fixedNow });

    const result = await client.getOptionChain("AAPL", "2026-12-18");

    expect(result.data).toEqual([]);
  });

  it("throws a provider-aware HTTP error on a failed request", async () => {
    const fetchImpl = vi.fn(async (_input: string | URL | Request, _init?: RequestInit) =>
      new Response(JSON.stringify({ fault: { faultstring: "invalid token" } }), {
        status: 401,
        statusText: "Unauthorized",
      }),
    );
    const client = createTradierClient({ accessToken: "bad-token", fetchImpl, now: fixedNow });

    await expect(client.getQuotes(["AAPL"])).rejects.toMatchObject({
      name: "ProviderHttpError",
      source: "Tradier",
      status: 401,
    } satisfies Partial<ProviderHttpError>);
  });
});
