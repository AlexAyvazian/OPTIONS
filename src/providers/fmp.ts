import { requestJson } from "./http.js";
import type { Clock, FetchLike, ProviderEnvelope } from "./types.js";

const SOURCE = "Financial Modeling Prep";
const DEFAULT_BASE_URL = "https://financialmodelingprep.com";

type JsonRecord = Record<string, unknown>;

export interface FmpClientOptions {
  apiKey: string;
  fetchImpl?: FetchLike;
  now?: Clock;
  baseUrl?: string;
}

export interface FmpClient {
  getStockNews(
    symbol: string,
    limit?: number,
  ): Promise<ProviderEnvelope<JsonRecord[]>>;
  getGradesConsensus(
    symbol: string,
  ): Promise<ProviderEnvelope<JsonRecord[]>>;
  getPriceTargetConsensus(
    symbol: string,
  ): Promise<ProviderEnvelope<JsonRecord[]>>;
  getInsiderTrades(
    symbol: string,
    limit?: number,
  ): Promise<ProviderEnvelope<JsonRecord[]>>;
  getInsiderStatistics(
    symbol: string,
  ): Promise<ProviderEnvelope<JsonRecord[]>>;
  getSenateTrades(
    symbol: string,
    limit?: number,
  ): Promise<ProviderEnvelope<JsonRecord[]>>;
  getHouseTrades(
    symbol: string,
    limit?: number,
  ): Promise<ProviderEnvelope<JsonRecord[]>>;
}

function required(name: string, value: string): string {
  const clean = value.trim().toUpperCase();
  if (!clean) throw new Error(`${name} is required`);
  return clean;
}

function normalizeRows(raw: unknown): JsonRecord[] {
  if (Array.isArray(raw)) return raw as JsonRecord[];
  return raw && typeof raw === "object" ? [raw as JsonRecord] : [];
}

export function createFmpClient(options: FmpClientOptions): FmpClient {
  const apiKey = options.apiKey.trim();
  if (!apiKey) throw new Error("FMP API key is required");

  const fetchImpl = options.fetchImpl ?? fetch;
  const now = options.now ?? (() => new Date());
  const baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/$/, "");

  const fetchRows = async (
    path: string,
    category:
      | "news"
      | "analyst-ratings"
      | "price-targets"
      | "insider-trades"
      | "insider-statistics"
      | "senate-trades"
      | "house-trades",
    params: Record<string, string>,
  ): Promise<ProviderEnvelope<JsonRecord[]>> => {
    const url = new URL(`${baseUrl}${path}`);
    for (const [key, value] of Object.entries(params)) {
      url.searchParams.set(key, value);
    }
    url.searchParams.set("apikey", apiKey);

    const raw = await requestJson<unknown>({
      source: SOURCE,
      url,
      fetchImpl,
      init: { method: "GET", headers: { Accept: "application/json" } },
    });

    return {
      source: SOURCE,
      category,
      retrievedAt: now().toISOString(),
      data: normalizeRows(raw),
      raw,
    };
  };

  return {
    getStockNews(symbol, limit = 20) {
      return fetchRows("/stable/news/stock", "news", {
        symbols: required("Symbol", symbol),
        page: "0",
        limit: String(limit),
      });
    },

    getGradesConsensus(symbol) {
      return fetchRows("/stable/grades-consensus", "analyst-ratings", {
        symbol: required("Symbol", symbol),
      });
    },

    getPriceTargetConsensus(symbol) {
      return fetchRows("/stable/price-target-consensus", "price-targets", {
        symbol: required("Symbol", symbol),
      });
    },

    getInsiderTrades(symbol, limit = 100) {
      return fetchRows("/stable/insider-trading/search", "insider-trades", {
        symbol: required("Symbol", symbol),
        page: "0",
        limit: String(limit),
      });
    },

    getInsiderStatistics(symbol) {
      return fetchRows(
        "/stable/insider-trading/statistics",
        "insider-statistics",
        { symbol: required("Symbol", symbol) },
      );
    },

    getSenateTrades(symbol, limit = 100) {
      return fetchRows("/stable/senate-trades", "senate-trades", {
        symbol: required("Symbol", symbol),
        page: "0",
        limit: String(limit),
      });
    },

    getHouseTrades(symbol, limit = 100) {
      return fetchRows("/stable/house-trades", "house-trades", {
        symbol: required("Symbol", symbol),
        page: "0",
        limit: String(limit),
      });
    },
  };
}
