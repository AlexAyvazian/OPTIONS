import { describe, expect, it } from "vitest";
import worker from "../src/cloudflare/worker.js";

describe("OptionGuard Cloudflare evidence gateway",()=>{
  it("rejects requests with a missing or incorrect shared gateway secret",async()=>{
    const env={OPTIONGUARD_GATEWAY_SECRET:"shared-secret"};
    let response=await worker.fetch(
      new Request("https://worker.test/api/analyze?symbol=SPY"),
      env,
    );
    expect(response.status).toBe(401);

    response=await worker.fetch(
      new Request("https://worker.test/api/analyze?symbol=SPY",{
        headers:{"x-optionguard-gateway-secret":"wrong"},
      }),
      env,
    );
    expect(response.status).toBe(401);
  });

  it("protects the live monitor route with the same shared secret",async()=>{
    const env={OPTIONGUARD_GATEWAY_SECRET:"shared-secret"};
    const unauthorized=await worker.fetch(
      new Request("https://worker.test/api/monitor?symbol=SPY"),
      env,
    );
    expect(unauthorized.status).toBe(401);

    const authorized=await worker.fetch(
      new Request("https://worker.test/api/monitor?symbol=SPY",{
        headers:{"x-optionguard-gateway-secret":"shared-secret"},
      }),
      env,
    );
    expect(authorized.status).toBe(503);
    expect(await authorized.json()).toEqual({error:"Tradier is not configured"});
  });

  it("runs the analysis endpoint inside Cloudflare when authorized",async()=>{
    const env={OPTIONGUARD_GATEWAY_SECRET:"shared-secret"};
    const response=await worker.fetch(
      new Request("https://worker.test/api/analyze?symbol=SPY",{
        headers:{"x-optionguard-gateway-secret":"shared-secret"},
      }),
      env,
    );
    expect(response.status).toBe(200);
    const body=await response.json();
    expect(body.snapshot.symbol).toBe("SPY");
    expect(body.tradePlan.action).toBe("wait");
  });
});
