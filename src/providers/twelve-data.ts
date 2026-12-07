import { requestJson } from "./http.js";
import type { Clock, FetchLike, ProviderEnvelope } from "./types.js";

const SOURCE = "Twelve Data";
const DEFAULT_BASE_URL = "https://api.twelvedata.com";

export interface TwelveDataBar {
  symbol: string;
  timestamp: string;
  open: number | null;
  high: number | null;
  low: number | null;
  close: number | null;
  volume: number | null;
}

export interface TwelveDataClientOptions {
  apiKey: string;
  fetchImpl?: FetchLike;
  now?: Clock;
  baseUrl?: string;
}

export interface TwelveDataClient {
  getTimeSeries(
    symbol: string,
    options?: { interval?: string; outputsize?: number },
  ): Promise<ProviderEnvelope<TwelveDataBar[]>>;
}

function required(name: string, value: string): string {
  const clean = value.trim();
  if (!clean) throw new Error(name + " is required");
  return clean;
}

function numberOrNull(value: unknown): number | null {
  const numeric =
    typeof value === "number"
      ? value
      : typeof value === "string" && value.trim()
        ? Number(value)
        : NaN;
  return Number.isFinite(numeric) ? numeric : null;
}

function utcTimestamp(value: unknown): string | null {
  if (typeof value !== "string" || !value.trim()) return null;
  const clean = value.trim();
  const normalized = /Z$|[+-]\d\d:\d\d$/.test(clean)
    ? clean
    : clean.replace(" ", "T") + "Z";
  const parsed = Date.parse(normalized);
  return Number.isFinite(parsed) ? new Date(parsed).toISOString() : null;
}

export function createTwelveDataClient(
  options: TwelveDataClientOptions,
): TwelveDataClient {
  const apiKey = required("Twelve Data API key", options.apiKey);
  const fetchImpl = options.fetchImpl ?? fetch;
  const now = options.now ?? (() => new Date());
  const baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/$/, "");

  return {
    async getTimeSeries(symbol, requestOptions = {}) {
      const normalizedSymbol = required("Symbol", symbol).toUpperCase();
      const interval = requestOptions.interval?.trim() || "5min";
      const outputsize = Math.max(
        30,
        Math.min(5000, Math.trunc(requestOptions.outputsize ?? 100)),
      );

      const url = new URL(baseUrl + "/time_series");
      url.searchParams.set("symbol", normalizedSymbol);
      url.searchParams.set("interval", interval);
      url.searchParams.set("outputsize", String(outputsize));
      url.searchParams.set("timezone", "UTC");
      url.searchParams.set("format", "JSON");
      url.searchParams.set("apikey", apiKey);

      const raw = await requestJson<any>({
        source: SOURCE,
        url,
        fetchImpl,
        init: { method: "GET", headers: { Accept: "application/json" } },
      });

      if (raw?.status === "error" || raw?.code) {
        const message =
          typeof raw?.message === "string" ? raw.message : "Twelve Data API error";
        throw new Error(SOURCE + " request failed: " + message);
      }

      const values = Array.isArray(raw?.values) ? raw.values : [];
      const data: TwelveDataBar[] = values
        .map((row: any) => {
          const timestamp = utcTimestamp(row?.datetime);
          if (!timestamp) return null;
          return {
            symbol: normalizedSymbol,
            timestamp,
            open: numberOrNull(row?.open),
            high: numberOrNull(row?.high),
            low: numberOrNull(row?.low),
            close: numberOrNull(row?.close),
            volume: numberOrNull(row?.volume),
          };
        })
        .filter((row: TwelveDataBar | null): row is TwelveDataBar => row != null);

      return {
        source: SOURCE,
        category: "market-bars",
        retrievedAt: now().toISOString(),
        data,
        raw,
      };
    },
  };
}
