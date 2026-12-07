import { describe, expect, it, vi } from "vitest";
import { createTheNewsApiClient } from "../src/providers/the-news-api.js";

describe("The News API", () => {
  it("uses the free all-news search endpoint and preserves articles", async () => {
    const fetchImpl = vi.fn(async (input: string | URL | Request) => {
      const url = new URL(String(input));
      expect(url.pathname).toBe("/v1/news/all");
      expect(url.searchParams.get("api_token")).toBe("news-key");
      expect(url.searchParams.get("search")).toBe("NVDA");
      expect(url.searchParams.get("language")).toBe("en");
      return new Response(JSON.stringify({
        data: [{
          uuid: "1",
          title: "Nvidia update",
          description: "Company update",
          url: "https://example.com/story",
          published_at: "2026-12-07T14:20:00Z",
          source: "Example",
        }],
      }), { status: 200 });
    });
    const client=createTheNewsApiClient({apiToken:"news-key",fetchImpl,now:()=>new Date("2026-12-07T14:30:00Z")});
    const result=await client.search("NVDA", new Date("2026-12-07T08:30:00Z"));
    expect(result.category).toBe("news");
    expect(result.data[0]).toMatchObject({title:"Nvidia update",url:"https://example.com/story"});
  });
});
