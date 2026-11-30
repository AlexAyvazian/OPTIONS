import { requestJson } from "./http.js";
import type { Clock, FetchLike, ProviderEnvelope } from "./types.js";

const SOURCE = "Intrinio";
const DEFAULT_BASE_URL = "https://api-v2.intrinio.com";

type JsonRecord = Record<string, unknown>;

export interface IntrinioClientOptions {
  apiKey: string;
  fetchImpl?: FetchLike;
  now?: Clock;
  baseUrl?: string;
}

export interface IntrinioClient {
  getUnusualActivity(
    symbol: string,
  ): Promise<ProviderEnvelope<JsonRecord[]>>;
  getOptionChain(
    symbol: string,
    expiration: string,
  ): Promise<ProviderEnvelope<JsonRecord[]>>;
}

function required(name: string, value: string): string {
  const clean = value.trim().toUpperCase();
  if (!clean) throw new Error(`${name} is required`);
  return clean;
}

function rows(value: unknown): JsonRecord[] {
  return Array.isArray(value) ? (value as JsonRecord[]) : [];
}

export function createIntrinioClient(
  options: IntrinioClientOptions,
): IntrinioClient {
  const apiKey = options.apiKey.trim();
  if (!apiKey) throw new Error("Intrinio API key is required");

  const fetchImpl = options.fetchImpl ?? fetch;
  const now = options.now ?? (() => new Date());
  const baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/$/, "");
  const headers = {
    Accept: "application/json",
    Authorization: `Bearer ${apiKey}`,
  };

  const envelope = (
    category: "options-flow" | "options-chain",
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
    async getUnusualActivity(symbol) {
      const ticker = required("Symbol", symbol);
      const url = new URL(
        `${baseUrl}/options/unusual_activity/${encodeURIComponent(ticker)}`,
      );
      url.searchParams.set("source", "realtime");

      const raw = await requestJson<any>({
        source: SOURCE,
        url,
        fetchImpl,
        init: { method: "GET", headers },
      });

      return envelope("options-flow", rows(raw?.trades), raw);
    },

    async getOptionChain(symbol, expiration) {
      const ticker = required("Symbol", symbol);
      const expiry = expiration.trim();
      if (!expiry) throw new Error("Expiration is required");

      const url = new URL(
        `${baseUrl}/options/chain/${encodeURIComponent(ticker)}/${encodeURIComponent(expiry)}/realtime`,
      );
      url.searchParams.set("source", "realtime");
      url.searchParams.set("moneyness", "all");
      url.searchParams.set("show_stats", "true");

      const raw = await requestJson<any>({
        source: SOURCE,
        url,
        fetchImpl,
        init: { method: "GET", headers },
      });

      return envelope("options-chain", rows(raw?.chain), raw);
    },
  };
}
