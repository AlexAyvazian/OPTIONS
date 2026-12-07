import { describe, expect, it } from "vitest";
import { createProviderRuntime } from "../src/config/provider-runtime.js";

describe("createProviderRuntime free-only production contract", () => {
  it("instantiates the free-first providers and always-on keyless sources", () => {
    const runtime=createProviderRuntime({
      MARKETDATA_TOKEN:"marketdata-secret",
      TWELVE_DATA_API_KEY:"twelve-secret",
      FINNHUB_API_KEY:"finnhub-secret",
      THE_NEWS_API_TOKEN:"news-secret",
      CURRENTS_API_KEY:"currents-secret",
      FRED_API_KEY:"fred-secret",
      SEC_USER_AGENT:"OptionGuard research@example.com",
      PUBLIC_FEEDS_ENABLED:"true",
    });

    expect(Object.keys(runtime.clients).sort()).toEqual([
      "bargoCongress","currents","finnhub","fred","gdelt","sec","theNewsApi",
      "marketData","truthSocial","twelveData",
    ]);

    expect(runtime.status.map((item)=>item.id)).toEqual([
      "marketData","twelveData","finnhub","theNewsApi","currents",
      "gdelt","truthSocial","bargoCongress","fred","sec",
    ]);
    expect(runtime.status.find((item)=>item.id==="gdelt")).toMatchObject({
      configured:true,missing:[],access:"free-keyless",
    });
    expect(runtime.status.find((item)=>item.id==="truthSocial")).toMatchObject({
      configured:true,missing:[],access:"free-keyless",
    });
    expect(runtime.status.find((item)=>item.id==="bargoCongress")).toMatchObject({configured:true,access:"free-keyless"});
  });

  it("does not require paid-provider credentials and reports only free-core missing keys", () => {
    const runtime=createProviderRuntime({MARKETDATA_TOKEN:"token"});

    expect(Object.keys(runtime.clients).sort()).toEqual(["marketData"]);
    expect(runtime.status.find((item)=>item.id==="marketData")).toMatchObject({
      configured:true,missing:[],
    });
    expect(runtime.status.find((item)=>item.id==="twelveData")).toMatchObject({
      configured:false,missing:["TWELVE_DATA_API_KEY"],
    });
    expect(runtime.status.find((item)=>item.id==="finnhub")).toMatchObject({
      configured:false,missing:["FINNHUB_API_KEY"],
    });
    expect(runtime.status.find((item)=>item.id==="theNewsApi")).toMatchObject({
      configured:false,missing:["THE_NEWS_API_TOKEN"],
    });
    expect(runtime.status.find((item)=>item.id==="currents")).toMatchObject({
      configured:false,missing:["CURRENTS_API_KEY"],
    });
    expect(runtime.status.find((item)=>item.id==="gdelt")).toMatchObject({
      configured:false,missing:["PUBLIC_FEEDS_ENABLED=true"],access:"free-keyless",
    });
    expect(runtime.status.find((item)=>item.id==="truthSocial")).toMatchObject({
      configured:false,missing:["PUBLIC_FEEDS_ENABLED=true"],access:"free-keyless",
    });
    expect(runtime.status.find((item)=>item.id==="bargoCongress")).toMatchObject({
      configured:false,missing:["PUBLIC_FEEDS_ENABLED=true"],access:"free-keyless",
    });
    expect(runtime.status.find((item)=>item.id==="fred")).toMatchObject({
      configured:false,missing:["FRED_API_KEY"],
    });
    expect(runtime.status.find((item)=>item.id==="sec")).toMatchObject({
      configured:false,missing:["SEC_USER_AGENT"],
    });
    expect(JSON.stringify(runtime.status)).not.toMatch(
      /alpaca|massive|unusual.?whales|intrinio|benzinga|alpha.?vantage|openai/i,
    );
  });

  it("never exposes credential values in provider status output", () => {
    const secrets={
      MARKETDATA_TOKEN:"marketdata-super-secret",
      TWELVE_DATA_API_KEY:"twelve-super-secret",
      FINNHUB_API_KEY:"finnhub-super-secret",
      THE_NEWS_API_TOKEN:"news-super-secret",
      CURRENTS_API_KEY:"currents-super-secret",
      FRED_API_KEY:"fred-super-secret",
      SEC_USER_AGENT:"OptionGuard private-contact@example.com",
    };
    const serialized=JSON.stringify(createProviderRuntime(secrets).status);
    for(const secret of Object.values(secrets)){
      expect(serialized).not.toContain(secret);
    }
  });
});
