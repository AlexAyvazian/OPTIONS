import { describe, expect, it } from "vitest";
import { deriveOwnershipActivity } from "../src/intelligence/derived-ownership-activity.js";
import type { ProviderEnvelope } from "../src/providers/types.js";

function secFilings():ProviderEnvelope<unknown>{
  return {
    source:"SEC EDGAR",
    category:"filings",
    retrievedAt:"2026-12-07T14:30:00Z",
    data:{
      filings:{
        recent:{
          form:["10-Q","4","4","8-K","4/A"],
          filingDate:["2026-11-01","2026-11-20","2026-12-02","2026-12-03","2026-12-04"],
          accessionNumber:["a","b","c","d","e"],
          primaryDocument:["10q.htm","xslF345X05/form4.xml","form4.xml","8k.htm","form4a.xml"],
        },
      },
    },
    raw:{},
  };
}

function congressTrades():ProviderEnvelope<unknown>{
  return {
    source:"Bargo Congress",
    category:"congress-trades",
    retrievedAt:"2026-12-07T14:30:00Z",
    data:[
      {
        member:"House Member",chamber:"house",ticker:"NVDA",type:"purchase",
        transactionDate:"2026-11-10",disclosureDate:"2026-12-01",
        amountRange:"$1,001 - $15,000",
      },
      {
        member:"House Member 2",chamber:"house",ticker:"NVDA",type:"sale",
        transactionDate:"2026-11-11",disclosureDate:"2026-12-02",
        amountRange:"$15,001 - $50,000",
      },
      {
        member:"Senator",chamber:"senate",ticker:"NVDA",type:"purchase",
        transactionDate:"2026-11-12",disclosureDate:"2026-12-03",
        amountRange:"$1,001 - $15,000",
      },
    ],
    raw:{},
  };
}

describe("deriveOwnershipActivity",()=>{
  it("uses official SEC submissions for recent insider Form 4 filing activity without inventing buy/sell direction",()=>{
    const result=deriveOwnershipActivity([secFilings()]);
    expect(result.insider).toEqual({
      source:"SEC EDGAR",
      form4Count:3,
      latestFilingDate:"2026-12-04",
      direction:null,
      method:"Recent SEC Form 4 / Form 4-A filing count; transaction direction is not inferred from filing metadata.",
    });
  });

  it("summarizes keyless congressional disclosures by chamber and transaction type",()=>{
    const result=deriveOwnershipActivity([congressTrades()]);
    expect(result.government).toEqual({
      source:"Bargo Congress",
      attributionRequired:true,
      senate:{
        recordCount:1,purchaseCount:1,saleCount:0,
        latestTransactionDate:"2026-11-12",latestDisclosureDate:"2026-12-03",
      },
      house:{
        recordCount:2,purchaseCount:1,saleCount:1,
        latestTransactionDate:"2026-11-11",latestDisclosureDate:"2026-12-02",
      },
      combined:{
        recordCount:3,purchaseCount:2,saleCount:1,
        latestDisclosureDate:"2026-12-03",
      },
    });
  });

  it("returns explicit unavailable summaries when no activity evidence exists",()=>{
    const result=deriveOwnershipActivity([]);
    expect(result.insider).toMatchObject({
      source:null,form4Count:0,latestFilingDate:null,direction:null,
    });
    expect(result.government.source).toBeNull();
    expect(result.government.combined).toEqual({
      recordCount:0,purchaseCount:0,saleCount:0,latestDisclosureDate:null,
    });
  });
});
