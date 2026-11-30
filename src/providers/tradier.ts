import { requestJson } from "./http.js";
import type { Clock, FetchLike, ProviderEnvelope } from "./types.js";

const SOURCE = "Tradier";
const DEFAULT_BASE_URL = "https://api.tradier.com/v1";

type JsonRecord = Record<string, unknown>;

export interface TradierClientOptions {
  accessToken: string;
  fetchImpl?: FetchLike;
  now?: Clock;
  baseUrl?: string;
}

export interface TradierClient {
  getQuotes(
    symbols: string[],
    includeGreeks?: boolean,
  ): Promise<ProviderEnvelope<JsonRecord[]>>;
  getOptionExpirations(
    symbol: string,
  ): Promise<ProviderEnvelope<JsonRecord[]>>;
  getOptionChain(
    symbol: string,
    expiration: string,
    includeGreeks?: boolean,
  ): Promise<ProviderEnvelope<JsonRecord[]>>;
}

function asArray(value: unknown): JsonRecord[] {
  if (value == null) return [];
  if (Array.isArray(value)) return value as JsonRecord[];
  return [value as JsonRecord];
}

function requireNonEmpty(name: string, value: string): string {
  const normalized = value.trim();
  if (!normalized) throw new Error(`${name} is required`);
  return normalized;
}

export function createTradierClient(options: TradierClientOptions): TradierClient {
  const accessToken = requireNonEmpty("Tradier access token", options.accessToken);
  const fetchImpl = options.fetchImpl ?? fetch;
  const now = options.now ?? (() => new Date());
  const baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/$/, "");

  const headers = {
    Accept: "application/json",
    Authorization: `Bearer ${accessToken}`,
  };

  const envelope = <T>(
    category: ProviderEnvelope<T>["category"],
    data: T,
    raw: unknown,
  ): ProviderEnvelope<T> => ({
    source: SOURCE,
    category,
    retrievedAt: now().toISOString(),
    data,
    raw,
  });

  return {
    async getQuotes(symbols, includeGreeks = true) {
      const cleanSymbols = symbols.map((symbol) => symbol.trim()).filter(Boolean);
      if (cleanSymbols.length === 0) {
        throw new Error("At least one symbol is required");
      }

      const url = new URL(`${baseUrl}/markets/quotes`);
      url.searchParams.set("symbols", cleanSymbols.join(","));
      url.searchParams.set("greeks", String(includeGreeks));

      const raw = await requestJson<any>({
        source: SOURCE,
        url,
        fetchImpl,
        init: { method: "GET", headers },
      });

      return envelope("live-market", asArray(raw?.quotes?.quote), raw);
    },

    async getOptionExpirations(symbol) {
      const url = new URL(`${baseUrl}/markets/options/expirations`);
      url.searchParams.set("symbol", requireNonEmpty("Symbol", symbol));
      url.searchParams.set("includeAllRoots", "false");
      url.searchParams.set("strikes", "false");
      url.searchParams.set("contractSize", "true");
      url.searchParams.set("expirationType", "true");

      const raw = await requestJson<any>({
        source: SOURCE,
        url,
        fetchImpl,
        init: { method: "GET", headers },
      });

      return envelope(
        "options-expirations",
        asArray(raw?.expirations?.expiration),
        raw,
      );
    },

    async getOptionChain(symbol, expiration, includeGreeks = true) {
      const url = new URL(`${baseUrl}/markets/options/chains`);
      url.searchParams.set("symbol", requireNonEmpty("Symbol", symbol));
      url.searchParams.set(
        "expiration",
        requireNonEmpty("Expiration", expiration),
      );
      url.searchParams.set("greeks", String(includeGreeks));

      const raw = await requestJson<any>({
        source: SOURCE,
        url,
        fetchImpl,
        init: { method: "GET", headers },
      });

      return envelope("options-chain", asArray(raw?.options?.option), raw);
    },
  };
}
