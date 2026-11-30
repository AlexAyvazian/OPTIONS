import { synthesizeSignals } from "../core/synthesize.js";
import type {
  RawSignal,
  SignalDirection,
  SynthesisResult,
} from "../core/types.js";
import type { ProviderEnvelope } from "../providers/types.js";
import {
  partitionDecisionEvidence,
  type EvidenceFreshness,
  type RejectedDecisionEvidence,
} from "./freshness.js";

export interface EvidenceAnalysis {
  decisionEvidence: ProviderEnvelope<unknown>[];
  rejectedRealtime: RejectedDecisionEvidence[];
  freshness: EvidenceFreshness[];
  signals: RawSignal[];
  synthesis: SynthesisResult;
}

function rows(evidence: ProviderEnvelope<unknown>): Record<string, unknown>[] {
  return Array.isArray(evidence.data)
    ? evidence.data.filter(
        (item): item is Record<string, unknown> =>
          Boolean(item) && typeof item === "object" && !Array.isArray(item),
      )
    : [];
}

function finiteNonNegative(value: unknown): number {
  const numberValue =
    typeof value === "number"
      ? value
      : typeof value === "string" && value.trim()
        ? Number(value)
        : 0;

  return Number.isFinite(numberValue) && numberValue >= 0
    ? numberValue
    : 0;
}

function analystDirection(consensus: unknown): SignalDirection | null {
  if (typeof consensus !== "string") return null;

  const value = consensus.trim().toLowerCase();

  if (
    value === "strong buy" ||
    value === "buy" ||
    value === "outperform" ||
    value === "overweight"
  ) {
    return "bullish";
  }

  if (
    value === "sell" ||
    value === "strong sell" ||
    value === "underperform" ||
    value === "underweight"
  ) {
    return "bearish";
  }

  if (
    value === "hold" ||
    value === "neutral" ||
    value === "equal weight" ||
    value === "equal-weight"
  ) {
    return "neutral";
  }

  return null;
}

function deriveFmpAnalystSignal(
  evidence: ProviderEnvelope<unknown>,
): RawSignal | null {
  if (
    evidence.source !== "Financial Modeling Prep" ||
    evidence.category !== "analyst-ratings"
  ) {
    return null;
  }

  const first = rows(evidence)[0];
  if (!first) return null;

  const direction = analystDirection(first.consensus);
  if (!direction) return null;

  const strongBuy = finiteNonNegative(first.strongBuy);
  const buy = finiteNonNegative(first.buy);
  const hold = finiteNonNegative(first.hold);
  const sell = finiteNonNegative(first.sell);
  const strongSell = finiteNonNegative(first.strongSell);
  const total = strongBuy + buy + hold + sell + strongSell;

  if (total <= 0) return null;

  let strength: number;

  if (direction === "bullish") {
    strength = (strongBuy + buy) / total;
  } else if (direction === "bearish") {
    strength = (sell + strongSell) / total;
  } else {
    strength = hold / total;
  }

  return {
    source: evidence.source,
    category: evidence.category,
    direction,
    strength,
    confidence: 1,
    timestamp: evidence.retrievedAt,
    raw: {
      method: "source-reported analyst consensus",
      evidence: evidence.data,
    },
  };
}

function intrinioDirection(sentiment: unknown): SignalDirection | null {
  if (typeof sentiment !== "string") return null;

  const value = sentiment.trim().toLowerCase();
  if (value === "bullish") return "bullish";
  if (value === "bearish") return "bearish";
  if (value === "neutral") return "neutral";
  return null;
}

function timestampMs(value: unknown): number | null {
  if (typeof value === "number") {
    if (!Number.isFinite(value) || value <= 0) return null;
    if (value >= 1e17) return Math.round(value / 1_000_000);
    if (value >= 1e14) return Math.round(value / 1_000);
    if (value >= 1e11) return Math.round(value);
    if (value >= 1e8) return Math.round(value * 1_000);
    return null;
  }

  if (typeof value !== "string" || !value.trim()) return null;

  const clean = value.trim();
  if (/^\d+(?:\.\d+)?$/.test(clean)) {
    return timestampMs(Number(clean));
  }

  const parsed = Date.parse(clean);
  return Number.isFinite(parsed) ? parsed : null;
}


function deriveFinnhubAnalystSignal(
  evidence: ProviderEnvelope<unknown>,
): RawSignal | null {
  if (
    evidence.source !== "Finnhub" ||
    evidence.category !== "analyst-ratings"
  ) {
    return null;
  }

  const first = rows(evidence)[0];
  if (!first) return null;

  const strongBuy = finiteNonNegative(first.strongBuy);
  const buy = finiteNonNegative(first.buy);
  const hold = finiteNonNegative(first.hold);
  const sell = finiteNonNegative(first.sell);
  const strongSell = finiteNonNegative(first.strongSell);

  const bullish = strongBuy + buy;
  const bearish = sell + strongSell;
  const total = bullish + bearish + hold;

  if (total <= 0) return null;

  let direction: SignalDirection;
  let strength: number;

  if (bullish >= bearish && bullish >= hold) {
    direction = "bullish";
    strength = bullish / total;
  } else if (bearish >= bullish && bearish >= hold) {
    direction = "bearish";
    strength = bearish / total;
  } else {
    direction = "neutral";
    strength = hold / total;
  }

  return {
    source: evidence.source,
    category: evidence.category,
    direction,
    strength,
    confidence: 1,
    timestamp: evidence.retrievedAt,
    raw: {
      method: "source-reported recommendation counts",
      evidence: evidence.data,
    },
  };
}



function alphaVantageSentimentDirection(
  label: unknown,
): SignalDirection | null {
  if (typeof label !== "string") return null;

  const value = label.trim().toLowerCase().replace(/_/g, "-");

  if (value === "bullish" || value === "somewhat-bullish") {
    return "bullish";
  }

  if (value === "bearish" || value === "somewhat-bearish") {
    return "bearish";
  }

  if (value === "neutral") return "neutral";
  return null;
}

function deriveAlphaVantageNewsSentimentSignal(
  evidence: ProviderEnvelope<unknown>,
): RawSignal | null {
  if (
    evidence.source !== "Alpha Vantage" ||
    evidence.category !== "news-sentiment"
  ) {
    return null;
  }

  let bullish = 0;
  let bearish = 0;
  let neutral = 0;

  for (const article of rows(evidence)) {
    const entries = Array.isArray(article.ticker_sentiment)
      ? article.ticker_sentiment
      : [];

    for (const entry of entries) {
      if (!entry || typeof entry !== "object" || Array.isArray(entry)) continue;

      const record = entry as Record<string, unknown>;
      const direction = alphaVantageSentimentDirection(
        record.ticker_sentiment_label,
      );
      if (!direction) continue;

      const relevance = finiteNonNegative(record.relevance_score);
      if (relevance <= 0) continue;

      if (direction === "bullish") bullish += relevance;
      if (direction === "bearish") bearish += relevance;
      if (direction === "neutral") neutral += relevance;
    }
  }

  const directional = bullish + bearish;
  const total = directional + neutral;

  if (total <= 0 || directional <= 0) return null;

  const direction: SignalDirection =
    bullish > bearish
      ? "bullish"
      : bearish > bullish
        ? "bearish"
        : "neutral";
  const strengthRaw =
    direction === "neutral"
      ? 0
      : Math.abs(bullish - bearish) / directional;
  const confidenceRaw = Math.min(1, directional / total);
  const strength = Math.round(strengthRaw * 1_000_000) / 1_000_000;
  const confidence = Math.round(confidenceRaw * 1_000_000) / 1_000_000;

  return {
    source: evidence.source,
    category: evidence.category,
    direction,
    strength,
    confidence,
    timestamp: evidence.retrievedAt,
    raw: {
      method:
        "source-reported ticker sentiment labels weighted by relevance",
      evidence: evidence.data,
    },
  };
}

function technicalDirection(signal: unknown): SignalDirection | null {
  if (typeof signal !== "string") return null;

  const value = signal.trim().toLowerCase();
  if (value === "buy" || value === "strong buy") return "bullish";
  if (value === "sell" || value === "strong sell") return "bearish";
  if (value === "neutral" || value === "hold") return "neutral";
  return null;
}

function deriveFinnhubTechnicalSignal(
  evidence: ProviderEnvelope<unknown>,
): RawSignal | null {
  if (
    evidence.source !== "Finnhub" ||
    evidence.category !== "technical-analysis"
  ) {
    return null;
  }

  const first = rows(evidence)[0];
  if (!first) return null;

  const technical =
    first.technicalAnalysis &&
    typeof first.technicalAnalysis === "object" &&
    !Array.isArray(first.technicalAnalysis)
      ? (first.technicalAnalysis as Record<string, unknown>)
      : null;
  if (!technical) return null;

  const count =
    technical.count &&
    typeof technical.count === "object" &&
    !Array.isArray(technical.count)
      ? (technical.count as Record<string, unknown>)
      : null;
  const direction = technicalDirection(technical.signal);

  if (!count || !direction) return null;

  const buy = finiteNonNegative(count.buy);
  const neutral = finiteNonNegative(count.neutral);
  const sell = finiteNonNegative(count.sell);
  const total = buy + neutral + sell;

  if (total <= 0) return null;

  const strength =
    direction === "bullish"
      ? buy / total
      : direction === "bearish"
        ? sell / total
        : neutral / total;

  return {
    source: evidence.source,
    category: evidence.category,
    direction,
    strength,
    confidence: 1,
    timestamp: evidence.retrievedAt,
    raw: {
      method: "source-reported aggregate technical signal",
      evidence: evidence.data,
    },
  };
}

function deriveFinnhubNewsSentimentSignal(
  evidence: ProviderEnvelope<unknown>,
): RawSignal | null {
  if (
    evidence.source !== "Finnhub" ||
    evidence.category !== "news-sentiment"
  ) {
    return null;
  }

  const first = rows(evidence)[0];
  if (!first) return null;

  const sentiment =
    first.sentiment &&
    typeof first.sentiment === "object" &&
    !Array.isArray(first.sentiment)
      ? (first.sentiment as Record<string, unknown>)
      : null;
  if (!sentiment) return null;

  let bullish = finiteNonNegative(sentiment.bullishPercent);
  let bearish = finiteNonNegative(sentiment.bearishPercent);

  if (Math.max(bullish, bearish) > 1) {
    bullish /= 100;
    bearish /= 100;
  }

  const total = bullish + bearish;
  if (total <= 0) return null;

  const direction: SignalDirection =
    bullish > bearish
      ? "bullish"
      : bearish > bullish
        ? "bearish"
        : "neutral";
  const strength =
    direction === "neutral" ? 0 : Math.abs(bullish - bearish) / total;
  const confidence = Math.min(1, total);

  return {
    source: evidence.source,
    category: evidence.category,
    direction,
    strength,
    confidence,
    timestamp: evidence.retrievedAt,
    raw: {
      method: "source-reported news sentiment percentages",
      evidence: evidence.data,
    },
  };
}

function deriveIntrinioFlowSignal(
  evidence: ProviderEnvelope<unknown>,
): RawSignal | null {
  if (
    evidence.source !== "Intrinio" ||
    evidence.category !== "options-flow"
  ) {
    return null;
  }

  let bullish = 0;
  let bearish = 0;
  let neutral = 0;
  let latestTimestampMs: number | null = null;

  for (const row of rows(evidence)) {
    const direction = intrinioDirection(row.sentiment);
    if (!direction) continue;

    const value = finiteNonNegative(row.total_value);
    if (value <= 0) continue;

    if (direction === "bullish") bullish += value;
    if (direction === "bearish") bearish += value;
    if (direction === "neutral") neutral += value;

    const parsedTimestamp = timestampMs(row.timestamp);
    if (
      parsedTimestamp != null &&
      (latestTimestampMs == null || parsedTimestamp > latestTimestampMs)
    ) {
      latestTimestampMs = parsedTimestamp;
    }
  }

  const directional = bullish + bearish;
  const total = directional + neutral;

  if (total <= 0 || directional <= 0) return null;

  const direction: SignalDirection =
    bullish > bearish
      ? "bullish"
      : bearish > bullish
        ? "bearish"
        : "neutral";

  const strength =
    direction === "neutral"
      ? 0
      : Math.abs(bullish - bearish) / directional;
  const confidence = directional / total;

  return {
    source: evidence.source,
    category: evidence.category,
    direction,
    strength,
    confidence,
    timestamp:
      latestTimestampMs == null
        ? evidence.retrievedAt
        : new Date(latestTimestampMs).toISOString(),
    raw: {
      method: "source-reported sentiment weighted by total_value",
      evidence: evidence.data,
    },
  };
}


function deriveBenzingaAnalystSignal(
  evidence: ProviderEnvelope<unknown>,
): RawSignal | null {
  if (
    evidence.source !== "Benzinga" ||
    evidence.category !== "analyst-ratings"
  ) {
    return null;
  }

  const first = rows(evidence)[0];
  if (!first) return null;

  const aggregate =
    first.aggregate_ratings &&
    typeof first.aggregate_ratings === "object" &&
    !Array.isArray(first.aggregate_ratings)
      ? (first.aggregate_ratings as Record<string, unknown>)
      : null;

  const direction = analystDirection(first.consensus_rating);
  if (!aggregate || !direction) return null;

  const strongBuy = finiteNonNegative(aggregate.strong_buy);
  const buy = finiteNonNegative(aggregate.buy);
  const hold = finiteNonNegative(aggregate.hold);
  const sell = finiteNonNegative(aggregate.sell);
  const strongSell = finiteNonNegative(aggregate.strong_sell);
  const total = strongBuy + buy + hold + sell + strongSell;

  if (total <= 0) return null;

  let strength: number;

  if (direction === "bullish") {
    strength = (strongBuy + buy) / total;
  } else if (direction === "bearish") {
    strength = (sell + strongSell) / total;
  } else {
    strength = hold / total;
  }

  const updatedAt = timestampMs(first.updated_at);

  return {
    source: evidence.source,
    category: evidence.category,
    direction,
    strength,
    confidence: 1,
    timestamp:
      updatedAt == null
        ? evidence.retrievedAt
        : new Date(updatedAt).toISOString(),
    raw: {
      method: "source-reported analyst consensus",
      evidence: evidence.data,
    },
  };
}

function deriveBenzingaFlowSignal(
  evidence: ProviderEnvelope<unknown>,
): RawSignal | null {
  if (
    evidence.source !== "Benzinga" ||
    evidence.category !== "options-flow"
  ) {
    return null;
  }

  let bullish = 0;
  let bearish = 0;
  let neutral = 0;
  let latestTimestampMs: number | null = null;

  for (const row of rows(evidence)) {
    const direction = intrinioDirection(row.sentiment);
    if (!direction) continue;

    const value = finiteNonNegative(row.cost_basis);
    if (value <= 0) continue;

    if (direction === "bullish") bullish += value;
    if (direction === "bearish") bearish += value;
    if (direction === "neutral") neutral += value;

    const parsedTimestamp = timestampMs(row.updated);
    if (
      parsedTimestamp != null &&
      (latestTimestampMs == null || parsedTimestamp > latestTimestampMs)
    ) {
      latestTimestampMs = parsedTimestamp;
    }
  }

  const directional = bullish + bearish;
  const total = directional + neutral;

  if (total <= 0 || directional <= 0) return null;

  const direction: SignalDirection =
    bullish > bearish
      ? "bullish"
      : bearish > bullish
        ? "bearish"
        : "neutral";

  const strength =
    direction === "neutral"
      ? 0
      : Math.abs(bullish - bearish) / directional;
  const confidence = directional / total;

  return {
    source: evidence.source,
    category: evidence.category,
    direction,
    strength,
    confidence,
    timestamp:
      latestTimestampMs == null
        ? evidence.retrievedAt
        : new Date(latestTimestampMs).toISOString(),
    raw: {
      method: "source-reported sentiment weighted by cost_basis",
      evidence: evidence.data,
    },
  };
}

export function deriveSignalsFromEvidence(
  evidence: ProviderEnvelope<unknown>[],
): RawSignal[] {
  const signals: RawSignal[] = [];

  for (const item of evidence) {
    const finnhubAnalyst = deriveFinnhubAnalystSignal(item);
    if (finnhubAnalyst) {
      signals.push(finnhubAnalyst);
      continue;
    }

    const alphaVantageNews =
      deriveAlphaVantageNewsSentimentSignal(item);
    if (alphaVantageNews) {
      signals.push(alphaVantageNews);
      continue;
    }

    const finnhubTechnical = deriveFinnhubTechnicalSignal(item);
    if (finnhubTechnical) {
      signals.push(finnhubTechnical);
      continue;
    }

    const finnhubNewsSentiment = deriveFinnhubNewsSentimentSignal(item);
    if (finnhubNewsSentiment) {
      signals.push(finnhubNewsSentiment);
      continue;
    }

    const fmpAnalyst = deriveFmpAnalystSignal(item);
    if (fmpAnalyst) {
      signals.push(fmpAnalyst);
      continue;
    }

    const benzingaAnalyst = deriveBenzingaAnalystSignal(item);
    if (benzingaAnalyst) {
      signals.push(benzingaAnalyst);
      continue;
    }

    const intrinioFlow = deriveIntrinioFlowSignal(item);
    if (intrinioFlow) {
      signals.push(intrinioFlow);
      continue;
    }

    const benzingaFlow = deriveBenzingaFlowSignal(item);
    if (benzingaFlow) {
      signals.push(benzingaFlow);
    }
  }

  return signals;
}

export function analyzeEvidence(
  evidence: ProviderEnvelope<unknown>[],
  now: Date = new Date(),
): EvidenceAnalysis {
  const partition = partitionDecisionEvidence(evidence, now);
  const signals = deriveSignalsFromEvidence(partition.eligible);
  const synthesis = synthesizeSignals(signals);

  return {
    decisionEvidence: partition.eligible,
    rejectedRealtime: partition.rejected,
    freshness: partition.freshness,
    signals,
    synthesis,
  };
}
