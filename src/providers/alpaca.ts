import { requestJson } from "./http.js";
import type { Clock, FetchLike, ProviderEnvelope } from "./types.js";

const SOURCE = "Alpaca";
const DEFAULT_BASE_URL = "https://data.alpaca.markets";

type JsonRecord = Record<string, unknown>;

export interface AlpacaClientOptions {
  apiKeyId: string;
  apiSecretKey: string;
  fetchImpl?: FetchLike;
  now?: Clock;
  baseUrl?: string;
}

export interface AlpacaClient {
  getStockSnapshots(
    symbols: string[],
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

function normalizedSymbol(value: string): string {
  return required("Symbol", value).toUpperCase();
}

function objectRows(value: unknown): JsonRecord[] {
  if (!value || typeof value !== "object" || Array.isArray(value)) return [];
  return Object.entries(value as Record<string, unknown>).map(
    ([symbol, snapshot]) => ({
      symbol,
      ...(snapshot && typeof snapshot === "object" && !Array.isArray(snapshot)
        ? (snapshot as JsonRecord)
        : { value: snapshot }),
    }),
  );
}

export function createAlpacaClient(
  options: AlpacaClientOptions,
): AlpacaClient {
  const apiKeyId = required("Alpaca API key ID", options.apiKeyId);
  const apiSecretKey = required("Alpaca API secret key", options.apiSecretKey);
  const fetchImpl = options.fetchImpl ?? fetch;
  const now = options.now ?? (() => new Date());
  const baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/$/, "");
  const headers = {
    Accept: "application/json",
    "APCA-API-KEY-ID": apiKeyId,
    "APCA-API-SECRET-KEY": apiSecretKey,
  };

  return {
    async getStockSnapshots(symbols) {
      const cleanSymbols = symbols
        .map((symbol) => symbol.trim().toUpperCase())
        .filter(Boolean);
      if (cleanSymbols.length === 0) {
        throw new Error("At least one symbol is required");
      }

      const url = new URL(`${baseUrl}/v2/stocks/snapshots`);
      url.searchParams.set("symbols", cleanSymbols.join(","));
      url.searchParams.set("feed", "sip");

      const raw = await requestJson<unknown>({
        source: SOURCE,
        url,
        fetchImpl,
        init: { method: "GET", headers },
      });

      return {
        source: SOURCE,
        category: "live-market",
        retrievedAt: now().toISOString(),
        data: objectRows(raw),
        raw,
      };
    },

    async getOptionChain(symbol, expiration) {
      const ticker = normalizedSymbol(symbol);
      const expiry = required("Expiration", expiration);
      const pages: unknown[] = [];
      const data: JsonRecord[] = [];
      const seenTokens = new Set<string>();
      let pageToken: string | undefined;

      do {
        const url = new URL(
          `${baseUrl}/v1beta1/options/snapshots/${encodeURIComponent(ticker)}`,
        );
        url.searchParams.set("feed", "opra");
        url.searchParams.set("limit", "1000");
        url.searchParams.set("expiration_date", expiry);
        if (pageToken) url.searchParams.set("page_token", pageToken);

        const raw = await requestJson<any>({
          source: SOURCE,
          url,
          fetchImpl,
          init: { method: "GET", headers },
        });

        pages.push(raw);
        data.push(...objectRows(raw?.snapshots));

        const next =
          typeof raw?.next_page_token === "string" &&
          raw.next_page_token.trim()
            ? raw.next_page_token.trim()
            : undefined;

        if (next && seenTokens.has(next)) {
          throw new Error("Alpaca returned a repeated option-chain page token");
        }
        if (next) seenTokens.add(next);
        pageToken = next;
      } while (pageToken);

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
