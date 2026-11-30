import { requestJson } from "./http.js";
import type { Clock, FetchLike, ProviderEnvelope } from "./types.js";

const SOURCE = "Benzinga";
const DEFAULT_BASE_URL = "https://api.benzinga.com";

type JsonRecord = Record<string, unknown>;

export interface BenzingaClientOptions {
  apiKey: string;
  fetchImpl?: FetchLike;
  now?: Clock;
  baseUrl?: string;
}

export interface BenzingaClient {
  getNews(
    symbol: string,
    pageSize?: number,
  ): Promise<ProviderEnvelope<JsonRecord[]>>;
  getConsensusRatings(
    symbol: string,
  ): Promise<ProviderEnvelope<JsonRecord[]>>;
  getRatings(
    symbol: string,
    pageSize?: number,
  ): Promise<ProviderEnvelope<JsonRecord[]>>;
  getOptionActivity(
    symbol: string,
    pageSize?: number,
  ): Promise<ProviderEnvelope<JsonRecord[]>>;
  getEarnings(
    symbol: string,
    pageSize?: number,
  ): Promise<ProviderEnvelope<JsonRecord[]>>;
  getGuidance(
    symbol: string,
    pageSize?: number,
  ): Promise<ProviderEnvelope<JsonRecord[]>>;
}

function required(name: string, value: string): string {
  const clean = value.trim();
  if (!clean) throw new Error(`${name} is required`);
  return clean;
}

function ticker(value: string): string {
  return required("Ticker", value).toUpperCase();
}

function arrayRows(value: unknown): JsonRecord[] {
  return Array.isArray(value)
    ? value.filter(
        (item): item is JsonRecord =>
          Boolean(item) && typeof item === "object" && !Array.isArray(item),
      )
    : [];
}

function objectRow(value: unknown): JsonRecord[] {
  return value && typeof value === "object" && !Array.isArray(value)
    ? [value as JsonRecord]
    : [];
}

export function createBenzingaClient(
  options: BenzingaClientOptions,
): BenzingaClient {
  const apiKey = required("Benzinga API key", options.apiKey);
  const fetchImpl = options.fetchImpl ?? fetch;
  const now = options.now ?? (() => new Date());
  const baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/$/, "");
  const headers = { Accept: "application/json" };

  const request = async (
    path: string,
    category: ProviderEnvelope<JsonRecord[]>["category"],
    params: Record<string, string>,
    extract: (raw: any) => JsonRecord[],
  ): Promise<ProviderEnvelope<JsonRecord[]>> => {
    const url = new URL(`${baseUrl}${path}`);
    url.searchParams.set("token", apiKey);

    for (const [key, value] of Object.entries(params)) {
      url.searchParams.set(key, value);
    }

    const raw = await requestJson<any>({
      source: SOURCE,
      url,
      fetchImpl,
      init: { method: "GET", headers },
    });

    return {
      source: SOURCE,
      category,
      retrievedAt: now().toISOString(),
      data: extract(raw),
      raw,
    };
  };

  return {
    getNews(symbol, pageSize = 50) {
      return request(
        "/api/v2/news",
        "news",
        {
          tickers: ticker(symbol),
          page: "0",
          pageSize: String(pageSize),
          displayOutput: "headline",
          sort: "created:desc",
        },
        arrayRows,
      );
    },

    getConsensusRatings(symbol) {
      return request(
        "/api/v1/consensus-ratings",
        "analyst-ratings",
        {
          "parameters[tickers]": ticker(symbol),
          simplify: "false",
          aggregate_type: "number",
        },
        objectRow,
      );
    },

    getRatings(symbol, pageSize = 100) {
      return request(
        "/api/v2.1/calendar/ratings",
        "analyst-ratings",
        {
          "parameters[tickers]": ticker(symbol),
          page: "0",
          pagesize: String(pageSize),
          fields: "*",
        },
        (raw) => arrayRows(raw?.ratings),
      );
    },

    getOptionActivity(symbol, pageSize = 100) {
      return request(
        "/api/v1/signal/option_activity",
        "options-flow",
        {
          "parameters[tickers]": ticker(symbol),
          page: "0",
          pageSize: String(pageSize),
        },
        (raw) => arrayRows(raw?.option_activity),
      );
    },

    getEarnings(symbol, pageSize = 50) {
      return request(
        "/api/v2.1/calendar/earnings",
        "earnings-catalyst",
        {
          "parameters[tickers]": ticker(symbol),
          page: "0",
          pagesize: String(pageSize),
          fields: "*",
        },
        (raw) => arrayRows(raw?.earnings),
      );
    },

    getGuidance(symbol, pageSize = 50) {
      return request(
        "/api/v2.1/calendar/guidance",
        "guidance-catalyst",
        {
          "parameters[tickers]": ticker(symbol),
          page: "0",
          pagesize: String(pageSize),
          fields: "*",
        },
        (raw) => arrayRows(raw?.guidance),
      );
    },
  };
}
