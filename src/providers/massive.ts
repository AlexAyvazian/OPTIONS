import { requestJson } from "./http.js";
import type { Clock, FetchLike, ProviderEnvelope } from "./types.js";

const SOURCE = "Massive";
const DEFAULT_BASE_URL = "https://api.massive.com";

type JsonRecord = Record<string, unknown>;

export interface MassiveClientOptions {
  apiKey: string;
  fetchImpl?: FetchLike;
  now?: Clock;
  baseUrl?: string;
}

export interface MassiveClient {
  getStockSnapshot(
    symbol: string,
  ): Promise<ProviderEnvelope<JsonRecord[]>>;
  getOptionChain(
    symbol: string,
    expiration: string,
  ): Promise<ProviderEnvelope<JsonRecord[]>>;
}

function required(name: string, value: string): string {
  const clean = value.trim();
  if (!clean) throw new Error(`${name} is required`);
  return clean;
}

function symbol(value: string): string {
  return required("Symbol", value).toUpperCase();
}

function results(value: unknown): JsonRecord[] {
  return Array.isArray(value) ? (value as JsonRecord[]) : [];
}

export function createMassiveClient(
  options: MassiveClientOptions,
): MassiveClient {
  const apiKey = required("Massive API key", options.apiKey);
  const fetchImpl = options.fetchImpl ?? fetch;
  const now = options.now ?? (() => new Date());
  const baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/$/, "");
  const baseOrigin = new URL(baseUrl).origin;
  const headers = {
    Accept: "application/json",
    Authorization: `Bearer ${apiKey}`,
  };

  return {
    async getStockSnapshot(inputSymbol) {
      const ticker = symbol(inputSymbol);
      const url =
        `${baseUrl}/v2/snapshot/locale/us/markets/stocks/tickers/${encodeURIComponent(ticker)}`;

      const raw = await requestJson<any>({
        source: SOURCE,
        url,
        fetchImpl,
        init: { method: "GET", headers },
      });

      return {
        source: SOURCE,
        category: "live-market",
        retrievedAt: now().toISOString(),
        data:
          raw?.ticker && typeof raw.ticker === "object"
            ? [raw.ticker as JsonRecord]
            : [],
        raw,
      };
    },

    async getOptionChain(inputSymbol, expiration) {
      const ticker = symbol(inputSymbol);
      const expiry = required("Expiration", expiration);
      const pages: unknown[] = [];
      const data: JsonRecord[] = [];
      const seenUrls = new Set<string>();

      const firstUrl = new URL(
        `${baseUrl}/v3/snapshot/options/${encodeURIComponent(ticker)}`,
      );
      firstUrl.searchParams.set("expiration_date.gte", expiry);
      firstUrl.searchParams.set("expiration_date.lte", expiry);

      let currentUrl: string | undefined = firstUrl.toString();

      while (currentUrl) {
        if (seenUrls.has(currentUrl)) {
          throw new Error("Massive returned a repeated next_url");
        }
        seenUrls.add(currentUrl);

        const parsed = new URL(currentUrl);
        if (parsed.origin !== baseOrigin) {
          throw new Error("Massive pagination next_url changed origin");
        }

        const raw: any = await requestJson<any>({
          source: SOURCE,
          url: currentUrl,
          fetchImpl,
          init: { method: "GET", headers },
        });

        pages.push(raw);
        data.push(...results(raw?.results));

        const next: string | undefined =
          typeof raw?.next_url === "string" && raw.next_url.trim()
            ? raw.next_url.trim()
            : undefined;

        if (next) {
          const nextParsed = new URL(next);
          if (nextParsed.origin !== baseOrigin) {
            throw new Error("Massive pagination next_url changed origin");
          }
        }

        currentUrl = next;
      }

      return {
        source: SOURCE,
        category: "options-chain",
        retrievedAt: now().toISOString(),
        data,
        raw: { pages },
      };
    },
  };
}
