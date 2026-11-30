import { requestJson } from "./http.js";
import type { Clock, FetchLike, ProviderEnvelope } from "./types.js";

const SOURCE = "Alpha Vantage";
const DEFAULT_BASE_URL = "https://www.alphavantage.co/query";

type JsonRecord = Record<string, unknown>;

export interface AlphaVantageClientOptions {
  apiKey: string;
  fetchImpl?: FetchLike;
  now?: Clock;
  baseUrl?: string;
}

export interface AlphaVantageRsiOptions {
  interval?: string;
  timePeriod?: number;
  seriesType?: "close" | "open" | "high" | "low";
  entitlement?: "realtime" | "delayed";
}

export interface AlphaVantageClient {
  getNewsSentiment(
    symbol: string,
    timeFrom: string,
    limit?: number,
  ): Promise<ProviderEnvelope<JsonRecord[]>>;
  getRsi(
    symbol: string,
    options?: AlphaVantageRsiOptions,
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

function assertPayload(raw: unknown): void {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return;
  const record = raw as Record<string, unknown>;

  for (const key of ["Error Message", "Information", "Note"]) {
    const message = record[key];
    if (typeof message === "string" && message.trim()) {
      throw new Error(`${SOURCE}: ${message.trim()}`);
    }
  }
}

function feedRows(raw: any): JsonRecord[] {
  return Array.isArray(raw?.feed)
    ? raw.feed.filter(
        (item: unknown): item is JsonRecord =>
          Boolean(item) && typeof item === "object" && !Array.isArray(item),
      )
    : [];
}

function normalizeAlphaTimestamp(value: string): string | null {
  const match = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})$/.exec(value);
  if (!match) return null;

  const [, year, month, day, hour, minute] = match;
  const iso = `${year}-${month}-${day}T${hour}:${minute}:00.000Z`;
  return Number.isFinite(Date.parse(iso)) ? iso : null;
}

function rsiRows(raw: any): JsonRecord[] {
  const block = raw?.["Technical Analysis: RSI"];
  if (!block || typeof block !== "object" || Array.isArray(block)) return [];

  return Object.entries(block as Record<string, unknown>)
    .map(([timestamp, values]) => {
      if (!values || typeof values !== "object" || Array.isArray(values)) {
        return null;
      }

      const rawRsi = (values as Record<string, unknown>).RSI;
      const rsi =
        typeof rawRsi === "number"
          ? rawRsi
          : typeof rawRsi === "string"
            ? Number(rawRsi)
            : NaN;

      const iso = timestamp.includes("T")
        ? timestamp
        : timestamp.replace(" ", "T") + ":00.000Z";
      const parsed = Date.parse(iso);

      if (!Number.isFinite(rsi) || !Number.isFinite(parsed)) return null;

      return {
        timestamp: new Date(parsed).toISOString(),
        rsi,
      };
    })
    .filter((row): row is { timestamp: string; rsi: number } => row != null)
    .sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp));
}

export function createAlphaVantageClient(
  options: AlphaVantageClientOptions,
): AlphaVantageClient {
  const apiKey = required("Alpha Vantage API key", options.apiKey);
  const fetchImpl = options.fetchImpl ?? fetch;
  const now = options.now ?? (() => new Date());
  const baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
  const headers = { Accept: "application/json" };

  const get = async (
    params: Record<string, string>,
  ): Promise<unknown> => {
    const url = new URL(baseUrl);
    for (const [key, value] of Object.entries(params)) {
      url.searchParams.set(key, value);
    }
    url.searchParams.set("apikey", apiKey);

    const raw = await requestJson<unknown>({
      source: SOURCE,
      url,
      fetchImpl,
      init: { method: "GET", headers },
    });

    assertPayload(raw);
    return raw;
  };

  return {
    async getNewsSentiment(symbol, timeFrom, limit = 50) {
      const raw = await get({
        function: "NEWS_SENTIMENT",
        tickers: ticker(symbol),
        time_from: required("time_from", timeFrom),
        sort: "LATEST",
        limit: String(limit),
      });

      return {
        source: SOURCE,
        category: "news-sentiment",
        retrievedAt: now().toISOString(),
        data: feedRows(raw),
        raw,
      };
    },

    async getRsi(symbol, query = {}) {
      const raw = await get({
        function: "RSI",
        symbol: ticker(symbol),
        interval: query.interval ?? "5min",
        time_period: String(query.timePeriod ?? 14),
        series_type: query.seriesType ?? "close",
        entitlement: query.entitlement ?? "realtime",
      });

      return {
        source: SOURCE,
        category: "technical-indicator",
        retrievedAt: now().toISOString(),
        data: rsiRows(raw),
        raw,
      };
    },
  };
}
