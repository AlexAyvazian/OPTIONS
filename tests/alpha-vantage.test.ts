import { describe, expect, it, vi } from "vitest";
import { createAlphaVantageClient } from "../src/providers/alpha-vantage.js";

const fixedNow = () => new Date("2026-11-30T08:45:00Z");

describe("Alpha Vantage provider", () => {
  it("fetches ticker-filtered recent news sentiment", async () => {
    const raw = {
      items: "1",
      feed: [
        {
          title: "Nvidia headline",
          time_published: "20261130T083000",
          ticker_sentiment: [
            {
              ticker: "NVDA",
              relevance_score: "0.95",
              ticker_sentiment_score: "0.35",
              ticker_sentiment_label: "Bullish",
            },
          ],
        },
      ],
    };
    const fetchImpl = vi.fn(
      async (_input: string | URL | Request, _init?: RequestInit) =>
        new Response(JSON.stringify(raw), { status: 200 }),
    );

    const client = createAlphaVantageClient({
      apiKey: "alpha-key",
      fetchImpl,
      now: fixedNow,
    });
    const result = await client.getNewsSentiment(
      "nvda",
      "20261129T0845",
      50,
    );

    const [url, init] = fetchImpl.mock.calls[0];
    const parsed = new URL(String(url));
    expect(parsed.origin + parsed.pathname).toBe(
      "https://www.alphavantage.co/query",
    );
    expect(parsed.searchParams.get("function")).toBe("NEWS_SENTIMENT");
    expect(parsed.searchParams.get("tickers")).toBe("NVDA");
    expect(parsed.searchParams.get("time_from")).toBe("20261129T0845");
    expect(parsed.searchParams.get("sort")).toBe("LATEST");
    expect(parsed.searchParams.get("limit")).toBe("50");
    expect(parsed.searchParams.get("apikey")).toBe("alpha-key");
    expect(new Headers(init?.headers).get("Accept")).toBe("application/json");

    expect(result.source).toBe("Alpha Vantage");
    expect(result.category).toBe("news-sentiment");
    expect(result.retrievedAt).toBe("2026-11-30T08:45:00.000Z");
    expect(result.data).toEqual(raw.feed);
    expect(result.raw).toEqual(raw);
  });

  it("fetches realtime 5-minute RSI and normalizes timestamped values", async () => {
    const raw = {
      "Meta Data": {
        "1: Symbol": "NVDA",
        "2: Indicator": "Relative Strength Index (RSI)",
        "5: Time Zone": "UTC",
      },
      "Technical Analysis: RSI": {
        "2026-11-30 08:40": { RSI: "68.5" },
        "2026-11-30 08:35": { RSI: "66.2" },
      },
    };
    const fetchImpl = vi.fn(
      async (_input: string | URL | Request, _init?: RequestInit) =>
        new Response(JSON.stringify(raw), { status: 200 }),
    );

    const client = createAlphaVantageClient({
      apiKey: "alpha-key",
      fetchImpl,
      now: fixedNow,
    });
    const result = await client.getRsi("NVDA", {
      interval: "5min",
      timePeriod: 14,
      seriesType: "close",
      entitlement: "realtime",
    });

    const [url] = fetchImpl.mock.calls[0];
    const parsed = new URL(String(url));
    expect(parsed.searchParams.get("function")).toBe("RSI");
    expect(parsed.searchParams.get("symbol")).toBe("NVDA");
    expect(parsed.searchParams.get("interval")).toBe("5min");
    expect(parsed.searchParams.get("time_period")).toBe("14");
    expect(parsed.searchParams.get("series_type")).toBe("close");
    expect(parsed.searchParams.get("entitlement")).toBe("realtime");
    expect(parsed.searchParams.get("apikey")).toBe("alpha-key");

    expect(result.category).toBe("technical-indicator");
    expect(result.data).toEqual([
      {
        timestamp: "2026-11-30T08:40:00.000Z",
        providerTimestamp: "2026-11-30 08:40",
        timeZone: "UTC",
        rsi: 68.5,
      },
      {
        timestamp: "2026-11-30T08:35:00.000Z",
        providerTimestamp: "2026-11-30 08:35",
        timeZone: "UTC",
        rsi: 66.2,
      },
    ]);
    expect(result.raw).toEqual(raw);
  });

  it("turns Alpha Vantage 200-level entitlement/rate-limit payloads into failures", async () => {
    const fetchImpl = vi.fn(
      async (_input: string | URL | Request, _init?: RequestInit) =>
        new Response(
          JSON.stringify({
            Information: "This endpoint requires a premium subscription.",
          }),
          { status: 200 },
        ),
    );

    const client = createAlphaVantageClient({
      apiKey: "alpha-key",
      fetchImpl,
      now: fixedNow,
    });

    await expect(
      client.getNewsSentiment("NVDA", "20261129T0845", 50),
    ).rejects.toThrow(/premium subscription/i);
  });

  it("requires an API key", () => {
    expect(() =>
      createAlphaVantageClient({ apiKey: "   " }),
    ).toThrow(/API key/i);
  });
});
