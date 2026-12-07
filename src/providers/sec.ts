import { requestJson } from "./http.js";
import type { Clock, FetchLike, ProviderEnvelope } from "./types.js";

const SOURCE = "SEC EDGAR";
const BASE_URL = "https://data.sec.gov";

export interface SecClientOptions {
  userAgent: string;
  fetchImpl?: FetchLike;
  now?: Clock;
}

export interface SecClient {
  resolveCik(symbol: string): Promise<string | null>;
  getSubmissions(
    cik: string | number,
  ): Promise<ProviderEnvelope<Record<string, unknown>>>;
  getCompanyFacts(
    cik: string | number,
  ): Promise<ProviderEnvelope<Record<string, unknown>>>;
}

function normalizeCik(cik: string | number): string {
  const digits = String(cik).trim().replace(/^CIK/i, "").replace(/^0+/, "");
  if (!/^\d+$/.test(digits)) {
    throw new Error("CIK must contain only digits");
  }
  return digits.padStart(10, "0");
}

export function createSecClient(options: SecClientOptions): SecClient {
  const userAgent = options.userAgent.trim();
  if (!userAgent) {
    throw new Error("SEC user agent is required");
  }

  const fetchImpl = options.fetchImpl ?? fetch;
  const now = options.now ?? (() => new Date());
  let tickerMap: Record<string, { cik_str?: number; ticker?: string; title?: string }> | null = null;
  const headers = {
    Accept: "application/json",
    "Accept-Encoding": "gzip, deflate",
    "User-Agent": userAgent,
  };

  const fetchEdgar = async (
    category: "filings" | "fundamentals",
    path: string,
  ): Promise<ProviderEnvelope<Record<string, unknown>>> => {
    const raw = await requestJson<Record<string, unknown>>({
      source: SOURCE,
      url: `${BASE_URL}${path}`,
      fetchImpl,
      init: { method: "GET", headers },
    });

    return {
      source: SOURCE,
      category,
      retrievedAt: now().toISOString(),
      data: raw,
      raw,
    };
  };

  return {
    async resolveCik(symbol) {
      const normalized = symbol.trim().toUpperCase();
      if (!normalized) return null;

      if (!tickerMap) {
        tickerMap = await requestJson<Record<string, { cik_str?: number; ticker?: string; title?: string }>>({
          source: SOURCE,
          url: "https://www.sec.gov/files/company_tickers.json",
          fetchImpl,
          init: { method: "GET", headers },
        });
      }

      for (const row of Object.values(tickerMap)) {
        if (typeof row?.ticker !== "string") continue;
        if (row.ticker.trim().toUpperCase() !== normalized) continue;
        const cik = Number(row.cik_str);
        return Number.isFinite(cik) && cik > 0 ? String(Math.trunc(cik)) : null;
      }

      return null;
    },

    getSubmissions(cik) {
      return fetchEdgar(
        "filings",
        `/submissions/CIK${normalizeCik(cik)}.json`,
      );
    },

    getCompanyFacts(cik) {
      return fetchEdgar(
        "fundamentals",
        `/api/xbrl/companyfacts/CIK${normalizeCik(cik)}.json`,
      );
    },
  };
}
