import { requestJson } from "./http.js";
import type { Clock, FetchLike, ProviderEnvelope } from "./types.js";

const SOURCE = "Finnhub";
const DEFAULT_BASE_URL = "https://finnhub.io/api/v1";

type JsonRecord = Record<string, unknown>;

export interface FinnhubClientOptions {
  apiKey: string;
  fetchImpl?: FetchLike;
  now?: Clock;
  baseUrl?: string;
}

export interface FinnhubClient {
  getQuote(symbol: string): Promise<ProviderEnvelope<JsonRecord[]>>;
  getCompanyNews(
    symbol: string,
    from: string,
    to: string,
  ): Promise<ProviderEnvelope<JsonRecord[]>>;
  getRecommendationTrends(
    symbol: string,
  ): Promise<ProviderEnvelope<JsonRecord[]>>;
  getPriceTarget(
    symbol: string,
  ): Promise<ProviderEnvelope<JsonRecord[]>>;
  getAggregateIndicator(
    symbol: string,
    resolution: string,
  ): Promise<ProviderEnvelope<JsonRecord[]>>;
  getSupportResistance(
    symbol: string,
    resolution: string,
  ): Promise<ProviderEnvelope<JsonRecord[]>>;
  getNewsSentiment(
    symbol: string,
  ): Promise<ProviderEnvelope<JsonRecord[]>>;
}

function required(name: string, value: string): string {
  const clean = value.trim();
  if (!clean) throw new Error(`${name} is required`);
  return clean;
}

function ticker(value: string): string {
  return required("Symbol", value).toUpperCase();
}

function rows(value: unknown): JsonRecord[] {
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

export function createFinnhubClient(
  options: FinnhubClientOptions,
): FinnhubClient {
  const apiKey = required("Finnhub API key", options.apiKey);
  const fetchImpl = options.fetchImpl ?? fetch;
  const now = options.now ?? (() => new Date());
  const baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/$/, "");
  const headers = { Accept: "application/json" };

  const request = async (
    path: string,
    category: ProviderEnvelope<JsonRecord[]>["category"],
    params: Record<string, string>,
    extract: (raw: unknown) => JsonRecord[],
  ): Promise<ProviderEnvelope<JsonRecord[]>> => {
    const url = new URL(`${baseUrl}${path}`);
    url.searchParams.set("token", apiKey);

    for (const [key, value] of Object.entries(params)) {
      url.searchParams.set(key, value);
    }

    const raw = await requestJson<unknown>({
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
    getQuote(symbol) {
      const normalized = ticker(symbol);
      return request(
        "/quote",
        "live-market",
        { symbol: normalized },
        (raw) =>
          objectRow(raw).map((item) => ({
            symbol: normalized,
            ...item,
          })),
      );
    },

    getCompanyNews(symbol, from, to) {
      return request(
        "/company-news",
        "news",
        {
          symbol: ticker(symbol),
          from: required("From date", from),
          to: required("To date", to),
        },
        rows,
      );
    },

    getRecommendationTrends(symbol) {
      return request(
        "/stock/recommendation",
        "analyst-ratings",
        { symbol: ticker(symbol) },
        rows,
      );
    },

    getPriceTarget(symbol) {
      return request(
        "/stock/price-target",
        "price-targets",
        { symbol: ticker(symbol) },
        objectRow,
      );
    },

    getAggregateIndicator(symbol, resolution) {
      return request(
        "/scan/technical-indicator",
        "technical-analysis",
        {
          symbol: ticker(symbol),
          resolution: required("Resolution", resolution),
        },
        objectRow,
      );
    },

    getSupportResistance(symbol, resolution) {
      return request(
        "/scan/support-resistance",
        "support-resistance",
        {
          symbol: ticker(symbol),
          resolution: required("Resolution", resolution),
        },
        objectRow,
      );
    },

    getNewsSentiment(symbol) {
      return request(
        "/news-sentiment",
        "news-sentiment",
        { symbol: ticker(symbol) },
        objectRow,
      );
    },
  };
}
