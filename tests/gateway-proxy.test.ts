import { describe, expect, it, vi } from "vitest";
import { createAppRequestHandler } from "../src/server/app.js";

describe("Render to Cloudflare gateway proxy",()=>{
  it("forwards analysis to Cloudflare using only the gateway URL and shared secret",async()=>{
    const fetchImpl=vi.fn(async(input:string|URL|Request,init?:RequestInit)=>{
      const url=new URL(String(input));
      expect(url.origin).toBe("https://optionguard-api.example.workers.dev");
      expect(url.pathname).toBe("/api/analyze");
      expect(url.searchParams.get("symbol")).toBe("NVDA");
      expect(new Headers(init?.headers).get("x-optionguard-gateway-secret")).toBe("shared-secret");
      return new Response(JSON.stringify({
        request:{symbol:"NVDA"},
        providerStatus:[],
        snapshot:{symbol:"NVDA",generatedAt:"2026-12-07T14:30:00Z",selectedExpiration:null,evidence:[],failures:[]},
        analysis:{synthesis:{bias:"neutral",confidence:0,conflict:false,bullishScore:0,bearishScore:0,sources:[]},signals:[],freshness:[],rejectedRealtime:[]},
        derived:{},options:{sources:[],crossSource:{sourceCount:0}},ownership:{},
        technicals:{trend:"unavailable"},social:{events:[],highestSeverity:"none",newestAgeMinutes:null},
        tradePlan:{symbol:"NVDA",action:"wait",direction:"neutral",reasons:[],warnings:[],missing:[]},
      }),{status:200,headers:{"content-type":"application/json"}});
    });

    const handler=createAppRequestHandler({
      OPTIONGUARD_GATEWAY_URL:"https://optionguard-api.example.workers.dev",
      OPTIONGUARD_GATEWAY_SECRET:"shared-secret",
    },{fetchImpl});

    const response=await handler(new Request(
      "https://render-app.test/api/analyze?symbol=NVDA"
    ));
    expect(response.status).toBe(200);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect((await response.json()).snapshot.symbol).toBe("NVDA");
  });

  it("forwards the lightweight monitor route through the same gateway",async()=>{
    const fetchImpl=vi.fn(async(input:string|URL|Request,init?:RequestInit)=>{
      const url=new URL(String(input));
      expect(url.origin).toBe("https://optionguard-api.example.workers.dev");
      expect(url.pathname).toBe("/api/monitor");
      expect(url.searchParams.get("symbol")).toBe("NVDA");
      expect(url.searchParams.get("option")).toBe("NVDA270108C00140000");
      expect(new Headers(init?.headers).get("x-optionguard-gateway-secret")).toBe("shared-secret");
      return new Response(JSON.stringify({
        generatedAt:"2026-12-07T14:30:00Z",
        underlying:{symbol:"NVDA",last:141,bid:140.9,ask:141.1,fresh:true},
        option:{symbol:"NVDA270108C00140000",last:3,bid:2.95,ask:3.05,fresh:true},
      }),{status:200,headers:{"content-type":"application/json"}});
    });

    const handler=createAppRequestHandler({
      OPTIONGUARD_GATEWAY_URL:"https://optionguard-api.example.workers.dev",
      OPTIONGUARD_GATEWAY_SECRET:"shared-secret",
    },{fetchImpl});

    const response=await handler(new Request(
      "https://render-app.test/api/monitor?symbol=NVDA&option=NVDA270108C00140000"
    ));
    expect(response.status).toBe(200);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect((await response.json()).underlying.last).toBe(141);
  });
});
