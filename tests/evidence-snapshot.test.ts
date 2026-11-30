import { describe, expect, it, vi } from "vitest";
import { buildEvidenceSnapshot } from "../src/intelligence/evidence-snapshot.js";
import { ProviderHttpError } from "../src/providers/http.js";
import type { ProviderEnvelope } from "../src/providers/types.js";

const fixedNow = () => new Date("2026-11-30T06:40:00Z");

const envelope = <T>(
  source: string,
  category: ProviderEnvelope<T>["category"],
  data: T,
): ProviderEnvelope<T> => ({
  source,
  category,
  retrievedAt: "2026-11-30T06:39:00.000Z",
  data,
  raw: { source, category, data },
});

describe("buildEvidenceSnapshot", () => {
  it("collects source-labeled evidence across live market, options, macro, filings, and fundamentals", async () => {
    const tradier = {
      getQuotes: vi.fn(async () =>
        envelope("Tradier", "live-market", [{ symbol: "AAPL", last: 278.85 }]),
      ),
      getOptionExpirations: vi.fn(async () =>
        envelope("Tradier", "options-expirations", [
          { date: "2026-12-18", expiration_type: "standard" },
        ]),
      ),
      getOptionChain: vi.fn(async () =>
        envelope("Tradier", "options-chain", [
          { symbol: "AAPL261218C00300000", strike: 300 },
        ]),
      ),
    };
    const fred = {
      getObservations: vi.fn(async (seriesId: string) =>
        envelope("FRED", "macro", [{ seriesId, value: 4.05 }]),
      ),
    };
    const sec = {
      getSubmissions: vi.fn(async () =>
        envelope("SEC EDGAR", "filings", { cik: "320193" }),
      ),
      getCompanyFacts: vi.fn(async () =>
        envelope("SEC EDGAR", "fundamentals", { entityName: "Apple Inc." }),
      ),
    };

    const result = await buildEvidenceSnapshot({
      symbol: " aapl ",
      expiration: "2026-12-18",
      macroSeries: ["DGS10", "VIXCLS"],
      cik: 320193,
      clients: { tradier, fred, sec },
      now: fixedNow,
    });

    expect(result.symbol).toBe("AAPL");
    expect(result.generatedAt).toBe("2026-11-30T06:40:00.000Z");
    expect(result.failures).toEqual([]);
    expect(result.evidence.map((item) => item.category)).toEqual([
      "live-market",
      "options-expirations",
      "options-chain",
      "macro",
      "macro",
      "filings",
      "fundamentals",
    ]);
    expect(result.evidence.map((item) => item.source)).toEqual([
      "Tradier",
      "Tradier",
      "Tradier",
      "FRED",
      "FRED",
      "SEC EDGAR",
      "SEC EDGAR",
    ]);

    expect(tradier.getQuotes).toHaveBeenCalledWith(["AAPL"], true);
    expect(tradier.getOptionExpirations).toHaveBeenCalledWith("AAPL");
    expect(tradier.getOptionChain).toHaveBeenCalledWith(
      "AAPL",
      "2026-12-18",
      true,
    );
    expect(fred.getObservations).toHaveBeenNthCalledWith(1, "DGS10", {
      limit: 20,
      sortOrder: "desc",
    });
    expect(fred.getObservations).toHaveBeenNthCalledWith(2, "VIXCLS", {
      limit: 20,
      sortOrder: "desc",
    });
    expect(sec.getSubmissions).toHaveBeenCalledWith(320193);
    expect(sec.getCompanyFacts).toHaveBeenCalledWith(320193);
  });

  it("keeps successful evidence when one provider operation fails", async () => {
    const tradier = {
      getQuotes: vi.fn(async () =>
        envelope("Tradier", "live-market", [{ symbol: "NVDA", last: 190 }]),
      ),
      getOptionExpirations: vi.fn(async () =>
        envelope("Tradier", "options-expirations", [{ date: "2026-12-18" }]),
      ),
      getOptionChain: vi.fn(async () => {
        throw new ProviderHttpError({
          source: "Tradier",
          status: 503,
          statusText: "Service Unavailable",
          body: { error: "temporary" },
        });
      }),
    };
    const fred = {
      getObservations: vi.fn(async () =>
        envelope("FRED", "macro", [{ date: "2026-11-27", value: 4.05 }]),
      ),
    };

    const result = await buildEvidenceSnapshot({
      symbol: "NVDA",
      expiration: "2026-12-18",
      macroSeries: ["DGS10"],
      clients: { tradier, fred },
      now: fixedNow,
    });

    expect(result.evidence.map((item) => item.category)).toEqual([
      "live-market",
      "options-expirations",
      "macro",
    ]);
    expect(result.failures).toEqual([
      {
        source: "Tradier",
        operation: "option-chain",
        message:
          "Tradier request failed with HTTP 503 Service Unavailable",
        status: 503,
      },
    ]);
  });


  it("collects flow, news, analyst ratings, and price targets from additional configured providers", async () => {
    const unusualWhales = {
      getFlowAlerts: vi.fn(async () =>
        envelope("Unusual Whales", "options-flow", [
          { ticker_symbol: "NVDA", total_premium: 2400000 },
        ]),
      ),
      getNews: vi.fn(async () =>
        envelope("Unusual Whales", "news", [
          { headline: "Nvidia market-moving headline" },
        ]),
      ),
    };
    const fmp = {
      getStockNews: vi.fn(async () =>
        envelope("Financial Modeling Prep", "news", [
          { symbol: "NVDA", title: "FMP headline" },
        ]),
      ),
      getGradesConsensus: vi.fn(async () =>
        envelope("Financial Modeling Prep", "analyst-ratings", [
          { symbol: "NVDA", consensus: "Buy" },
        ]),
      ),
      getPriceTargetConsensus: vi.fn(async () =>
        envelope("Financial Modeling Prep", "price-targets", [
          { symbol: "NVDA", targetConsensus: 225 },
        ]),
      ),
      getInsiderTrades: vi.fn(async () =>
        envelope("Financial Modeling Prep", "insider-trades", [
          { symbol: "NVDA", transactionType: "P-Purchase" },
        ]),
      ),
      getInsiderStatistics: vi.fn(async () =>
        envelope("Financial Modeling Prep", "insider-statistics", [
          { symbol: "NVDA", totalPurchases: 3, totalSales: 8 },
        ]),
      ),
      getSenateTrades: vi.fn(async () =>
        envelope("Financial Modeling Prep", "government-trades", [
          { symbol: "NVDA", type: "Purchase", office: "Example Senator" },
        ]),
      ),
      getHouseTrades: vi.fn(async () =>
        envelope("Financial Modeling Prep", "government-trades", [
          { symbol: "NVDA", type: "Sale", office: "Example Representative" },
        ]),
      ),
    };

    const result = await buildEvidenceSnapshot({
      symbol: "NVDA",
      clients: { unusualWhales, fmp },
      now: fixedNow,
    });

    expect(result.evidence.map((item) => item.category)).toEqual([
      "options-flow",
      "news",
      "news",
      "analyst-ratings",
      "price-targets",
      "insider-trades",
      "insider-statistics",
      "government-trades",
      "government-trades",
    ]);
    expect(result.evidence.map((item) => item.source)).toEqual([
      "Unusual Whales",
      "Unusual Whales",
      "Financial Modeling Prep",
      "Financial Modeling Prep",
      "Financial Modeling Prep",
      "Financial Modeling Prep",
      "Financial Modeling Prep",
      "Financial Modeling Prep",
      "Financial Modeling Prep",
    ]);

    expect(unusualWhales.getFlowAlerts).toHaveBeenCalledWith("NVDA", {
      unusual: true,
      limit: 50,
      minPremium: 10000,
    });
    expect(unusualWhales.getNews).toHaveBeenCalledWith("NVDA", {
      limit: 50,
      majorOnly: false,
    });
    expect(fmp.getStockNews).toHaveBeenCalledWith("NVDA", 50);
    expect(fmp.getGradesConsensus).toHaveBeenCalledWith("NVDA");
    expect(fmp.getPriceTargetConsensus).toHaveBeenCalledWith("NVDA");
    expect(fmp.getInsiderTrades).toHaveBeenCalledWith("NVDA", 100);
    expect(fmp.getInsiderStatistics).toHaveBeenCalledWith("NVDA");
    expect(fmp.getSenateTrades).toHaveBeenCalledWith("NVDA", 100);
    expect(fmp.getHouseTrades).toHaveBeenCalledWith("NVDA", 100);
  });


  it("collects Intrinio as an independent realtime options-flow and chain source", async () => {
    const intrinio = {
      getUnusualActivity: vi.fn(async () =>
        envelope("Intrinio", "options-flow", [
          { symbol: "NVDA", type: "sweep", sentiment: "Bullish" },
        ]),
      ),
      getOptionChain: vi.fn(async () =>
        envelope("Intrinio", "options-chain", [
          { option: { ticker: "NVDA", strike: 200 } },
        ]),
      ),
    };

    const result = await buildEvidenceSnapshot({
      symbol: "NVDA",
      expiration: "2026-12-18",
      clients: { intrinio },
      now: fixedNow,
    });

    expect(result.evidence.map((item) => item.category)).toEqual([
      "options-flow",
      "options-chain",
    ]);
    expect(result.evidence.map((item) => item.source)).toEqual([
      "Intrinio",
      "Intrinio",
    ]);
    expect(intrinio.getUnusualActivity).toHaveBeenCalledWith("NVDA");
    expect(intrinio.getOptionChain).toHaveBeenCalledWith(
      "NVDA",
      "2026-12-18",
    );
  });


  it("collects Alpaca SIP stock and OPRA option evidence independently", async () => {
    const alpaca = {
      getStockSnapshots: vi.fn(async () =>
        envelope("Alpaca", "live-market", [
          { symbol: "NVDA", latestTrade: { p: 190.12 } },
        ]),
      ),
      getOptionChain: vi.fn(async () =>
        envelope("Alpaca", "options-chain", [
          { symbol: "NVDA261218C00200000", impliedVolatility: 0.42 },
        ]),
      ),
    };

    const result = await buildEvidenceSnapshot({
      symbol: "NVDA",
      expiration: "2026-12-18",
      clients: { alpaca },
      now: fixedNow,
    });

    expect(result.evidence.map((item) => item.category)).toEqual([
      "live-market",
      "options-chain",
    ]);
    expect(result.evidence.map((item) => item.source)).toEqual([
      "Alpaca",
      "Alpaca",
    ]);
    expect(alpaca.getStockSnapshots).toHaveBeenCalledWith(["NVDA"]);
    expect(alpaca.getOptionChain).toHaveBeenCalledWith(
      "NVDA",
      "2026-12-18",
    );
  });


  it("collects Massive stock and options evidence independently", async () => {
    const massive = {
      getStockSnapshot: vi.fn(async () =>
        envelope("Massive", "live-market", [
          { ticker: "NVDA", lastTrade: { p: 190.11 } },
        ]),
      ),
      getOptionChain: vi.fn(async () =>
        envelope("Massive", "options-chain", [
          {
            details: { ticker: "O:NVDA261218C00200000", strike_price: 200 },
            implied_volatility: 0.41,
          },
        ]),
      ),
    };

    const result = await buildEvidenceSnapshot({
      symbol: "NVDA",
      expiration: "2026-12-18",
      clients: { massive },
      now: fixedNow,
    });

    expect(result.evidence.map((item) => item.category)).toEqual([
      "live-market",
      "options-chain",
    ]);
    expect(result.evidence.map((item) => item.source)).toEqual([
      "Massive",
      "Massive",
    ]);
    expect(massive.getStockSnapshot).toHaveBeenCalledWith("NVDA");
    expect(massive.getOptionChain).toHaveBeenCalledWith(
      "NVDA",
      "2026-12-18",
    );
  });


  it("collects Benzinga news, analyst, and unusual-options evidence independently", async () => {
    const benzinga = {
      getNews: vi.fn(async () =>
        envelope("Benzinga", "news", [{ title: "NVDA headline" }]),
      ),
      getConsensusRatings: vi.fn(async () =>
        envelope("Benzinga", "analyst-ratings", [
          { consensus_rating: "BUY", aggregate_ratings: { buy: 12, hold: 5, sell: 2 } },
        ]),
      ),
      getRatings: vi.fn(async () =>
        envelope("Benzinga", "analyst-ratings", [
          { action_company: "Upgrades", rating_current: "Buy" },
        ]),
      ),
      getOptionActivity: vi.fn(async () =>
        envelope("Benzinga", "options-flow", [
          { ticker: "NVDA", sentiment: "BULLISH", cost_basis: "450000", updated: 1796026440 },
        ]),
      ),
      getEarnings: vi.fn(async () =>
        envelope("Benzinga", "earnings-catalyst", [
          { ticker: "NVDA", date: "2026-12-04", time: "16:00:00" },
        ]),
      ),
      getGuidance: vi.fn(async () =>
        envelope("Benzinga", "guidance-catalyst", [
          { ticker: "NVDA", date: "2026-11-28", period: "Q4" },
        ]),
      ),
    };

    const result = await buildEvidenceSnapshot({
      symbol: "NVDA",
      clients: { benzinga },
      now: fixedNow,
    });

    expect(result.evidence.map((item) => item.category)).toEqual([
      "news",
      "analyst-ratings",
      "analyst-ratings",
      "options-flow",
      "earnings-catalyst",
      "guidance-catalyst",
    ]);
    expect(result.evidence.map((item) => item.source)).toEqual([
      "Benzinga",
      "Benzinga",
      "Benzinga",
      "Benzinga",
      "Benzinga",
      "Benzinga",
    ]);
    expect(benzinga.getNews).toHaveBeenCalledWith("NVDA", 50);
    expect(benzinga.getConsensusRatings).toHaveBeenCalledWith("NVDA");
    expect(benzinga.getRatings).toHaveBeenCalledWith("NVDA", 100);
    expect(benzinga.getOptionActivity).toHaveBeenCalledWith("NVDA", 100);
    expect(benzinga.getEarnings).toHaveBeenCalledWith("NVDA", 50);
    expect(benzinga.getGuidance).toHaveBeenCalledWith("NVDA", 50);
  });


  it("collects Finnhub quote, news, recommendations, and price targets independently", async () => {
    const finnhub = {
      getQuote: vi.fn(async () =>
        envelope("Finnhub", "live-market", [
          { symbol: "NVDA", c: 190.12, t: 1796020798 },
        ]),
      ),
      getCompanyNews: vi.fn(async () =>
        envelope("Finnhub", "news", [
          { related: "NVDA", headline: "Finnhub headline" },
        ]),
      ),
      getRecommendationTrends: vi.fn(async () =>
        envelope("Finnhub", "analyst-ratings", [
          {
            symbol: "NVDA",
            strongBuy: 10,
            buy: 60,
            hold: 25,
            sell: 5,
            strongSell: 0,
            period: "2026-11-01",
          },
        ]),
      ),
      getPriceTarget: vi.fn(async () =>
        envelope("Finnhub", "price-targets", [
          { symbol: "NVDA", targetMean: 225.4, targetMedian: 230 },
        ]),
      ),
      getAggregateIndicator: vi.fn(async () =>
        envelope("Finnhub", "technical-analysis", [
          {
            technicalAnalysis: {
              count: { buy: 7, neutral: 2, sell: 1 },
              signal: "buy",
            },
            trend: { adx: 27.2, trending: true },
          },
        ]),
      ),
      getSupportResistance: vi.fn(async () =>
        envelope("Finnhub", "support-resistance", [
          { levels: [180.5, 190, 205.25] },
        ]),
      ),
      getNewsSentiment: vi.fn(async () =>
        envelope("Finnhub", "news-sentiment", [
          {
            sentiment: { bullishPercent: 0.75, bearishPercent: 0.25 },
            symbol: "NVDA",
          },
        ]),
      ),
    };

    const result = await buildEvidenceSnapshot({
      symbol: "NVDA",
      clients: { finnhub },
      now: fixedNow,
    });

    expect(result.evidence.map((item) => item.category)).toEqual([
      "live-market",
      "news",
      "analyst-ratings",
      "price-targets",
      "technical-analysis",
      "support-resistance",
      "news-sentiment",
    ]);
    expect(result.evidence.map((item) => item.source)).toEqual([
      "Finnhub",
      "Finnhub",
      "Finnhub",
      "Finnhub",
      "Finnhub",
      "Finnhub",
      "Finnhub",
    ]);
    expect(finnhub.getQuote).toHaveBeenCalledWith("NVDA");
    expect(finnhub.getCompanyNews).toHaveBeenCalledWith(
      "NVDA",
      "2026-11-27",
      "2026-11-30",
    );
    expect(finnhub.getRecommendationTrends).toHaveBeenCalledWith("NVDA");
    expect(finnhub.getPriceTarget).toHaveBeenCalledWith("NVDA");
    expect(finnhub.getAggregateIndicator).toHaveBeenCalledWith("NVDA", "5");
    expect(finnhub.getSupportResistance).toHaveBeenCalledWith("NVDA", "5");
    expect(finnhub.getNewsSentiment).toHaveBeenCalledWith("NVDA");
  });


  it("collects Alpha Vantage news sentiment and realtime RSI independently", async () => {
    const alphaVantage = {
      getNewsSentiment: vi.fn(async () =>
        envelope("Alpha Vantage", "news-sentiment", [
          {
            time_published: "20261130T083000",
            ticker_sentiment: [
              {
                ticker: "NVDA",
                relevance_score: "0.95",
                ticker_sentiment_score: "0.35",
                ticker_sentiment_label: "Bullish",
              },
            ],
          },
        ]),
      ),
      getRsi: vi.fn(async () =>
        envelope("Alpha Vantage", "technical-indicator", [
          { timestamp: "2026-11-30T08:40:00.000Z", rsi: 68.5 },
        ]),
      ),
    };

    const result = await buildEvidenceSnapshot({
      symbol: "NVDA",
      clients: { alphaVantage },
      now: () => new Date("2026-11-30T08:45:00.000Z"),
    });

    expect(result.evidence.map((item) => item.category)).toEqual([
      "news-sentiment",
      "technical-indicator",
    ]);
    expect(result.evidence.map((item) => item.source)).toEqual([
      "Alpha Vantage",
      "Alpha Vantage",
    ]);
    expect(alphaVantage.getNewsSentiment).toHaveBeenCalledWith(
      "NVDA",
      "20261129T0845",
      50,
    );
    expect(alphaVantage.getRsi).toHaveBeenCalledWith("NVDA", {
      interval: "5min",
      timePeriod: 14,
      seriesType: "close",
      entitlement: "realtime",
    });
  });

  it("requires a ticker symbol and does not silently create an empty workspace", async () => {
    await expect(
      buildEvidenceSnapshot({
        symbol: "   ",
        clients: {},
        now: fixedNow,
      }),
    ).rejects.toThrow(/symbol/i);
  });
});
