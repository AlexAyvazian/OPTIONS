export type ProviderCategory =
  | "live-market"
  | "market-bars"
  | "options-chain"
  | "options-expirations"
  | "macro"
  | "filings"
  | "fundamentals"
  | "news"
  | "options-flow"
  | "analyst-ratings"
  | "price-targets"
  | "technical-analysis"
  | "support-resistance"
  | "news-sentiment"
  | "technical-indicator"
  | "earnings-catalyst"
  | "guidance-catalyst"
  | "insider-trades"
  | "insider-statistics"
  | "senate-trades"
  | "house-trades"
  | "social-announcement"
  | "congress-trades";

export interface ProviderEnvelope<T> {
  source: string;
  category: ProviderCategory;
  retrievedAt: string;
  data: T;
  raw: unknown;
}

export type FetchLike = (
  input: string | URL | Request,
  init?: RequestInit,
) => Promise<Response>;

export interface Clock {
  (): Date;
}
