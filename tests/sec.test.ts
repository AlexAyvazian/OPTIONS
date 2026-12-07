import { describe, expect, it, vi } from "vitest";
import { createSecClient } from "../src/providers/sec.js";

const fixedNow = () => new Date("2026-11-30T06:30:00Z");

describe("SEC EDGAR provider", () => {
  it("pads a CIK and fetches company submissions with a declared user agent", async () => {
    const raw = { cik: "320193", name: "Apple Inc.", filings: { recent: {} } };
    const fetchImpl = vi.fn(async (_input: string | URL | Request, _init?: RequestInit) =>
      new Response(JSON.stringify(raw), { status: 200 }),
    );

    const client = createSecClient({
      userAgent: "OptionGuard research@example.com",
      fetchImpl,
      now: fixedNow,
    });
    const result = await client.getSubmissions(320193);

    const [url, init] = fetchImpl.mock.calls[0];
    expect(String(url)).toBe(
      "https://data.sec.gov/submissions/CIK0000320193.json",
    );
    const headers = new Headers(init?.headers);
    expect(headers.get("User-Agent")).toBe("OptionGuard research@example.com");
    expect(headers.get("Accept-Encoding")).toBe("gzip, deflate");
    expect(headers.get("Accept")).toBe("application/json");

    expect(result.source).toBe("SEC EDGAR");
    expect(result.category).toBe("filings");
    expect(result.data).toEqual(raw);
    expect(result.raw).toEqual(raw);
  });

  it("fetches XBRL company facts from the SEC companyfacts endpoint", async () => {
    const raw = { cik: 320193, entityName: "Apple Inc.", facts: {} };
    const fetchImpl = vi.fn(async (_input: string | URL | Request, _init?: RequestInit) =>
      new Response(JSON.stringify(raw), { status: 200 }),
    );

    const client = createSecClient({
      userAgent: "OptionGuard research@example.com",
      fetchImpl,
      now: fixedNow,
    });
    const result = await client.getCompanyFacts("320193");

    const [url] = fetchImpl.mock.calls[0];
    expect(String(url)).toBe(
      "https://data.sec.gov/api/xbrl/companyfacts/CIK0000320193.json",
    );
    expect(result.category).toBe("fundamentals");
    expect(result.data).toEqual(raw);
  });

  it("resolves ticker to CIK from the official SEC company ticker map", async () => {
    const fetchImpl=vi.fn(async(input:string|URL|Request)=>{
      expect(String(input)).toBe("https://www.sec.gov/files/company_tickers.json");
      return new Response(JSON.stringify({
        "0":{cik_str:320193,ticker:"AAPL",title:"Apple Inc."},
        "1":{cik_str:1045810,ticker:"NVDA",title:"NVIDIA CORP"},
      }),{status:200});
    });
    const client=createSecClient({
      userAgent:"OptionGuard research@example.com",fetchImpl,now:fixedNow,
    });
    await expect(client.resolveCik("nvda")).resolves.toBe("1045810");
    await expect(client.resolveCik("MISSING")).resolves.toBeNull();
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("requires a declared SEC user agent", () => {
    expect(() => createSecClient({ userAgent: "   " })).toThrow(/user agent/i);
  });
});
