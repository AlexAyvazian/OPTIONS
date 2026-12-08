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

  it("protects the market scanner route with the same shared secret",async()=>{
    const env={OPTIONGUARD_GATEWAY_SECRET:"shared-secret"};
    const unauthorized=await worker.fetch(
      new Request("https://worker.test/api/scan?scope=futures"),
      env,
    );
    expect(unauthorized.status).toBe(401);

    const authorized=await worker.fetch(
      new Request("https://worker.test/api/scan?scope=invalid",{
        headers:{"x-optionguard-gateway-secret":"shared-secret"},
      }),
      env,
    );
    expect(authorized.status).toBe(400);
    expect(await authorized.json()).toEqual({error:"scope must be all, stocks, or futures"});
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
    expect(await authorized.json()).toEqual({error:"Finnhub is not configured"});
  });

  it("allows the configured static-site origin without exposing the shared secret",async()=>{
    const env={
      OPTIONGUARD_GATEWAY_SECRET:"shared-secret",
      OPTIONGUARD_ALLOWED_ORIGIN:"https://optionguard-7l0c.onrender.com",
    };
    const response=await worker.fetch(
      new Request("https://worker.test/api/analyze?symbol=SPY",{
        headers:{Origin:"https://optionguard-7l0c.onrender.com"},
      }),
      env,
    );
    expect(response.status).toBe(200);
    expect(response.headers.get("access-control-allow-origin")).toBe(
      "https://optionguard-7l0c.onrender.com",
    );

    const preflight=await worker.fetch(
      new Request("https://worker.test/api/analyze",{
        method:"OPTIONS",
        headers:{Origin:"https://optionguard-7l0c.onrender.com"},
      }),
      env,
    );
    expect(preflight.status).toBe(204);
    expect(preflight.headers.get("access-control-allow-origin")).toBe(
      "https://optionguard-7l0c.onrender.com",
    );

    const blocked=await worker.fetch(
      new Request("https://worker.test/api/analyze?symbol=SPY",{
        headers:{Origin:"https://evil.example"},
      }),
      env,
    );
    expect(blocked.status).toBe(401);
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
