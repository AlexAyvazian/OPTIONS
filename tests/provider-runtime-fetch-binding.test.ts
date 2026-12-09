import { afterEach, describe, expect, it, vi } from "vitest";
import { createProviderRuntime } from "../src/config/provider-runtime.js";

const originalFetch=globalThis.fetch;

afterEach(()=>{
  globalThis.fetch=originalFetch;
  vi.restoreAllMocks();
});

describe("provider runtime fetch binding",()=>{
  it("calls the platform fetch with globalThis as its receiver",async()=>{
    const platformFetch=vi.fn(function(
      this:unknown,
      input:string|URL|Request,
    ):Promise<Response>{
      if(this!==globalThis){
        throw new TypeError("Illegal invocation: function called with incorrect this reference");
      }
      const url=String(input);
      if(!url.includes("api.twelvedata.com/time_series")){
        return Promise.resolve(new Response("not found",{status:404}));
      }
      return Promise.resolve(new Response(JSON.stringify({
        values:[{
          datetime:"2026-12-09 01:00:00",
          open:"100",
          high:"102",
          low:"99",
          close:"101",
          volume:"12345",
        }],
      }),{status:200,headers:{"content-type":"application/json"}}));
    });

    globalThis.fetch=platformFetch as typeof fetch;

    const runtime=createProviderRuntime({
      TWELVEDATA_API_KEY:"test-key",
    });

    const envelope=await runtime.clients.twelveData?.getTimeSeries("AMD",{
      interval:"5min",
      outputsize:30,
    });

    expect(platformFetch).toHaveBeenCalledTimes(1);
    expect(envelope?.data).toEqual([
      expect.objectContaining({
        symbol:"AMD",
        open:100,
        high:102,
        low:99,
        close:101,
        volume:12345,
      }),
    ]);
  });
});
