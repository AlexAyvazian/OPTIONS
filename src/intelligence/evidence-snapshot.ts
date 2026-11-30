import { ProviderHttpError } from "../providers/http.js";
import type { ProviderEnvelope } from "../providers/types.js";

interface TradierEvidenceClient {
  getQuotes(
    symbols: string[],
    includeGreeks?: boolean,
  ): Promise<ProviderEnvelope<unknown>>;
  getOptionExpirations(symbol: string): Promise<ProviderEnvelope<unknown>>;
  getOptionChain(
    symbol: string,
    expiration: string,
    includeGreeks?: boolean,
  ): Promise<ProviderEnvelope<unknown>>;
}

interface AlpacaEvidenceClient {
  getStockSnapshots(
    symbols: string[],
  ): Promise<ProviderEnvelope<unknown>>;
  getOptionChain(
    symbol: string,
    expiration: string,
  ): Promise<ProviderEnvelope<unknown>>;
}

interface AlphaVantageEvidenceClient {
  getNewsSentiment(
    symbol: string,
    timeFrom: string,
    limit?: number,
  ): Promise<ProviderEnvelope<unknown>>;
  getRsi(
    symbol: string,
    options?: {
      interval?: string;
      timePeriod?: number;
      seriesType?: "close" | "open" | "high" | "low";
      entitlement?: "realtime" | "delayed";
    },
  ): Promise<ProviderEnvelope<unknown>>;
}

interface MassiveEvidenceClient {
  getStockSnapshot(
    symbol: string,
  ): Promise<ProviderEnvelope<unknown>>;
  getOptionChain(
    symbol: string,
    expiration: string,
  ): Promise<ProviderEnvelope<unknown>>;
}

interface FredEvidenceClient {
  getObservations(
    seriesId: string,
    options?: {
      limit?: number;
      sortOrder?: "asc" | "desc";
      observationStart?: string;
      observationEnd?: string;
      units?: string;
    },
  ): Promise<ProviderEnvelope<unknown>>;
}

interface SecEvidenceClient {
  getSubmissions(
    cik: string | number,
  ): Promise<ProviderEnvelope<unknown>>;
  getCompanyFacts(
    cik: string | number,
  ): Promise<ProviderEnvelope<unknown>>;
}

interface UnusualWhalesEvidenceClient {
  getFlowAlerts(
    ticker: string,
    options?: {
      unusual?: boolean;
      limit?: number;
      minPremium?: number;
    },
  ): Promise<ProviderEnvelope<unknown>>;
  getNews(
    ticker: string,
    options?: {
      limit?: number;
      majorOnly?: boolean;
    },
  ): Promise<ProviderEnvelope<unknown>>;
}

interface IntrinioEvidenceClient {
  getUnusualActivity(
    symbol: string,
  ): Promise<ProviderEnvelope<unknown>>;
  getOptionChain(
    symbol: string,
    expiration: string,
  ): Promise<ProviderEnvelope<unknown>>;
}

interface BenzingaEvidenceClient {
  getNews(
    symbol: string,
    pageSize?: number,
  ): Promise<ProviderEnvelope<unknown>>;
  getConsensusRatings(
    symbol: string,
  ): Promise<ProviderEnvelope<unknown>>;
  getRatings(
    symbol: string,
    pageSize?: number,
  ): Promise<ProviderEnvelope<unknown>>;
  getOptionActivity(
    symbol: string,
    pageSize?: number,
  ): Promise<ProviderEnvelope<unknown>>;
  getEarnings(
    symbol: string,
    pageSize?: number,
  ): Promise<ProviderEnvelope<unknown>>;
  getGuidance(
    symbol: string,
    pageSize?: number,
  ): Promise<ProviderEnvelope<unknown>>;
}

interface FinnhubEvidenceClient {
  getQuote(
    symbol: string,
  ): Promise<ProviderEnvelope<unknown>>;
  getCompanyNews(
    symbol: string,
    from: string,
    to: string,
  ): Promise<ProviderEnvelope<unknown>>;
  getRecommendationTrends(
    symbol: string,
  ): Promise<ProviderEnvelope<unknown>>;
  getPriceTarget(
    symbol: string,
  ): Promise<ProviderEnvelope<unknown>>;
  getAggregateIndicator(
    symbol: string,
    resolution: string,
  ): Promise<ProviderEnvelope<unknown>>;
  getSupportResistance(
    symbol: string,
    resolution: string,
  ): Promise<ProviderEnvelope<unknown>>;
  getNewsSentiment(
    symbol: string,
  ): Promise<ProviderEnvelope<unknown>>;
}

interface FmpEvidenceClient {
  getStockNews(
    symbol: string,
    limit?: number,
  ): Promise<ProviderEnvelope<unknown>>;
  getGradesConsensus(
    symbol: string,
  ): Promise<ProviderEnvelope<unknown>>;
  getPriceTargetConsensus(
    symbol: string,
  ): Promise<ProviderEnvelope<unknown>>;
  getInsiderTrades(
    symbol: string,
    limit?: number,
  ): Promise<ProviderEnvelope<unknown>>;
  getInsiderStatistics(
    symbol: string,
  ): Promise<ProviderEnvelope<unknown>>;
  getSenateTrades(
    symbol: string,
    limit?: number,
  ): Promise<ProviderEnvelope<unknown>>;
  getHouseTrades(
    symbol: string,
    limit?: number,
  ): Promise<ProviderEnvelope<unknown>>;
}

export interface EvidenceSnapshotClients {
  tradier?: TradierEvidenceClient;
  alpaca?: AlpacaEvidenceClient;
  alphaVantage?: AlphaVantageEvidenceClient;
  massive?: MassiveEvidenceClient;
  fred?: FredEvidenceClient;
  sec?: SecEvidenceClient;
  unusualWhales?: UnusualWhalesEvidenceClient;
  intrinio?: IntrinioEvidenceClient;
  benzinga?: BenzingaEvidenceClient;
  finnhub?: FinnhubEvidenceClient;
  fmp?: FmpEvidenceClient;
}

export interface EvidenceFailure {
  source: string;
  operation: string;
  message: string;
  status?: number;
}

export interface EvidenceSnapshot {
  symbol: string;
  generatedAt: string;
  evidence: ProviderEnvelope<unknown>[];
  failures: EvidenceFailure[];
}

export interface EvidenceSnapshotRequest {
  symbol: string;
  expiration?: string;
  macroSeries?: string[];
  cik?: string | number;
  clients: EvidenceSnapshotClients;
  now?: () => Date;
}

interface EvidenceTask {
  source: string;
  operation: string;
  run: () => Promise<ProviderEnvelope<unknown>>;
}

function normalizeSymbol(symbol: string): string {
  const clean = symbol.trim().toUpperCase();
  if (!clean) throw new Error("Symbol is required");
  return clean;
}

function normalizeMacroSeries(series: string[] | undefined): string[] {
  if (!series) return [];

  const seen = new Set<string>();
  const normalized: string[] = [];

  for (const value of series) {
    const clean = value.trim().toUpperCase();
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    normalized.push(clean);
  }

  return normalized;
}

export async function buildEvidenceSnapshot(
  request: EvidenceSnapshotRequest,
): Promise<EvidenceSnapshot> {
  const symbol = normalizeSymbol(request.symbol);
  const now = request.now ?? (() => new Date());
  const generatedAt = now();
  const tasks: EvidenceTask[] = [];

  if (request.clients.tradier) {
    const tradier = request.clients.tradier;

    tasks.push({
      source: "Tradier",
      operation: "quotes",
      run: () => tradier.getQuotes([symbol], true),
    });

    tasks.push({
      source: "Tradier",
      operation: "option-expirations",
      run: () => tradier.getOptionExpirations(symbol),
    });

    if (request.expiration?.trim()) {
      const expiration = request.expiration.trim();
      tasks.push({
        source: "Tradier",
        operation: "option-chain",
        run: () => tradier.getOptionChain(symbol, expiration, true),
      });
    }
  }

  if (request.clients.alpaca) {
    const alpaca = request.clients.alpaca;

    tasks.push({
      source: "Alpaca",
      operation: "stock-snapshot",
      run: () => alpaca.getStockSnapshots([symbol]),
    });

    if (request.expiration?.trim()) {
      const expiration = request.expiration.trim();
      tasks.push({
        source: "Alpaca",
        operation: "option-chain",
        run: () => alpaca.getOptionChain(symbol, expiration),
      });
    }
  }

  if (request.clients.alphaVantage) {
    const alphaVantage = request.clients.alphaVantage;
    const alphaTimeFromDate = new Date(generatedAt.getTime() - 24 * 60 * 60 * 1000);
    const alphaTimeFrom = alphaTimeFromDate
      .toISOString()
      .replace(/[-:]/g, "")
      .slice(0, 13);

    tasks.push({
      source: "Alpha Vantage",
      operation: "news-sentiment",
      run: () => alphaVantage.getNewsSentiment(symbol, alphaTimeFrom, 50),
    });

    tasks.push({
      source: "Alpha Vantage",
      operation: "rsi:5min",
      run: () =>
        alphaVantage.getRsi(symbol, {
          interval: "5min",
          timePeriod: 14,
          seriesType: "close",
          entitlement: "realtime",
        }),
    });
  }

  if (request.clients.massive) {
    const massive = request.clients.massive;

    tasks.push({
      source: "Massive",
      operation: "stock-snapshot",
      run: () => massive.getStockSnapshot(symbol),
    });

    if (request.expiration?.trim()) {
      const expiration = request.expiration.trim();
      tasks.push({
        source: "Massive",
        operation: "option-chain",
        run: () => massive.getOptionChain(symbol, expiration),
      });
    }
  }

  if (request.clients.unusualWhales) {
    const unusualWhales = request.clients.unusualWhales;

    tasks.push({
      source: "Unusual Whales",
      operation: "flow-alerts",
      run: () =>
        unusualWhales.getFlowAlerts(symbol, {
          unusual: true,
          limit: 50,
          minPremium: 10000,
        }),
    });

    tasks.push({
      source: "Unusual Whales",
      operation: "news",
      run: () =>
        unusualWhales.getNews(symbol, {
          limit: 50,
          majorOnly: false,
        }),
    });
  }

  if (request.clients.intrinio) {
    const intrinio = request.clients.intrinio;

    tasks.push({
      source: "Intrinio",
      operation: "unusual-activity",
      run: () => intrinio.getUnusualActivity(symbol),
    });

    if (request.expiration?.trim()) {
      const expiration = request.expiration.trim();
      tasks.push({
        source: "Intrinio",
        operation: "option-chain",
        run: () => intrinio.getOptionChain(symbol, expiration),
      });
    }
  }

  if (request.clients.benzinga) {
    const benzinga = request.clients.benzinga;

    tasks.push({
      source: "Benzinga",
      operation: "news",
      run: () => benzinga.getNews(symbol, 50),
    });

    tasks.push({
      source: "Benzinga",
      operation: "consensus-ratings",
      run: () => benzinga.getConsensusRatings(symbol),
    });

    tasks.push({
      source: "Benzinga",
      operation: "ratings",
      run: () => benzinga.getRatings(symbol, 100),
    });

    tasks.push({
      source: "Benzinga",
      operation: "option-activity",
      run: () => benzinga.getOptionActivity(symbol, 100),
    });

    tasks.push({
      source: "Benzinga",
      operation: "earnings",
      run: () => benzinga.getEarnings(symbol, 50),
    });

    tasks.push({
      source: "Benzinga",
      operation: "guidance",
      run: () => benzinga.getGuidance(symbol, 50),
    });
  }

  if (request.clients.finnhub) {
    const finnhub = request.clients.finnhub;
    const newsTo = generatedAt.toISOString().slice(0, 10);
    const newsFromDate = new Date(generatedAt.getTime());
    newsFromDate.setUTCDate(newsFromDate.getUTCDate() - 3);
    const newsFrom = newsFromDate.toISOString().slice(0, 10);

    tasks.push({
      source: "Finnhub",
      operation: "quote",
      run: () => finnhub.getQuote(symbol),
    });

    tasks.push({
      source: "Finnhub",
      operation: "company-news",
      run: () => finnhub.getCompanyNews(symbol, newsFrom, newsTo),
    });

    tasks.push({
      source: "Finnhub",
      operation: "recommendation-trends",
      run: () => finnhub.getRecommendationTrends(symbol),
    });

    tasks.push({
      source: "Finnhub",
      operation: "price-target",
      run: () => finnhub.getPriceTarget(symbol),
    });

    tasks.push({
      source: "Finnhub",
      operation: "technical-analysis:5",
      run: () => finnhub.getAggregateIndicator(symbol, "5"),
    });

    tasks.push({
      source: "Finnhub",
      operation: "support-resistance:5",
      run: () => finnhub.getSupportResistance(symbol, "5"),
    });

    tasks.push({
      source: "Finnhub",
      operation: "news-sentiment",
      run: () => finnhub.getNewsSentiment(symbol),
    });
  }

  if (request.clients.fmp) {
    const fmp = request.clients.fmp;

    tasks.push({
      source: "Financial Modeling Prep",
      operation: "stock-news",
      run: () => fmp.getStockNews(symbol, 50),
    });

    tasks.push({
      source: "Financial Modeling Prep",
      operation: "analyst-grades-consensus",
      run: () => fmp.getGradesConsensus(symbol),
    });

    tasks.push({
      source: "Financial Modeling Prep",
      operation: "price-target-consensus",
      run: () => fmp.getPriceTargetConsensus(symbol),
    });

    tasks.push({
      source: "Financial Modeling Prep",
      operation: "insider-trades",
      run: () => fmp.getInsiderTrades(symbol, 100),
    });

    tasks.push({
      source: "Financial Modeling Prep",
      operation: "insider-statistics",
      run: () => fmp.getInsiderStatistics(symbol),
    });

    tasks.push({
      source: "Financial Modeling Prep",
      operation: "senate-trades",
      run: () => fmp.getSenateTrades(symbol, 100),
    });

    tasks.push({
      source: "Financial Modeling Prep",
      operation: "house-trades",
      run: () => fmp.getHouseTrades(symbol, 100),
    });
  }

  if (request.clients.fred) {
    for (const seriesId of normalizeMacroSeries(request.macroSeries)) {
      tasks.push({
        source: "FRED",
        operation: `macro:${seriesId}`,
        run: () =>
          request.clients.fred!.getObservations(seriesId, {
            limit: 20,
            sortOrder: "desc",
          }),
      });
    }
  }

  if (request.clients.sec && request.cik != null && String(request.cik).trim()) {
    const sec = request.clients.sec;
    const cik = request.cik;

    tasks.push({
      source: "SEC EDGAR",
      operation: "submissions",
      run: () => sec.getSubmissions(cik),
    });

    tasks.push({
      source: "SEC EDGAR",
      operation: "company-facts",
      run: () => sec.getCompanyFacts(cik),
    });
  }

  const settled = await Promise.allSettled(tasks.map((task) => task.run()));
  const evidence: ProviderEnvelope<unknown>[] = [];
  const failures: EvidenceFailure[] = [];

  settled.forEach((result, index) => {
    const task = tasks[index];

    if (result.status === "fulfilled") {
      evidence.push(result.value);
      return;
    }

    const reason = result.reason;
    const failure: EvidenceFailure = {
      source:
        reason instanceof ProviderHttpError ? reason.source : task.source,
      operation: task.operation,
      message:
        reason instanceof Error ? reason.message : String(reason),
    };

    if (reason instanceof ProviderHttpError) {
      failure.status = reason.status;
    }

    failures.push(failure);
  });

  return {
    symbol,
    generatedAt: generatedAt.toISOString(),
    evidence,
    failures,
  };
}
