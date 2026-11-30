import { describe, expect, it, vi } from "vitest";
import { createFredClient } from "../src/providers/fred.js";

const fixedNow = () => new Date("2026-11-30T06:30:00Z");

describe("FRED provider", () => {
  it("fetches observations and converts numeric values while preserving missing observations", async () => {
    const raw = {
      observations: [
        { date: "2026-11-27", value: "4.05" },
        { date: "2026-11-28", value: "." },
      ],
    };
    const fetchImpl = vi.fn(async (_input: string | URL | Request, _init?: RequestInit) =>
      new Response(JSON.stringify(raw), { status: 200 }),
    );

    const client = createFredClient({
      apiKey: "fred-key",
      fetchImpl,
      now: fixedNow,
    });
    const result = await client.getObservations("DGS10", {
      limit: 2,
      sortOrder: "desc",
    });

    const [url] = fetchImpl.mock.calls[0];
    const parsed = new URL(String(url));
    expect(parsed.origin + parsed.pathname).toBe(
      "https://api.stlouisfed.org/fred/series/observations",
    );
    expect(parsed.searchParams.get("series_id")).toBe("DGS10");
    expect(parsed.searchParams.get("api_key")).toBe("fred-key");
    expect(parsed.searchParams.get("file_type")).toBe("json");
    expect(parsed.searchParams.get("limit")).toBe("2");
    expect(parsed.searchParams.get("sort_order")).toBe("desc");

    expect(result.source).toBe("FRED");
    expect(result.category).toBe("macro");
    expect(result.data).toEqual([
      { date: "2026-11-27", value: 4.05 },
      { date: "2026-11-28", value: null },
    ]);
    expect(result.raw).toEqual(raw);
  });
});
