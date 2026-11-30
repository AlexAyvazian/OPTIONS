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

function feedRows(raw: any, requestedTicker: string): JsonRecord[] {
  if (!Array.isArray(raw?.feed)) return [];

  return raw.feed
    .filter(
      (item: unknown): item is JsonRecord =>
        Boolean(item) && typeof item === "object" && !Array.isArray(item),
    )
    .map((item: JsonRecord) => {
      const tickerSentiment = Array.isArray(item.ticker_sentiment)
        ? item.ticker_sentiment.filter((entry: unknown) => {
            if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
              return false;
            }
            const ticker = (entry as Record<string, unknown>).ticker;
            return (
              typeof ticker === "string" &&
              ticker.trim().toUpperCase() === requestedTicker
            );
          })
        : [];

      return {
        ...item,
        ticker_sentiment: tickerSentiment,
      };
    });
}

function extractTimeZone(raw: any): string | null {
  const meta = raw?.["Meta Data"];
  if (!meta || typeof meta !== "object" || Array.isArray(meta)) return null;

  for (const [key, value] of Object.entries(meta as Record<string, unknown>)) {
    if (
      key.toLowerCase().includes("time zone") &&
      typeof value === "string" &&
      value.trim()
    ) {
      return value.trim();
    }
  }

  return null;
}

function wallClockToIso(value: string, timeZone: string): string | null {
  const match =
    /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?$/.exec(
      value,
    );
  if (!match) return null;

  const [, year, month, day, hour, minute, second = "00"] = match;
  const desiredUtc = Date.UTC(
    Number(year),
    Number(month) - 1,
    Number(day),
    Number(hour),
    Number(minute),
    Number(second),
  );

  let candidate = desiredUtc;

  try {
    const formatter = new Intl.DateTimeFormat("en-US", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    });

    for (let attempt = 0; attempt < 3; attempt += 1) {
      const parts = Object.fromEntries(
        formatter
          .formatToParts(new Date(candidate))
          .filter((part) => part.type !== "literal")
          .map((part) => [part.type, part.value]),
      );

      const representedAsUtc = Date.UTC(
        Number(parts.year),
        Number(parts.month) - 1,
        Number(parts.day),
        Number(parts.hour),
        Number(parts.minute),
        Number(parts.second),
      );

      candidate += desiredUtc - representedAsUtc;
    }
  } catch {
    return null;
  }

  return new Date(candidate).toISOString();
}

function rsiRows(raw: any): JsonRecord[] {
  const block = raw?.["Technical Analysis: RSI"];
  const timeZone = extractTimeZone(raw);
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

      const normalizedTimestamp =
        timeZone == null ? null : wallClockToIso(timestamp, timeZone);

      if (!Number.isFinite(rsi)) return null;

      return {
        ...(normalizedTimestamp ? { timestamp: normalizedTimestamp } : {}),
        providerTimestamp: timestamp,
        ...(timeZone ? { timeZone } : {}),
        rsi,
      };
    })
    .filter(
      (
        row,
      ): row is {
        timestamp?: string;
        providerTimestamp: string;
        timeZone?: string;
        rsi: number;
      } => row != null,
    )
    .sort((a, b) => {
      const aTime = a.timestamp ? Date.parse(a.timestamp) : 0;
      const bTime = b.timestamp ? Date.parse(b.timestamp) : 0;
      return bTime - aTime;
    });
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
      const requestedTicker = ticker(symbol);
      const raw = await get({
        function: "NEWS_SENTIMENT",
        tickers: requestedTicker,
        time_from: required("time_from", timeFrom),
        sort: "LATEST",
        limit: String(limit),
      });

      return {
        source: SOURCE,
        category: "news-sentiment",
        retrievedAt: now().toISOString(),
        data: feedRows(raw, requestedTicker),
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
