import { describe,expect,it } from "vitest";
import { collectExtendedWall } from "../src/providers/extended-wall.js";
import type { FetchLike } from "../src/providers/types.js";
const now=()=>new Date("2026-12-11T05:00:00Z");

describe("BLS rate limit fallback using FRED published BLS statistics",()=>{
 it("retrieves real FRED observations on BLS 429 without claiming they came from BLS API",async()=>{
  const paths:string[]=[];
  const fetchImpl:FetchLike=async(input)=>{
    const url=new URL(String(input));
    paths.push(url.pathname);
    if(url.hostname==="api.bls.gov")return new Response("Rate limited",{status:429,statusText:"Too Many Requests"});
    if(url.hostname==="api.stlouisfed.org"){
      const series=url.searchParams.get("series_id");
      expect(url.searchParams.get("file_type")).toBe("json");
      const val=series==="UNRATE"?"4.2":series==="CPIAUCSL"?"331.2":"159402";
      return new Response(JSON.stringify({observations:[{date:"2026-11-01",value:val},{date:"2026-10-01",value:"."}]}),{status:200});
    }
    throw Error("Unexpected "+url.origin);
  };
  for(let n=0;n<2;n++){
   const result=await collectExtendedWall({BLS_API_KEY:"bls-key",FRED_API_KEY:"fred-key"},"macro",{fetchImpl,now});
   expect(result.failures).toEqual([]);
   expect(result.items).toHaveLength(3);
   expect(result.items.every(item=>item.source==="FRED (BLS series)" && item.kind==="macro")).toBe(true);
   expect(result.items.map(item=>item.label)).toEqual(expect.arrayContaining(["Unemployment Rate (seasonally adjusted)","Consumer Price Index (seasonally adjusted)","Nonfarm Payroll Employment (seasonally adjusted)"]));
   expect(result.items.find(item=>item.symbol==="UNRATE")?.value).toBe(4.2);
   expect(JSON.stringify(result)).not.toContain("fred-key");
  }
  expect(paths.filter(p=>p==="/publicAPI/v2/timeseries/data/")).toHaveLength(1);
  expect(paths.filter(p=>p==="/fred/series/observations")).toHaveLength(3);
 });
 it("preserves the original BLS error rather than substituting invented numbers when FRED also fails",async()=>{
  const fetchImpl:FetchLike=async(input)=>{
   if(String(input).includes("bls.gov"))return new Response("Rate limited",{status:429});
   return new Response("FRED limited",{status:403,statusText:"Forbidden"});
  };
  const r=await collectExtendedWall({BLS_API_KEY:"b",FRED_API_KEY:"f"},"macro",{fetchImpl,now});
  expect(r.items).toEqual([]);
  expect(r.failures).toEqual([expect.objectContaining({source:"BLS",message:expect.stringContaining("429")})]);
 });
});

describe("Congress.gov bill list OpenAPI",()=>{
 it("omits unsupported sort parameter and relies on the documented latest-action order",async()=>{
   let urlText="";
   const fetchImpl:FetchLike=async(input)=>{
     urlText=String(input);
     return new Response(JSON.stringify({bills:[{title:"Financial markets protection act",latestAction:{actionDate:"2026-12-10"}}]}),{status:200});
   };
   const result=await collectExtendedWall({CONGRESS_API_KEY:"test"},"macro",{fetchImpl,now});
   expect(new URL(urlText).searchParams.has("sort")).toBe(false);
   expect(new URL(urlText).searchParams.has("fromDateTime")).toBe(true);
   expect(result.failures).toEqual([]);
   expect(result.items).toHaveLength(1);
 });
});
