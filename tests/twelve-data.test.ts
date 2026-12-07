import { describe, expect, it, vi } from "vitest";
import { createTwelveDataClient } from "../src/providers/twelve-data.js";

describe("Twelve Data", () => {
  it("normalizes free 5-minute bars in UTC", async () => {
    const fetchImpl = vi.fn(async (input: string | URL | Request) => {
      const url = new URL(String(input));
      expect(url.pathname).toBe("/time_series");
      expect(url.searchParams.get("symbol")).toBe("NVDA");
      expect(url.searchParams.get("interval")).toBe("5min");
      expect(url.searchParams.get("outputsize")).toBe("100");
      expect(url.searchParams.get("timezone")).toBe("UTC");
      expect(url.searchParams.get("apikey")).toBe("free-key");
      return new Response(JSON.stringify({
        meta: { symbol: "NVDA", interval: "5min", timezone: "UTC" },
        values: [{ datetime: "2026-12-07 14:35:00", open: "100", high: "102", low: "99", close: "101", volume: "1000" }],
        status: "ok",
      }), { status: 200 });
    });
    const client = createTwelveDataClient({ apiKey: "free-key", fetchImpl, now: () => new Date("2026-12-07T14:36:00Z") });
    const result = await client.getTimeSeries("nvda");
    expect(result.source).toBe("Twelve Data");
    expect(result.category).toBe("market-bars");
    expect(result.data[0]).toMatchObject({ symbol: "NVDA", close: 101, volume: 1000, timestamp: "2026-12-07T14:35:00.000Z" });
  });
});
