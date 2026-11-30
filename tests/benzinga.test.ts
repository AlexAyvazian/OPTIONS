import { describe, expect, it, vi } from "vitest";
import { createBenzingaClient } from "../src/providers/benzinga.js";

const fixedNow = () => new Date("2026-11-30T08:15:00Z");

describe("Benzinga provider", () => {
  it("fetches ticker news with token query authentication", async () => {
    const raw = [
      {
        id: 123,
        created: "Sun, 30 Nov 2026 03:14:30 -0500",
        updated: "Sun, 30 Nov 2026 03:14:40 -0500",
        title: "Nvidia headline",
        stocks: [{ name: "NVDA" }],
      },
    ];
    const fetchImpl = vi.fn(
      async (_input: string | URL | Request, _init?: RequestInit) =>
        new Response(JSON.stringify(raw), { status: 200 }),
    );

    const client = createBenzingaClient({
      apiKey: "benzinga-key",
      fetchImpl,
      now: fixedNow,
    });
    const result = await client.getNews("nvda", 50);

    const [url, init] = fetchImpl.mock.calls[0];
    const parsed = new URL(String(url));
    expect(parsed.origin + parsed.pathname).toBe(
      "https://api.benzinga.com/api/v2/news",
    );
    expect(parsed.searchParams.get("token")).toBe("benzinga-key");
    expect(parsed.searchParams.get("tickers")).toBe("NVDA");
    expect(parsed.searchParams.get("page")).toBe("0");
    expect(parsed.searchParams.get("pageSize")).toBe("50");
    expect(parsed.searchParams.get("displayOutput")).toBe("headline");
    expect(parsed.searchParams.get("sort")).toBe("created:desc");
    expect(new Headers(init?.headers).get("Accept")).toBe("application/json");

    expect(result.source).toBe("Benzinga");
    expect(result.category).toBe("news");
    expect(result.retrievedAt).toBe("2026-11-30T08:15:00.000Z");
    expect(result.data).toEqual(raw);
    expect(result.raw).toEqual(raw);
  });

  it("fetches analyst consensus with the unsimplified rating distribution", async () => {
    const raw = {
      aggregate_ratings: {
        strong_buy: 7,
        buy: 12,
        hold: 5,
        sell: 2,
        strong_sell: 0,
      },
      consensus_price_target: 293.69,
      consensus_rating: "BUY",
      updated_at: "2026-11-30T08:12:00Z",
      total_analyst_count: 50,
      unique_analyst_count: 26,
    };
    const fetchImpl = vi.fn(
      async (_input: string | URL | Request, _init?: RequestInit) =>
        new Response(JSON.stringify(raw), { status: 200 }),
    );

    const client = createBenzingaClient({
      apiKey: "benzinga-key",
      fetchImpl,
      now: fixedNow,
    });
    const result = await client.getConsensusRatings("NVDA");

    const [url] = fetchImpl.mock.calls[0];
    const parsed = new URL(String(url));
    expect(parsed.origin + parsed.pathname).toBe(
      "https://api.benzinga.com/api/v1/consensus-ratings",
    );
    expect(parsed.searchParams.get("token")).toBe("benzinga-key");
    expect(parsed.searchParams.get("parameters[tickers]")).toBe("NVDA");
    expect(parsed.searchParams.get("simplify")).toBe("false");
    expect(parsed.searchParams.get("aggregate_type")).toBe("number");

    expect(result.category).toBe("analyst-ratings");
    expect(result.data).toEqual([raw]);
    expect(result.raw).toEqual(raw);
  });

  it("fetches recent individual analyst actions", async () => {
    const rating = {
      action_company: "Upgrades",
      rating_current: "Buy",
      rating_prior: "Hold",
      ticker: "NVDA",
      updated: 1796026200,
    };
    const raw = { ratings: [rating] };
    const fetchImpl = vi.fn(
      async (_input: string | URL | Request, _init?: RequestInit) =>
        new Response(JSON.stringify(raw), { status: 200 }),
    );

    const client = createBenzingaClient({
      apiKey: "benzinga-key",
      fetchImpl,
      now: fixedNow,
    });
    const result = await client.getRatings("NVDA", 100);

    const [url] = fetchImpl.mock.calls[0];
    const parsed = new URL(String(url));
    expect(parsed.origin + parsed.pathname).toBe(
      "https://api.benzinga.com/api/v2.1/calendar/ratings",
    );
    expect(parsed.searchParams.get("token")).toBe("benzinga-key");
    expect(parsed.searchParams.get("parameters[tickers]")).toBe("NVDA");
    expect(parsed.searchParams.get("pagesize")).toBe("100");
    expect(parsed.searchParams.get("page")).toBe("0");
    expect(parsed.searchParams.get("fields")).toBe("*");

    expect(result.category).toBe("analyst-ratings");
    expect(result.data).toEqual([rating]);
    expect(result.raw).toEqual(raw);
  });

  it("fetches unusual options activity with Benzinga-reported sentiment", async () => {
    const activity = {
      ticker: "NVDA",
      option_symbol: "NVDA261218C00200000",
      sentiment: "BULLISH",
      cost_basis: "450000.0",
      date: "2026-11-30",
      time: "03:14:00",
      updated: 1796026440,
    };
    const raw = { option_activity: [activity] };
    const fetchImpl = vi.fn(
      async (_input: string | URL | Request, _init?: RequestInit) =>
        new Response(JSON.stringify(raw), { status: 200 }),
    );

    const client = createBenzingaClient({
      apiKey: "benzinga-key",
      fetchImpl,
      now: fixedNow,
    });
    const result = await client.getOptionActivity("NVDA", 100);

    const [url] = fetchImpl.mock.calls[0];
    const parsed = new URL(String(url));
    expect(parsed.origin + parsed.pathname).toBe(
      "https://api.benzinga.com/api/v1/signal/option_activity",
    );
    expect(parsed.searchParams.get("token")).toBe("benzinga-key");
    expect(parsed.searchParams.get("parameters[tickers]")).toBe("NVDA");
    expect(parsed.searchParams.get("page")).toBe("0");
    expect(parsed.searchParams.get("pageSize")).toBe("100");

    expect(result.category).toBe("options-flow");
    expect(result.data).toEqual([activity]);
    expect(result.raw).toEqual(raw);
  });


  it("fetches ticker earnings calendar events", async () => {
    const event = {
      ticker: "NVDA",
      date: "2026-12-04",
      time: "16:00:00",
      eps_est: "1.31",
      eps_prior: "1.12",
      importance: 5,
      date_confirmed: 1,
    };
    const raw = { earnings: [event] };
    const fetchImpl = vi.fn(
      async (_input: string | URL | Request, _init?: RequestInit) =>
        new Response(JSON.stringify(raw), { status: 200 }),
    );

    const client = createBenzingaClient({
      apiKey: "benzinga-key",
      fetchImpl,
      now: fixedNow,
    });
    const result = await client.getEarnings("NVDA", 50);

    const [url] = fetchImpl.mock.calls[0];
    const parsed = new URL(String(url));
    expect(parsed.origin + parsed.pathname).toBe(
      "https://api.benzinga.com/api/v2.1/calendar/earnings",
    );
    expect(parsed.searchParams.get("token")).toBe("benzinga-key");
    expect(parsed.searchParams.get("parameters[tickers]")).toBe("NVDA");
    expect(parsed.searchParams.get("page")).toBe("0");
    expect(parsed.searchParams.get("pagesize")).toBe("50");
    expect(parsed.searchParams.get("fields")).toBe("*");

    expect(result.category).toBe("earnings-catalyst");
    expect(result.data).toEqual([event]);
    expect(result.raw).toEqual(raw);
  });

  it("fetches company guidance separately from earnings", async () => {
    const guidance = {
      ticker: "NVDA",
      date: "2026-11-28",
      period: "Q4",
      revenue_guidance_min: "65000000000",
      revenue_guidance_max: "67000000000",
    };
    const raw = { guidance: [guidance] };
    const fetchImpl = vi.fn(
      async (_input: string | URL | Request, _init?: RequestInit) =>
        new Response(JSON.stringify(raw), { status: 200 }),
    );

    const client = createBenzingaClient({
      apiKey: "benzinga-key",
      fetchImpl,
      now: fixedNow,
    });
    const result = await client.getGuidance("NVDA", 50);

    const [url] = fetchImpl.mock.calls[0];
    const parsed = new URL(String(url));
    expect(parsed.origin + parsed.pathname).toBe(
      "https://api.benzinga.com/api/v2.1/calendar/guidance",
    );
    expect(parsed.searchParams.get("token")).toBe("benzinga-key");
    expect(parsed.searchParams.get("parameters[tickers]")).toBe("NVDA");
    expect(parsed.searchParams.get("page")).toBe("0");
    expect(parsed.searchParams.get("pagesize")).toBe("50");
    expect(parsed.searchParams.get("fields")).toBe("*");

    expect(result.category).toBe("guidance-catalyst");
    expect(result.data).toEqual([guidance]);
    expect(result.raw).toEqual(raw);
  });

  it("requires an API key", () => {
    expect(() => createBenzingaClient({ apiKey: "   " })).toThrow(/API key/i);
  });
});
