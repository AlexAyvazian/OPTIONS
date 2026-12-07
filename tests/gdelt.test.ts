import { describe, expect, it, vi } from "vitest";
import { createGdeltClient } from "../src/providers/gdelt.js";

describe("GDELT", () => {
  it("searches recent articles without an API key", async () => {
    const fetchImpl=vi.fn(async (input:string|URL|Request)=>{
      const url=new URL(String(input));
      expect(url.pathname).toBe("/api/v2/doc/doc");
      expect(url.searchParams.get("mode")).toBe("artlist");
      expect(url.searchParams.get("format")).toBe("json");
      expect(url.searchParams.get("timespan")).toBe("24h");
      expect(url.searchParams.get("query")).toContain("NVDA");
      return new Response(JSON.stringify({articles:[{
        url:"https://example.com/g1",title:"Nvidia market story",seendate:"20261207T142000Z",
        domain:"example.com",language:"English"
      }]}),{status:200});
    });
    const client=createGdeltClient({fetchImpl,now:()=>new Date("2026-12-07T14:30:00Z")});
    const result=await client.search("NVDA");
    expect(result.category).toBe("news");
    expect(result.data[0]).toMatchObject({title:"Nvidia market story",url:"https://example.com/g1"});
  });
});
