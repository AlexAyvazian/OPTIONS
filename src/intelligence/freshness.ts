import type {
  ProviderCategory,
  ProviderEnvelope,
} from "../providers/types.js";

export type FreshnessStatus =
  | "fresh"
  | "stale"
  | "unknown"
  | "future"
  | "not-applicable";

export interface EvidenceFreshness {
  source: string;
  category: ProviderCategory;
  status: FreshnessStatus;
  observedAt: string | null;
  ageMs: number | null;
  maxAgeMs: number | null;
}

export interface FreshnessThresholds {
  "live-market": number;
  "market-bars": number;
  "options-chain": number;
  "options-flow": number;
  "technical-indicator": number;
}

export interface FreshnessOptions {
  thresholds?: Partial<FreshnessThresholds>;
  maxFutureSkewMs?: number;
}

export interface RejectedDecisionEvidence {
  evidence: ProviderEnvelope<unknown>;
  freshness: EvidenceFreshness;
}

export interface DecisionEvidencePartition {
  eligible: ProviderEnvelope<unknown>[];
  rejected: RejectedDecisionEvidence[];
  freshness: EvidenceFreshness[];
}

const DEFAULT_THRESHOLDS: FreshnessThresholds = {
  "live-market": 30_000,
  "market-bars": 600_000,
  "options-chain": 60_000,
  "options-flow": 120_000,
  "technical-indicator": 600_000,
};

const REALTIME_CATEGORIES = new Set<ProviderCategory>([
  "live-market",
  "market-bars",
  "options-chain",
  "options-flow",
  "technical-indicator",
]);

const SOURCE_TIMESTAMP_KEYS: Record<string, Set<string>> = {
  Alpaca: new Set(["t"]),
  Massive: new Set([
    "updated",
    "t",
    "sip_timestamp",
    "participant_timestamp",
  ]),
  Tradier: new Set([
    "trade_date",
    "bid_date",
    "ask_date",
    "updated_at",
  ]),
  "MarketData.app": new Set(["updated"]),
  Intrinio: new Set(["timestamp"]),
  Benzinga: new Set(["updated"]),
  Finnhub: new Set(["t"]),
  "Twelve Data": new Set(["timestamp"]),
  "Alpha Vantage": new Set(["timestamp"]),
  "Unusual Whales": new Set([
    "created_at",
    "start_time",
    "end_time",
    "tape_time",
  ]),
};

function numericEpochToMs(value: number): number | null {
  if (!Number.isFinite(value) || value <= 0) return null;

  const magnitude = Math.abs(value);

  if (magnitude >= 1e17) {
    return Math.round(value / 1_000_000);
  }

  if (magnitude >= 1e14) {
    return Math.round(value / 1_000);
  }

  if (magnitude >= 1e11) {
    return Math.round(value);
  }

  if (magnitude >= 1e8) {
    return Math.round(value * 1_000);
  }

  return null;
}

function timestampToMs(value: unknown): number | null {
  if (typeof value === "number") {
    return numericEpochToMs(value);
  }

  if (typeof value !== "string") return null;

  const clean = value.trim();
  if (!clean) return null;

  if (/^\d+(?:\.\d+)?$/.test(clean)) {
    return numericEpochToMs(Number(clean));
  }

  const parsed = Date.parse(clean);
  return Number.isFinite(parsed) ? parsed : null;
}

function collectTimestampCandidates(
  value: unknown,
  allowedKeys: Set<string>,
  candidates: number[],
  seen: Set<object>,
): void {
  if (value == null) return;

  if (Array.isArray(value)) {
    for (const item of value) {
      collectTimestampCandidates(item, allowedKeys, candidates, seen);
    }
    return;
  }

  if (typeof value !== "object") return;

  const objectValue = value as Record<string, unknown>;
  if (seen.has(objectValue)) return;
  seen.add(objectValue);

  for (const [key, child] of Object.entries(objectValue)) {
    if (allowedKeys.has(key)) {
      const parsed = timestampToMs(child);
      if (parsed != null) candidates.push(parsed);
    }

    if (child && typeof child === "object") {
      collectTimestampCandidates(child, allowedKeys, candidates, seen);
    }
  }
}

function latestObservedTimestamp(
  evidence: ProviderEnvelope<unknown>,
): number | null {
  const allowedKeys = SOURCE_TIMESTAMP_KEYS[evidence.source];
  if (!allowedKeys) return null;

  const candidates: number[] = [];
  const seen = new Set<object>();

  collectTimestampCandidates(evidence.data, allowedKeys, candidates, seen);

  if (candidates.length === 0) {
    collectTimestampCandidates(evidence.raw, allowedKeys, candidates, seen);
  }

  return candidates.length === 0 ? null : Math.max(...candidates);
}

function thresholdFor(
  category: ProviderCategory,
  options: FreshnessOptions,
): number | null {
  if (!REALTIME_CATEGORIES.has(category)) return null;

  const thresholds = {
    ...DEFAULT_THRESHOLDS,
    ...options.thresholds,
  };

  return thresholds[category as keyof FreshnessThresholds];
}

export function assessEvidenceFreshness(
  evidence: ProviderEnvelope<unknown>,
  now: Date = new Date(),
  options: FreshnessOptions = {},
): EvidenceFreshness {
  const maxAgeMs = thresholdFor(evidence.category, options);

  if (maxAgeMs == null) {
    return {
      source: evidence.source,
      category: evidence.category,
      status: "not-applicable",
      observedAt: null,
      ageMs: null,
      maxAgeMs: null,
    };
  }

  const observedMs = latestObservedTimestamp(evidence);

  if (observedMs == null) {
    return {
      source: evidence.source,
      category: evidence.category,
      status: "unknown",
      observedAt: null,
      ageMs: null,
      maxAgeMs,
    };
  }

  const nowMs = now.getTime();
  const ageMs = nowMs - observedMs;
  const maxFutureSkewMs = options.maxFutureSkewMs ?? 10_000;

  let status: FreshnessStatus;

  if (ageMs < -maxFutureSkewMs) {
    status = "future";
  } else if (ageMs <= maxAgeMs) {
    status = "fresh";
  } else {
    status = "stale";
  }

  return {
    source: evidence.source,
    category: evidence.category,
    status,
    observedAt: new Date(observedMs).toISOString(),
    ageMs,
    maxAgeMs,
  };
}

export function partitionDecisionEvidence(
  evidence: ProviderEnvelope<unknown>[],
  now: Date = new Date(),
  options: FreshnessOptions = {},
): DecisionEvidencePartition {
  const eligible: ProviderEnvelope<unknown>[] = [];
  const rejected: RejectedDecisionEvidence[] = [];
  const freshness: EvidenceFreshness[] = [];

  for (const item of evidence) {
    const assessment = assessEvidenceFreshness(item, now, options);
    freshness.push(assessment);

    if (
      assessment.status === "fresh" ||
      assessment.status === "not-applicable"
    ) {
      eligible.push(item);
    } else {
      rejected.push({
        evidence: item,
        freshness: assessment,
      });
    }
  }

  return { eligible, rejected, freshness };
}
