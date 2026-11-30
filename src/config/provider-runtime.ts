import type { EvidenceSnapshotClients } from "../intelligence/evidence-snapshot.js";
import { createAlpacaClient } from "../providers/alpaca.js";
import { createAlphaVantageClient } from "../providers/alpha-vantage.js";
import { createBenzingaClient } from "../providers/benzinga.js";
import { createFinnhubClient } from "../providers/finnhub.js";
import { createFmpClient } from "../providers/fmp.js";
import { createIntrinioClient } from "../providers/intrinio.js";
import { createMassiveClient } from "../providers/massive.js";
import { createFredClient } from "../providers/fred.js";
import { createSecClient } from "../providers/sec.js";
import { createTradierClient } from "../providers/tradier.js";
import { createUnusualWhalesClient } from "../providers/unusual-whales.js";
import type { Clock, FetchLike } from "../providers/types.js";

export type Environment = Record<string, string | undefined>;

export interface ProviderStatus {
  id:
    | "tradier"
    | "alpaca"
    | "alphaVantage"
    | "massive"
    | "unusualWhales"
    | "intrinio"
    | "benzinga"
    | "finnhub"
    | "fmp"
    | "fred"
    | "sec";
  name: string;
  configured: boolean;
  missing: string[];
}

export interface ProviderRuntime {
  clients: EvidenceSnapshotClients;
  status: ProviderStatus[];
}

export interface ProviderRuntimeOptions {
  fetchImpl?: FetchLike;
  now?: Clock;
}

function value(env: Environment, key: string): string | undefined {
  const candidate = env[key]?.trim();
  return candidate ? candidate : undefined;
}

export function createProviderRuntime(
  env: Environment,
  options: ProviderRuntimeOptions = {},
): ProviderRuntime {
  const clients: EvidenceSnapshotClients = {};
  const status: ProviderStatus[] = [];

  const tradierToken = value(env, "TRADIER_ACCESS_TOKEN");
  status.push({
    id: "tradier",
    name: "Tradier",
    configured: Boolean(tradierToken),
    missing: tradierToken ? [] : ["TRADIER_ACCESS_TOKEN"],
  });
  if (tradierToken) {
    clients.tradier = createTradierClient({
      accessToken: tradierToken,
      fetchImpl: options.fetchImpl,
      now: options.now,
    });
  }

  const alpacaApiKeyId = value(env, "ALPACA_API_KEY_ID");
  const alpacaApiSecret = value(env, "ALPACA_API_SECRET");
  const alpacaMissing = [
    ...(alpacaApiKeyId ? [] : ["ALPACA_API_KEY_ID"]),
    ...(alpacaApiSecret ? [] : ["ALPACA_API_SECRET"]),
  ];
  status.push({
    id: "alpaca",
    name: "Alpaca",
    configured: alpacaMissing.length === 0,
    missing: alpacaMissing,
  });
  if (alpacaApiKeyId && alpacaApiSecret) {
    clients.alpaca = createAlpacaClient({
      apiKeyId: alpacaApiKeyId,
      apiSecretKey: alpacaApiSecret,
      fetchImpl: options.fetchImpl,
      now: options.now,
    });
  }

  const massiveApiKey = value(env, "MASSIVE_API_KEY");
  status.push({
    id: "massive",
    name: "Massive",
    configured: Boolean(massiveApiKey),
    missing: massiveApiKey ? [] : ["MASSIVE_API_KEY"],
  });
  if (massiveApiKey) {
    clients.massive = createMassiveClient({
      apiKey: massiveApiKey,
      fetchImpl: options.fetchImpl,
      now: options.now,
    });
  }

  const unusualWhalesApiKey = value(env, "UNUSUAL_WHALES_API_KEY");
  status.push({
    id: "unusualWhales",
    name: "Unusual Whales",
    configured: Boolean(unusualWhalesApiKey),
    missing: unusualWhalesApiKey ? [] : ["UNUSUAL_WHALES_API_KEY"],
  });
  if (unusualWhalesApiKey) {
    clients.unusualWhales = createUnusualWhalesClient({
      apiKey: unusualWhalesApiKey,
      fetchImpl: options.fetchImpl,
      now: options.now,
    });
  }

  const intrinioApiKey = value(env, "INTRINIO_API_KEY");
  status.push({
    id: "intrinio",
    name: "Intrinio",
    configured: Boolean(intrinioApiKey),
    missing: intrinioApiKey ? [] : ["INTRINIO_API_KEY"],
  });
  if (intrinioApiKey) {
    clients.intrinio = createIntrinioClient({
      apiKey: intrinioApiKey,
      fetchImpl: options.fetchImpl,
      now: options.now,
    });
  }

  const benzingaApiKey = value(env, "BENZINGA_API_KEY");
  status.push({
    id: "benzinga",
    name: "Benzinga",
    configured: Boolean(benzingaApiKey),
    missing: benzingaApiKey ? [] : ["BENZINGA_API_KEY"],
  });
  if (benzingaApiKey) {
    clients.benzinga = createBenzingaClient({
      apiKey: benzingaApiKey,
      fetchImpl: options.fetchImpl,
      now: options.now,
    });
  }

  const finnhubApiKey = value(env, "FINNHUB_API_KEY");
  status.push({
    id: "finnhub",
    name: "Finnhub",
    configured: Boolean(finnhubApiKey),
    missing: finnhubApiKey ? [] : ["FINNHUB_API_KEY"],
  });
  if (finnhubApiKey) {
    clients.finnhub = createFinnhubClient({
      apiKey: finnhubApiKey,
      fetchImpl: options.fetchImpl,
      now: options.now,
    });
  }

  const alphaVantageApiKey = value(env, "ALPHA_VANTAGE_API_KEY");
  status.push({
    id: "alphaVantage",
    name: "Alpha Vantage",
    configured: Boolean(alphaVantageApiKey),
    missing: alphaVantageApiKey ? [] : ["ALPHA_VANTAGE_API_KEY"],
  });
  if (alphaVantageApiKey) {
    clients.alphaVantage = createAlphaVantageClient({
      apiKey: alphaVantageApiKey,
      fetchImpl: options.fetchImpl,
      now: options.now,
    });
  }

  const fmpApiKey = value(env, "FMP_API_KEY");
  status.push({
    id: "fmp",
    name: "Financial Modeling Prep",
    configured: Boolean(fmpApiKey),
    missing: fmpApiKey ? [] : ["FMP_API_KEY"],
  });
  if (fmpApiKey) {
    clients.fmp = createFmpClient({
      apiKey: fmpApiKey,
      fetchImpl: options.fetchImpl,
      now: options.now,
    });
  }

  const fredApiKey = value(env, "FRED_API_KEY");
  status.push({
    id: "fred",
    name: "FRED",
    configured: Boolean(fredApiKey),
    missing: fredApiKey ? [] : ["FRED_API_KEY"],
  });
  if (fredApiKey) {
    clients.fred = createFredClient({
      apiKey: fredApiKey,
      fetchImpl: options.fetchImpl,
      now: options.now,
    });
  }

  const secUserAgent = value(env, "SEC_USER_AGENT");
  status.push({
    id: "sec",
    name: "SEC EDGAR",
    configured: Boolean(secUserAgent),
    missing: secUserAgent ? [] : ["SEC_USER_AGENT"],
  });
  if (secUserAgent) {
    clients.sec = createSecClient({
      userAgent: secUserAgent,
      fetchImpl: options.fetchImpl,
      now: options.now,
    });
  }

  return { clients, status };
}
