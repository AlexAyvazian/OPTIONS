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

export type RsiCondition =
  | "overbought"
  | "oversold"
  | "neutral"
  | "unavailable";

export interface RsiAnalysis {
  source: string | null;
  value: number | null;
  timestamp: string | null;
  condition: RsiCondition;
  oversoldThreshold: number;
  overboughtThreshold: number;
}

export interface TechnicalDerivedAnalysis {
  rsi: RsiAnalysis;
}

export type EarningsRisk =
  | "imminent"
  | "near"
  | "clear"
  | "unavailable";

export interface EarningsCatalystAnalysis {
  source: string | null;
  date: string | null;
  time: string | null;
  daysUntil: number | null;
  risk: EarningsRisk;
  confirmed: boolean | null;
}

export interface GuidanceCatalystAnalysis {
  source: string | null;
  latestDate: string | null;
  recordCount: number;
}

export interface CatalystDerivedAnalysis {
  earnings: EarningsCatalystAnalysis;
  guidance: GuidanceCatalystAnalysis;
}

export interface DerivedMarketAnalysis {
  livePrice: LivePriceAnalysis;
  priceTarget: PriceTargetAnalysis;
  technical: TechnicalDerivedAnalysis;
  catalysts: CatalystDerivedAnalysis;
}

export interface DerivedMarketAnalysisOptions {
  liveAgreementThresholdPct?: number;
  priceTargetDirectionThresholdPct?: number;
  rsiOversoldThreshold?: number;
  rsiOverboughtThreshold?: number;
  now?: Date;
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


function latestAlphaVantageRsi(
  evidence: ProviderEnvelope<unknown>[],
  oversoldThreshold: number,
  overboughtThreshold: number,
): RsiAnalysis {
  const unavailable: RsiAnalysis = {
    source: null,
    value: null,
    timestamp: null,
    condition: "unavailable",
    oversoldThreshold,
    overboughtThreshold,
  };

  for (const item of evidence) {
    if (
      item.source !== "Alpha Vantage" ||
      item.category !== "technical-indicator"
    ) {
      continue;
    }

    const candidates = asRows(item)
      .map((row) => {
        const value =
          typeof row.rsi === "number"
            ? row.rsi
            : typeof row.rsi === "string"
              ? Number(row.rsi)
              : NaN;
        const timestamp =
          typeof row.timestamp === "string" ? row.timestamp : null;
        const parsed = timestamp == null ? NaN : Date.parse(timestamp);

        if (
          !Number.isFinite(value) ||
          value < 0 ||
          value > 100 ||
          !Number.isFinite(parsed)
        ) {
          return null;
        }

        return { value, timestamp, parsed };
      })
      .filter(
        (
          row,
        ): row is { value: number; timestamp: string; parsed: number } =>
          row != null,
      )
      .sort((a, b) => b.parsed - a.parsed);

    const latest = candidates[0];
    if (!latest) continue;

    const condition: RsiCondition =
      latest.value >= overboughtThreshold
        ? "overbought"
        : latest.value <= oversoldThreshold
          ? "oversold"
          : "neutral";

    return {
      source: item.source,
      value: latest.value,
      timestamp: latest.timestamp,
      condition,
      oversoldThreshold,
      overboughtThreshold,
    };
  }

  return unavailable;
}


function startOfUtcDay(value: Date): number {
  return Date.UTC(
    value.getUTCFullYear(),
    value.getUTCMonth(),
    value.getUTCDate(),
  );
}

function parseCalendarDate(value: unknown): number | null {
  if (typeof value !== "string") return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return null;

  const timestamp = Date.UTC(
    Number(match[1]),
    Number(match[2]) - 1,
    Number(match[3]),
  );
  return Number.isFinite(timestamp) ? timestamp : null;
}

function confirmedValue(value: unknown): boolean | null {
  if (value === true || value === 1 || value === "1") return true;
  if (value === false || value === 0 || value === "0") return false;
  return null;
}

function deriveCatalysts(
  evidence: ProviderEnvelope<unknown>[],
  now: Date,
): CatalystDerivedAnalysis {
  const today = startOfUtcDay(now);
  const earningsCandidates: Array<{
    source: string;
    date: string;
    dateMs: number;
    time: string | null;
    confirmed: boolean | null;
  }> = [];

  let guidanceSource: string | null = null;
  let latestGuidanceDate: string | null = null;
  let latestGuidanceMs = -Infinity;
  let guidanceRecordCount = 0;

  for (const item of evidence) {
    if (
      item.source === "Benzinga" &&
      item.category === "earnings-catalyst"
    ) {
      for (const row of asRows(item)) {
        const dateMs = parseCalendarDate(row.date);
        if (dateMs == null || dateMs < today) continue;

        earningsCandidates.push({
          source: item.source,
          date: String(row.date),
          dateMs,
          time:
            typeof row.time === "string" && row.time.trim()
              ? row.time.trim()
              : null,
          confirmed: confirmedValue(row.date_confirmed),
        });
      }
    }

    if (
      item.source === "Benzinga" &&
      item.category === "guidance-catalyst"
    ) {
      const guidanceRows = asRows(item);
      guidanceRecordCount += guidanceRows.length;

      for (const row of guidanceRows) {
        const dateMs = parseCalendarDate(row.date);
        if (dateMs == null || dateMs <= latestGuidanceMs) continue;

        latestGuidanceMs = dateMs;
        latestGuidanceDate = String(row.date);
        guidanceSource = item.source;
      }
    }
  }

  earningsCandidates.sort((a, b) => a.dateMs - b.dateMs);
  const nextEarnings = earningsCandidates[0];

  let earnings: EarningsCatalystAnalysis;

  if (!nextEarnings) {
    earnings = {
      source: null,
      date: null,
      time: null,
      daysUntil: null,
      risk: "unavailable",
      confirmed: null,
    };
  } else {
    const daysUntil = Math.round(
      (nextEarnings.dateMs - today) / (24 * 60 * 60 * 1000),
    );
    const risk: EarningsRisk =
      daysUntil <= 7
        ? "imminent"
        : daysUntil <= 30
          ? "near"
          : "clear";

    earnings = {
      source: nextEarnings.source,
      date: nextEarnings.date,
      time: nextEarnings.time,
      daysUntil,
      risk,
      confirmed: nextEarnings.confirmed,
    };
  }

  return {
    earnings,
    guidance: {
      source: guidanceSource,
      latestDate: latestGuidanceDate,
      recordCount: guidanceRecordCount,
    },
  };
}

export function deriveMarketAnalysis(
  evidence: ProviderEnvelope<unknown>[],
  options: DerivedMarketAnalysisOptions = {},
): DerivedMarketAnalysis {
  const liveAgreementThresholdPct =
    options.liveAgreementThresholdPct ?? 0.25;
  const priceTargetDirectionThresholdPct =
    options.priceTargetDirectionThresholdPct ?? 5;
  const rsiOversoldThreshold = options.rsiOversoldThreshold ?? 30;
  const rsiOverboughtThreshold = options.rsiOverboughtThreshold ?? 70;
  const now = options.now ?? new Date();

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

  const rsi = latestAlphaVantageRsi(
    evidence,
    rsiOversoldThreshold,
    rsiOverboughtThreshold,
  );
  const catalysts = deriveCatalysts(evidence, now);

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
    technical: {
      rsi,
    },
    catalysts,
  };
}
