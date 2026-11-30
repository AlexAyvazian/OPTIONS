export type SignalDirection = "bullish" | "bearish" | "neutral";

export interface RawSignal {
  source: string;
  category: string;
  direction: SignalDirection;
  strength: number;
  confidence: number;
  timestamp: string;
  raw: unknown;
}

export interface SynthesisResult {
  rawSignals: RawSignal[];
  sources: string[];
  bullishScore: number;
  bearishScore: number;
  netBias: number;
  confidence: number;
  conflict: boolean;
  bias: "bullish" | "bearish" | "mixed" | "neutral";
}
