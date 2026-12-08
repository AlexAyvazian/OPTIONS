import { describe, expect, it } from "vitest";
import { createYahooChartClient } from "../src/providers/yahoo-chart.js";

const NOW=new Date("2026-12-08T06:30:00.000Z");

function payload(){
  const timestamps=Array.from({length:40},(_,i)=>Math.floor((NOW.getTime()-(39-i)*300_000)/1000));
  const closes=timestamps.map((_,i)=>100+i*.1);
  return {
    chart:{
      result:[{
        meta:{symbol:"NQ=F"},
        timestamp:timestamps,
        indicators:{quote:[{
          open:closes.map(v=>v-.05),
          high:closes.map(v=>v+.2),
          low:closes.map(v=>v-.2),
          close:closes,
          volume:closes.map((_,i)=>1000+i),
        }]},
      }],
      error:null,
    },
  };
}

describe("createYahooChartClient",()=>{
  it("invokes a Worker-style fetch with the global object as this",async()=>{
    const workerStyleFetch=function(
      this:unknown,
      _input:string|URL|Request,
      _init?:RequestInit,
    ):Promise<Response>{
      if(this!==globalThis){
        throw new Error("Illegal invocation: incorrect this");
      }
      return Promise.resolve(new Response(JSON.stringify(payload()),{status:200}));
    };

    const client=createYahooChartClient({
      fetchImpl:workerStyleFetch,
      now:()=>new Date(NOW),
      baseUrls:["https://query1.finance.yahoo.com"],
    });
    const result=await client.getTimeSeries("NQ",{
      interval:"5m",
      outputsize:40,
      assetType:"future",
    });

    expect(result.data).toHaveLength(40);
    expect(result.data[0]?.providerSymbol).toBe("NQ=F");
  });
});
