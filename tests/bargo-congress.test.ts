import { describe, expect, it, vi } from "vitest";
import { createBargoCongressClient } from "../src/providers/bargo-congress.js";

describe("Bargo congressional disclosures",()=>{
  it("fetches ticker-filtered House and Senate disclosures without an API key",async()=>{
    const fetchImpl=vi.fn(async(input:string|URL|Request)=>{
      const url=new URL(String(input));
      expect(url.origin).toBe("https://www.bargo.ai");
      expect(url.pathname).toBe("/free-apis/congress/v1/trades/NVDA");
      expect(url.searchParams.get("limit")).toBe("100");
      return new Response(JSON.stringify({
        trades:[
          {
            member:"Example House Member",chamber:"house",state:"CA",
            ticker:"NVDA",asset:"NVIDIA Corporation",type:"purchase",
            amount_range:"$1,001 - $15,000",transaction_date:"2026-11-20",
            disclosure_date:"2026-12-01",
            filing_portal:"https://disclosures-clerk.house.gov/FinancialDisclosure",
          },
          {
            member:"Example Senator",chamber:"senate",state:"TX",
            ticker:"NVDA",asset:"NVIDIA Corporation",type:"sale",
            amount_range:"$15,001 - $50,000",transaction_date:"2026-11-18",
            disclosure_date:"2026-11-30",
            filing_portal:"https://efdsearch.senate.gov/",
          },
        ],
        page:0,limit:100,count:2,
      }),{status:200});
    });

    const client=createBargoCongressClient({
      fetchImpl,now:()=>new Date("2026-12-07T14:30:00Z"),
    });
    const result=await client.getTrades("nvda",100);

    expect(result.source).toBe("Bargo Congress");
    expect(result.category).toBe("congress-trades");
    expect(result.data).toEqual([
      expect.objectContaining({
        member:"Example House Member",chamber:"house",ticker:"NVDA",
        type:"purchase",transactionDate:"2026-11-20",disclosureDate:"2026-12-01",
      }),
      expect.objectContaining({
        member:"Example Senator",chamber:"senate",ticker:"NVDA",
        type:"sale",
      }),
    ]);
  });
});
