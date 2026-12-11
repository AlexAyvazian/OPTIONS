import { describe,expect,it } from "vitest";
import { collectExtendedWall } from "../src/providers/extended-wall.js";
import type { FetchLike } from "../src/providers/types.js";
const now=()=>new Date("2026-12-11T06:00:00Z");

describe("live provider regression fixes",()=>{
 it("never echoes an API key received in upstream HTTP-200 quota messages, and avoids repeating failed Alpha calls",async()=>{
   let calls=0;
   const key="TOP-SECRET-DEMO-KEY";
   const fetchImpl:FetchLike=async()=>{calls++;
     return new Response(JSON.stringify({Information:"We have detected your API key as "+key+" and our standard API rate limit is 25 requests per day."}),{status:200});
   };
   for(let i=0;i<2;i++){
     const r=await collectExtendedWall({ALPHAVANTAGE_API_KEY:key},"daily",{fetchImpl,now});
     expect(JSON.stringify(r)).not.toContain(key);
     expect(r.failures).toEqual([expect.objectContaining({source:"Alpha Vantage",message:expect.stringContaining("25 requests per day")})]);
   }
   expect(calls).toBe(1);
 });
 it("uses the Congress.gov required plus-as-space URL sort instead of invalid %2B",async()=>{
   let urlText="";
   const fetchImpl:FetchLike=async(input)=>{
     urlText=String(input);
     return new Response(JSON.stringify({bills:[{title:"Tax relief for working families",latestAction:{actionDate:"2026-12-10"}}]}),{status:200});
   };
   const result=await collectExtendedWall({CONGRESS_API_KEY:"example"},"macro",{fetchImpl,now});
   expect(urlText).toContain("sort=updateDate+desc");
   expect(urlText).not.toContain("sort=updateDate%2Bdesc");
   expect(result.failures).toEqual([]);
   expect(result.items).toHaveLength(1);
 });
 it("requests Mediastack documented plural filter fields and a broad business category",async()=>{
   let call:URL|undefined;
   const fetchImpl:FetchLike=async(input)=>{
     call=new URL(String(input));
     return new Response(JSON.stringify({data:[{title:"Markets prepare for Federal Reserve",published_at:"2026-12-10T21:00:00Z",url:"https://example.com/markets"}]}),{status:200});
   };
   const result=await collectExtendedWall({MEDIASTACK_API_KEY:"test"},"daily",{fetchImpl,now});
   expect(call?.pathname).toBe("/v1/news");
   expect(call?.searchParams.get("countries")).toBe("us");
   expect(call?.searchParams.get("languages")).toBe("en");
   expect(call?.searchParams.get("categories")).toBe("business");
   expect(call?.searchParams.has("country")).toBe(false);
   expect(call?.searchParams.has("language")).toBe(false);
   expect(result.items).toHaveLength(1);
 });
});
