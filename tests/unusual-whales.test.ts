import { describe, expect, it, vi } from "vitest";
import { createUnusualWhalesClient } from "../src/providers/unusual-whales.js";

const fixedNow = () => new Date("2026-11-30T06:50:00Z");

describe("Unusual Whales provider", () => {
  it("fetches ticker flow alerts with bearer auth and preserves raw data", async () => {
    const raw = {
      data: [
        {
          ticker_symbol: "NVDA",
          total_premium: 2400000,
          type: "RepeatedHits",
        },
      ],
    };
    const fetchImpl = vi.fn(
      async (_input: string | URL | Request, _init?: RequestInit) =>
        new Response(JSON.stringify(raw), { status: 200 }),
    );

    const client = createUnusualWhalesClient({
      apiKey: "uw-key",
      fetchImpl,
      now: fixedNow,
    });
    const result = await client.getFlowAlerts("NVDA", {
      unusual: true,
      limit: 25,
      minPremium: 10000,
    });

    const [url, init] = fetchImpl.mock.calls[0];
    const parsed = new URL(String(url));
    expect(parsed.origin + parsed.pathname).toBe(
      "https://api.unusualwhales.com/api/option-trades/flow-alerts",
    );
    expect(parsed.searchParams.get("ticker_symbol")).toBe("NVDA");
    expect(parsed.searchParams.get("unusual")).toBe("true");
    expect(parsed.searchParams.get("limit")).toBe("25");
    expect(parsed.searchParams.get("min_premium")).toBe("10000");

    const headers = new Headers(init?.headers);
    expect(headers.get("Authorization")).toBe("Bearer uw-key");
    expect(headers.get("Accept")).toBe("application/json");

    expect(result.source).toBe("Unusual Whales");
    expect(result.category).toBe("options-flow");
    expect(result.retrievedAt).toBe("2026-11-30T06:50:00.000Z");
    expect(result.data).toEqual(raw.data);
    expect(result.raw).toEqual(raw);
  });

  it("fetches ticker-filtered market news", async () => {
    const raw = {
      data: [
        {
          headline: "Nvidia announces new accelerator",
          sentiment: "positive",
          tickers: ["NVDA"],
        },
      ],
    };
    const fetchImpl = vi.fn(
      async (_input: string | URL | Request, _init?: RequestInit) =>
        new Response(JSON.stringify(raw), { status: 200 }),
    );

    const client = createUnusualWhalesClient({
      apiKey: "uw-key",
      fetchImpl,
      now: fixedNow,
    });
    const result = await client.getNews("NVDA", {
      limit: 20,
      majorOnly: true,
    });

    const [url] = fetchImpl.mock.calls[0];
    const parsed = new URL(String(url));
    expect(parsed.pathname).toBe("/api/news/headlines");
    expect(parsed.searchParams.get("ticker")).toBe("NVDA");
    expect(parsed.searchParams.get("major_only")).toBe("true");
    expect(parsed.searchParams.get("limit")).toBe("20");
    expect(result.category).toBe("news");
    expect(result.data).toEqual(raw.data);
  });
});
