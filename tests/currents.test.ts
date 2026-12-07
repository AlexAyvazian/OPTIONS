import { describe, expect, it, vi } from "vitest";
import { createCurrentsClient } from "../src/providers/currents.js";

describe("Currents", () => {
  it("uses the free search endpoint with bearer authentication", async () => {
    const fetchImpl=vi.fn(async (input:string|URL|Request, init?:RequestInit)=>{
      const url=new URL(String(input));
      expect(url.pathname).toBe("/v1/search");
      expect(url.searchParams.get("keywords")).toBe("NVDA");
      expect(url.searchParams.get("language")).toBe("en");
      expect(new Headers(init?.headers).get("authorization")).toBe("Bearer currents-key");
      return new Response(JSON.stringify({news:[{
        id:"c1",title:"NVDA headline",description:"Update",url:"https://example.com/c1",
        published:"2026-12-07T14:20:00+00:00",author:"Reporter"
      }]}),{status:200});
    });
    const client=createCurrentsClient({apiKey:"currents-key",fetchImpl,now:()=>new Date("2026-12-07T14:30:00Z")});
    const result=await client.search("NVDA",new Date("2026-12-07T08:30:00Z"),new Date("2026-12-07T14:30:00Z"));
    expect(result.category).toBe("news");
    expect(result.data[0]).toMatchObject({title:"NVDA headline",url:"https://example.com/c1"});
  });
});
