import type { RawSignal, SynthesisResult } from "./types.js";

const assertUnitInterval = (name: string, value: number): void => {
  if (!Number.isFinite(value) || value < 0 || value > 1) {
    throw new RangeError(`${name} must be a finite number between 0 and 1`);
  }
};

const round = (value: number): number => Math.round(value);

export function synthesizeSignals(signals: RawSignal[]): SynthesisResult {
  for (const signal of signals) {
    assertUnitInterval("strength", signal.strength);
    assertUnitInterval("confidence", signal.confidence);
  }

  const sources = [...new Set(signals.map((signal) => signal.source))];

  let bullishWeight = 0;
  let bearishWeight = 0;
  let confidenceWeight = 0;
  let confidenceWeightedTotal = 0;

  for (const signal of signals) {
    if (signal.direction === "neutral") continue;

    const directionalWeight = signal.strength * signal.confidence;

    if (signal.direction === "bullish") {
      bullishWeight += directionalWeight;
    } else {
      bearishWeight += directionalWeight;
    }

    confidenceWeight += signal.strength;
    confidenceWeightedTotal += signal.confidence * signal.strength;
  }

  const directionalTotal = bullishWeight + bearishWeight;

  if (directionalTotal === 0) {
    return {
      rawSignals: signals,
      sources,
      bullishScore: 0,
      bearishScore: 0,
      netBias: 0,
      confidence: 0,
      conflict: false,
      bias: "neutral",
    };
  }

  const bullishScore = round((bullishWeight / directionalTotal) * 100);
  const bearishScore = 100 - bullishScore;
  const netBias = bullishScore - bearishScore;
  const conflict = bullishWeight > 0 && bearishWeight > 0;

  const averageSourceConfidence =
    confidenceWeight === 0 ? 0 : confidenceWeightedTotal / confidenceWeight;
  const directionalAgreement =
    Math.max(bullishWeight, bearishWeight) / directionalTotal;
  const confidence = round(averageSourceConfidence * directionalAgreement * 100);

  let bias: SynthesisResult["bias"];

  if (conflict && Math.abs(netBias) < 25) {
    bias = "mixed";
  } else if (netBias >= 25) {
    bias = "bullish";
  } else if (netBias <= -25) {
    bias = "bearish";
  } else {
    bias = "mixed";
  }

  return {
    rawSignals: signals,
    sources,
    bullishScore,
    bearishScore,
    netBias,
    confidence,
    conflict,
    bias,
  };
}
