import { describe,expect,it } from "vitest";
import { collectExtendedWall } from "../src/providers/extended-wall.js";
import type { FetchLike } from "../src/providers/types.js";

describe("provider strict-format and sanitized fallback errors",()=>{
 it("sends Congress.gov fromDateTime without fractional milliseconds",async()=>{
  let date="";
  const fetchImpl:FetchLike=async(input)=>{
    const url=new URL(String(input));
    date=url.searchParams.get("fromDateTime")??"";
    return new Response(JSON.stringify({bills:[]}),{status:200});
  };
  await collectExtendedWall({CONGRESS_API_KEY:"example"},"macro",{fetchImpl,now:()=>new Date("2026-12-11T05:21:02.522Z")});
  expect(date).toMatch(/^2026-11-27T05:21:02Z$/);
  expect(date).not.toContain(".");
 });
 it("surfaces a sanitized FRED diagnostic after the real BLS 429 rather than hiding it",async()=>{
  const key="FRED_KEY_MUST_NOT_APPEAR";
  const fetchImpl:FetchLike=async(input)=>{
    if(String(input).includes("api.bls.gov"))return new Response("Rate limited",{status:429,statusText:"Too Many Requests"});
    throw new TypeError("FRED network test failed: "+key);
  };
  const result=await collectExtendedWall({BLS_API_KEY:"bls",FRED_API_KEY:key},"macro",{fetchImpl,now:()=>new Date("2026-12-11T05:21:02Z")});
  expect(result.failures[0]?.message).toContain("FRED network test failed");
  expect(JSON.stringify(result)).not.toContain(key);
 });
});