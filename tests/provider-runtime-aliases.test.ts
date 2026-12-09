import { describe, expect, it } from "vitest";
import { createProviderRuntime } from "../src/config/provider-runtime.js";

describe("provider runtime environment aliases",()=>{
  it("accepts the Cloudflare binding names configured for Traders Receipts",()=>{
    const runtime=createProviderRuntime({
      MARKETDATA_API_KEY:"marketdata",
      TWELVEDATA_API_KEY:"twelve",
      FINNHUB_API_KEY:"finnhub",
      THENEWS_API_KEY:"news",
      CURRENTS_API_KEY:"currents",
      FRED_API_KEY:"fred",
      SEC_USER_AGENT:"Traders Receipts contact@example.com",
      PUBLIC_FEEDS_ENABLED:"true",
    });

    const configured=new Map(runtime.status.map((status)=>[status.id,status.configured]));
    expect(configured.get("marketData")).toBe(true);
    expect(configured.get("twelveData")).toBe(true);
    expect(configured.get("finnhub")).toBe(true);
    expect(configured.get("theNewsApi")).toBe(true);
    expect(configured.get("currents")).toBe(true);
    expect(configured.get("fred")).toBe(true);
    expect(configured.get("sec")).toBe(true);
    expect(configured.get("gdelt")).toBe(true);
    expect(configured.get("truthSocial")).toBe(true);
  });

  it("continues to accept the legacy canonical names",()=>{
    const runtime=createProviderRuntime({
      MARKETDATA_TOKEN:"marketdata",
      TWELVE_DATA_API_KEY:"twelve",
      THE_NEWS_API_TOKEN:"news",
    });

    const configured=new Map(runtime.status.map((status)=>[status.id,status.configured]));
    expect(configured.get("marketData")).toBe(true);
    expect(configured.get("twelveData")).toBe(true);
    expect(configured.get("theNewsApi")).toBe(true);
  });
});
