import { describe,expect,it } from "vitest";
import { collectExtendedWall } from "../src/providers/extended-wall.js";
import type { FetchLike } from "../src/providers/types.js";
const now=()=>new Date("2026-12-11T05:25:00Z");

describe("actionable and credential-safe provider failure diagnostics",()=>{
 it("reports Congress.gov 400 structured errors and removes echoed source keys",async()=>{
   const key="CONGRESS_TEST_API_KEY_NEVER_LEAK";
   const fetchImpl:FetchLike=async()=>new Response(JSON.stringify({error:{message:"Invalid parameter fromDateTime for key "+key}}),{status:400,statusText:"Bad Request"});
   const wall=await collectExtendedWall({CONGRESS_API_KEY:key},"macro",{fetchImpl,now});
   expect(wall.failures[0].message).toContain("Invalid parameter fromDateTime");
   expect(JSON.stringify(wall)).not.toContain(key);
 });
 it("reports the FRED fallback HTTP failure code alongside the original BLS 429 without echoing a key",async()=>{
   const key="FRED_NEVER_LEAK";
   const fetchImpl:FetchLike=async(input)=>{
     const url=new URL(String(input));
     if(url.hostname==="api.bls.gov")return new Response("Quota exceeded",{status:429,statusText:"Too Many Requests"});
     return new Response(JSON.stringify({error:"Invalid key "+key}),{status:400,statusText:"Bad Request"});
   };
   const wall=await collectExtendedWall({BLS_API_KEY:"bls-valid",FRED_API_KEY:key},"macro",{fetchImpl,now});
   expect(wall.failures[0].message).toContain("BLS HTTP 429");
   expect(wall.failures[0].message).toContain("FRED HTTP 400");
   expect(JSON.stringify(wall)).not.toContain(key);
 });
});
