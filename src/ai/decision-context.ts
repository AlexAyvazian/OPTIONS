import type { EvidenceAnalysis } from "../intelligence/evidence-analysis.js";
import type { DerivedMarketAnalysis } from "../intelligence/derived-market-analysis.js";
import type { DerivedOptionsAnalysis } from "../intelligence/derived-options-analysis.js";
import type { OwnershipActivityAnalysis } from "../intelligence/derived-ownership-activity.js";
import type {
  EvidenceFailure,
} from "../intelligence/evidence-snapshot.js";
import type { ProviderEnvelope } from "../providers/types.js";
import type { AiDecisionContext } from "./openai-decision.js";

export interface BuildAiDecisionContextInput {
  symbol: string;
  generatedAt: string;
  evidence: ProviderEnvelope<unknown>[];
  analysis: EvidenceAnalysis;
  derived: DerivedMarketAnalysis | Record<string, unknown>;
  options: DerivedOptionsAnalysis | Record<string, unknown>;
  ownership: OwnershipActivityAnalysis | Record<string, unknown>;
  failures: EvidenceFailure[];
}

const OMIT_EVIDENCE_CATEGORIES = new Set(["options-chain"]);
const MAX_ARRAY_RECORDS = 20;
const MAX_OBJECT_JSON_CHARS = 8000;

function boundedData(data: unknown): unknown {
  if (Array.isArray(data)) {
    return data.slice(0, MAX_ARRAY_RECORDS);
  }

  if (!data || typeof data !== "object") return data;

  let serialized: string;
  try {
    serialized = JSON.stringify(data);
  } catch {
    return { truncated: true, preview: "[unserializable object]" };
  }

  if (serialized.length <= MAX_OBJECT_JSON_CHARS) return data;

  return {
    truncated: true,
    preview: serialized.slice(0, MAX_OBJECT_JSON_CHARS),
  };
}

export function buildAiDecisionContext(
  input: BuildAiDecisionContextInput,
): AiDecisionContext {
  return {
    symbol: input.symbol.trim().toUpperCase(),
    generatedAt: input.generatedAt,
    synthesis: {
      bullishScore: input.analysis.synthesis.bullishScore,
      bearishScore: input.analysis.synthesis.bearishScore,
      netBias: input.analysis.synthesis.netBias,
      confidence: input.analysis.synthesis.confidence,
      conflict: input.analysis.synthesis.conflict,
      bias: input.analysis.synthesis.bias,
      sources: [...input.analysis.synthesis.sources],
    },
    signals: input.analysis.signals.map((signal) => ({
      source: signal.source,
      category: signal.category,
      direction: signal.direction,
      strength: signal.strength,
      confidence: signal.confidence,
      timestamp: signal.timestamp,
    })),
    derived: input.derived,
    options: input.options,
    ownership: input.ownership,
    rejectedRealtime: input.analysis.rejectedRealtime.map((item) => ({
      source: item.evidence.source,
      category: item.evidence.category,
      status: item.freshness.status,
    })),
    failures: input.failures.map((failure) => ({
      source: failure.source,
      operation: failure.operation,
      ...(failure.status == null ? {} : { status: failure.status }),
    })),
    evidence: input.evidence
      .filter(
        (item) => !OMIT_EVIDENCE_CATEGORIES.has(item.category),
      )
      .map((item) => ({
        source: item.source,
        category: item.category,
        retrievedAt: item.retrievedAt,
        data: boundedData(item.data),
      })),
  };
}
