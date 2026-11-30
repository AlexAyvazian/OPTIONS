import { describe, expect, it } from "vitest";
import { createProviderRuntime } from "../src/config/provider-runtime.js";

describe("createProviderRuntime", () => {
  it("instantiates every currently supported provider when its credentials are present", () => {
    const runtime = createProviderRuntime({
      TRADIER_ACCESS_TOKEN: "tradier-secret",
      ALPACA_API_KEY_ID: "alpaca-key",
      ALPACA_API_SECRET: "alpaca-secret",
      MASSIVE_API_KEY: "massive-secret",
      FRED_API_KEY: "fred-secret",
      SEC_USER_AGENT: "OptionGuard research@example.com",
      UNUSUAL_WHALES_API_KEY: "uw-secret",
      INTRINIO_API_KEY: "intrinio-secret",
      BENZINGA_API_KEY: "benzinga-secret",
      FINNHUB_API_KEY: "finnhub-secret",
      ALPHA_VANTAGE_API_KEY: "alpha-secret",
      FMP_API_KEY: "fmp-secret",
    });

    expect(Object.keys(runtime.clients).sort()).toEqual([
      "alpaca",
      "alphaVantage",
      "benzinga",
      "finnhub",
      "fmp",
      "fred",
      "intrinio",
      "massive",
      "sec",
      "tradier",
      "unusualWhales",
    ]);

    expect(runtime.status).toEqual([
      {
        id: "tradier",
        name: "Tradier",
        configured: true,
        missing: [],
      },
      {
        id: "alpaca",
        name: "Alpaca",
        configured: true,
        missing: [],
      },
      {
        id: "massive",
        name: "Massive",
        configured: true,
        missing: [],
      },
      {
        id: "unusualWhales",
        name: "Unusual Whales",
        configured: true,
        missing: [],
      },
      {
        id: "intrinio",
        name: "Intrinio",
        configured: true,
        missing: [],
      },
      {
        id: "alphaVantage",
        name: "Alpha Vantage",
        configured: true,
        missing: [],
      },
      {
        id: "benzinga",
        name: "Benzinga",
        configured: true,
        missing: [],
      },
      {
        id: "finnhub",
        name: "Finnhub",
        configured: true,
        missing: [],
      },
      {
        id: "fmp",
        name: "Financial Modeling Prep",
        configured: true,
        missing: [],
      },
      {
        id: "fred",
        name: "FRED",
        configured: true,
        missing: [],
      },
      {
        id: "sec",
        name: "SEC EDGAR",
        configured: true,
        missing: [],
      },
    ]);
  });

  it("creates only providers with complete configuration and reports missing variable names", () => {
    const runtime = createProviderRuntime({
      TRADIER_ACCESS_TOKEN: "token",
      FRED_API_KEY: "   ",
      SEC_USER_AGENT: "",
    });

    expect(Object.keys(runtime.clients)).toEqual(["tradier"]);
    expect(runtime.status.find((item) => item.id === "tradier")).toMatchObject({
      configured: true,
      missing: [],
    });
    expect(runtime.status.find((item) => item.id === "alpaca")).toMatchObject({
      configured: false,
      missing: ["ALPACA_API_KEY_ID", "ALPACA_API_SECRET"],
    });
    expect(runtime.status.find((item) => item.id === "massive")).toMatchObject({
      configured: false,
      missing: ["MASSIVE_API_KEY"],
    });
    expect(runtime.status.find((item) => item.id === "intrinio")).toMatchObject({
      configured: false,
      missing: ["INTRINIO_API_KEY"],
    });
    expect(runtime.status.find((item) => item.id === "benzinga")).toMatchObject({
      configured: false,
      missing: ["BENZINGA_API_KEY"],
    });
    expect(runtime.status.find((item) => item.id === "alphaVantage")).toMatchObject({
      configured: false,
      missing: ["ALPHA_VANTAGE_API_KEY"],
    });
    expect(runtime.status.find((item) => item.id === "finnhub")).toMatchObject({
      configured: false,
      missing: ["FINNHUB_API_KEY"],
    });
    expect(runtime.status.find((item) => item.id === "fred")).toMatchObject({
      configured: false,
      missing: ["FRED_API_KEY"],
    });
    expect(runtime.status.find((item) => item.id === "sec")).toMatchObject({
      configured: false,
      missing: ["SEC_USER_AGENT"],
    });
    expect(
      runtime.status.find((item) => item.id === "unusualWhales"),
    ).toMatchObject({
      configured: false,
      missing: ["UNUSUAL_WHALES_API_KEY"],
    });
  });

  it("never exposes credential values in provider status output", () => {
    const secrets = {
      TRADIER_ACCESS_TOKEN: "tradier-super-secret",
      ALPACA_API_KEY_ID: "alpaca-key-super-secret",
      ALPACA_API_SECRET: "alpaca-secret-super-secret",
      MASSIVE_API_KEY: "massive-super-secret",
      FRED_API_KEY: "fred-super-secret",
      SEC_USER_AGENT: "OptionGuard private-contact@example.com",
      UNUSUAL_WHALES_API_KEY: "uw-super-secret",
      INTRINIO_API_KEY: "intrinio-super-secret",
      BENZINGA_API_KEY: "benzinga-super-secret",
      FINNHUB_API_KEY: "finnhub-super-secret",
      ALPHA_VANTAGE_API_KEY: "alpha-super-secret",
      FMP_API_KEY: "fmp-super-secret",
    };

    const runtime = createProviderRuntime(secrets);
    const serializedStatus = JSON.stringify(runtime.status);

    expect(serializedStatus).not.toContain("tradier-super-secret");
    expect(serializedStatus).not.toContain("alpaca-key-super-secret");
    expect(serializedStatus).not.toContain("alpaca-secret-super-secret");
    expect(serializedStatus).not.toContain("massive-super-secret");
    expect(serializedStatus).not.toContain("fred-super-secret");
    expect(serializedStatus).not.toContain("uw-super-secret");
    expect(serializedStatus).not.toContain("intrinio-super-secret");
    expect(serializedStatus).not.toContain("benzinga-super-secret");
    expect(serializedStatus).not.toContain("finnhub-super-secret");
    expect(serializedStatus).not.toContain("alpha-super-secret");
    expect(serializedStatus).not.toContain("fmp-super-secret");
    expect(serializedStatus).not.toContain("private-contact@example.com");
  });
});
