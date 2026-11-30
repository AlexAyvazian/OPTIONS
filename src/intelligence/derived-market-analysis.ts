import type { ProviderEnvelope } from "../providers/types.js";

export interface LivePricePoint {
  source: string;
  price: number;
  field: string;
}

export type LivePriceAgreement =
  | "aligned"
  | "divergent"
  | "single-source"
  | "unavailable";

export interface LivePriceAnalysis {
  points: LivePricePoint[];
  referencePrice: number | null;
  sourceCount: number;
  maxDeviationPct: number | null;
  agreement: LivePriceAgreement;
  thresholdPct: number;
}

export interface PriceTargetPoint {
  source: string;
  target: number;
  field: string;
}

export type DerivedDirection =
  | "bullish"
  | "bearish"
  | "neutral"
  | "unavailable";

export interface PriceTargetAnalysis {
  points: PriceTargetPoint[];
  medianTarget: number | null;
  referencePrice: number | null;
  upsidePct: number | null;
  direction: DerivedDirection;
  thresholdPct: number;
  sourceCount: number;
}

export interface DerivedMarketAnalysis {
  livePrice: LivePriceAnalysis;
  priceTarget: PriceTargetAnalysis;
}

export interface DerivedMarketAnalysisOptions {
  liveAgreementThresholdPct?: number;
  priceTargetDirectionThresholdPct?: number;
}

function asRows(
  evidence: ProviderEnvelope<unknown>,
): Record<string, unknown>[] {
  if (!Array.isArray(evidence.data)) return [];

  return evidence.data.filter(
    (item): item is Record<string, unknown> =>
      Boolean(item) && typeof item === "object" && !Array.isArray(item),
  );
}

function finitePositive(value: unknown): number | null {
  const numeric =
    typeof value === "number"
      ? value
      : typeof value === "string" && value.trim()
        ? Number(value)
        : NaN;

  return Number.isFinite(numeric) && numeric > 0 ? numeric : null;
}

function nestedNumber(
  row: Record<string, unknown>,
  parent: string,
  child: string,
): number | null {
  const container = row[parent];
  if (!container || typeof container !== "object" || Array.isArray(container)) {
    return null;
  }

  return finitePositive((container as Record<string, unknown>)[child]);
}

function median(values: number[]): number | null {
  if (values.length === 0) return null;

  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);

  if (sorted.length % 2 === 1) return sorted[middle];

  return (sorted[middle - 1] + sorted[middle]) / 2;
}

function round(value: number, places = 6): number {
  const factor = 10 ** places;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

function livePricePoint(
  evidence: ProviderEnvelope<unknown>,
): LivePricePoint | null {
  if (evidence.category !== "live-market") return null;

  const row = asRows(evidence)[0];
  if (!row) return null;

  if (evidence.source === "Tradier") {
    const price = finitePositive(row.last);
    return price == null
      ? null
      : { source: evidence.source, price, field: "last" };
  }

  if (evidence.source === "Alpaca") {
    const price = nestedNumber(row, "latestTrade", "p");
    return price == null
      ? null
      : { source: evidence.source, price, field: "latestTrade.p" };
  }

  if (evidence.source === "Massive") {
    const price = nestedNumber(row, "lastTrade", "p");
    return price == null
      ? null
      : { source: evidence.source, price, field: "lastTrade.p" };
  }

  if (evidence.source === "Finnhub") {
    const price = finitePositive(row.c);
    return price == null
      ? null
      : { source: evidence.source, price, field: "c" };
  }

  return null;
}

function firstPositiveField(
  row: Record<string, unknown>,
  fields: string[],
): { value: number; field: string } | null {
  for (const field of fields) {
    const value = finitePositive(row[field]);
    if (value != null) return { value, field };
  }
  return null;
}

function priceTargetPoint(
  evidence: ProviderEnvelope<unknown>,
): PriceTargetPoint | null {
  const row = asRows(evidence)[0];
  if (!row) return null;

  if (
    evidence.source === "Financial Modeling Prep" &&
    evidence.category === "price-targets"
  ) {
    const target = firstPositiveField(row, [
      "targetConsensus",
      "targetMedian",
      "targetMean",
    ]);
    return target
      ? {
          source: evidence.source,
          target: target.value,
          field: target.field,
        }
      : null;
  }

  if (
    evidence.source === "Finnhub" &&
    evidence.category === "price-targets"
  ) {
    const target = firstPositiveField(row, ["targetMean", "targetMedian"]);
    return target
      ? {
          source: evidence.source,
          target: target.value,
          field: target.field,
        }
      : null;
  }

  if (
    evidence.source === "Benzinga" &&
    evidence.category === "analyst-ratings"
  ) {
    const value = finitePositive(row.consensus_price_target);
    return value == null
      ? null
      : {
          source: evidence.source,
          target: value,
          field: "consensus_price_target",
        };
  }

  return null;
}

export function deriveMarketAnalysis(
  evidence: ProviderEnvelope<unknown>[],
  options: DerivedMarketAnalysisOptions = {},
): DerivedMarketAnalysis {
  const liveAgreementThresholdPct =
    options.liveAgreementThresholdPct ?? 0.25;
  const priceTargetDirectionThresholdPct =
    options.priceTargetDirectionThresholdPct ?? 5;

  const livePoints = evidence
    .map(livePricePoint)
    .filter((point): point is LivePricePoint => point != null);

  const referencePrice = median(livePoints.map((point) => point.price));

  let maxDeviationPct: number | null = null;
  let agreement: LivePriceAgreement = "unavailable";

  if (referencePrice != null) {
    maxDeviationPct =
      livePoints.length === 0
        ? null
        : round(
            Math.max(
              ...livePoints.map(
                (point) =>
                  (Math.abs(point.price - referencePrice) / referencePrice) *
                  100,
              ),
            ),
          );

    if (livePoints.length === 1) {
      agreement = "single-source";
    } else {
      agreement =
        (maxDeviationPct ?? Infinity) <= liveAgreementThresholdPct
          ? "aligned"
          : "divergent";
    }
  }

  const targetPoints = evidence
    .map(priceTargetPoint)
    .filter((point): point is PriceTargetPoint => point != null);
  const medianTarget = median(targetPoints.map((point) => point.target));

  let upsidePct: number | null = null;
  let direction: DerivedDirection = "unavailable";

  if (referencePrice != null && medianTarget != null) {
    upsidePct = round(((medianTarget / referencePrice) - 1) * 100);

    if (upsidePct >= priceTargetDirectionThresholdPct) {
      direction = "bullish";
    } else if (upsidePct <= -priceTargetDirectionThresholdPct) {
      direction = "bearish";
    } else {
      direction = "neutral";
    }
  }

  return {
    livePrice: {
      points: livePoints,
      referencePrice,
      sourceCount: livePoints.length,
      maxDeviationPct,
      agreement,
      thresholdPct: liveAgreementThresholdPct,
    },
    priceTarget: {
      points: targetPoints,
      medianTarget,
      referencePrice,
      upsidePct,
      direction,
      thresholdPct: priceTargetDirectionThresholdPct,
      sourceCount: targetPoints.length,
    },
  };
}
