import { requestJson } from "./http.js";
import type { Clock, FetchLike, ProviderEnvelope } from "./types.js";

const SOURCE = "Unusual Whales";
const DEFAULT_BASE_URL = "https://api.unusualwhales.com";

type JsonRecord = Record<string, unknown>;

export interface UnusualWhalesClientOptions {
  apiKey: string;
  fetchImpl?: FetchLike;
  now?: Clock;
  baseUrl?: string;
}

export interface UnusualWhalesFlowOptions {
  unusual?: boolean;
  limit?: number;
  minPremium?: number;
}

export interface UnusualWhalesNewsOptions {
  limit?: number;
  majorOnly?: boolean;
}

export interface UnusualWhalesClient {
  getFlowAlerts(
    ticker: string,
    options?: UnusualWhalesFlowOptions,
  ): Promise<ProviderEnvelope<JsonRecord[]>>;
  getNews(
    ticker: string,
    options?: UnusualWhalesNewsOptions,
  ): Promise<ProviderEnvelope<JsonRecord[]>>;
}

function required(name: string, value: string): string {
  const clean = value.trim().toUpperCase();
  if (!clean) throw new Error(`${name} is required`);
  return clean;
}

function rows(raw: any): JsonRecord[] {
  return Array.isArray(raw?.data) ? raw.data : [];
}

export function createUnusualWhalesClient(
  options: UnusualWhalesClientOptions,
): UnusualWhalesClient {
  const apiKey = options.apiKey.trim();
  if (!apiKey) throw new Error("Unusual Whales API key is required");

  const fetchImpl = options.fetchImpl ?? fetch;
  const now = options.now ?? (() => new Date());
  const baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/$/, "");
  const headers = {
    Accept: "application/json",
    Authorization: `Bearer ${apiKey}`,
  };

  const envelope = (
    category: "options-flow" | "news",
    data: JsonRecord[],
    raw: unknown,
  ): ProviderEnvelope<JsonRecord[]> => ({
    source: SOURCE,
    category,
    retrievedAt: now().toISOString(),
    data,
    raw,
  });

  return {
    async getFlowAlerts(ticker, query = {}) {
      const url = new URL(`${baseUrl}/api/option-trades/flow-alerts`);
      url.searchParams.set("ticker_symbol", required("Ticker", ticker));

      if (query.unusual != null) {
        url.searchParams.set("unusual", String(query.unusual));
      }
      if (query.limit != null) {
        url.searchParams.set("limit", String(query.limit));
      }
      if (query.minPremium != null) {
        url.searchParams.set("min_premium", String(query.minPremium));
      }

      const raw = await requestJson<any>({
        source: SOURCE,
        url,
        fetchImpl,
        init: { method: "GET", headers },
      });

      return envelope("options-flow", rows(raw), raw);
    },

    async getNews(ticker, query = {}) {
      const url = new URL(`${baseUrl}/api/news/headlines`);
      url.searchParams.set("ticker", required("Ticker", ticker));

      if (query.majorOnly != null) {
        url.searchParams.set("major_only", String(query.majorOnly));
      }
      if (query.limit != null) {
        url.searchParams.set("limit", String(query.limit));
      }

      const raw = await requestJson<any>({
        source: SOURCE,
        url,
        fetchImpl,
        init: { method: "GET", headers },
      });

      return envelope("news", rows(raw), raw);
    },
  };
}
