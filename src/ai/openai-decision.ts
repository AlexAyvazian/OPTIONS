import type { FetchLike } from "../providers/types.js";

export type AiDecisionStance =
  | "bullish"
  | "bearish"
  | "mixed"
  | "neutral"
  | "wait";

export type AiDecisionAction =
  | "wait"
  | "watch"
  | "consider_bullish_setup"
  | "consider_bearish_setup"
  | "avoid_new_position";

export interface AiDecisionEvidenceRef {
  source: string;
  category: string;
}

export interface AiDecision {
  summary: string;
  stance: AiDecisionStance;
  confidence: number;
  action: AiDecisionAction;
  timeHorizon: string;
  keyReasons: string[];
  risks: string[];
  conflicts: string[];
  entryConditions: string[];
  invalidationConditions: string[];
  evidenceUsed: AiDecisionEvidenceRef[];
}

export interface AiDecisionContext {
  symbol: string;
  generatedAt: string;
  synthesis: {
    bullishScore: number;
    bearishScore: number;
    netBias: number;
    confidence: number;
    conflict: boolean;
    bias: string;
    sources: string[];
  };
  signals: Array<{
    source: string;
    category: string;
    direction: string;
    strength: number;
    confidence: number;
    timestamp: string;
  }>;
  derived: unknown;
  options: unknown;
  ownership: unknown;
  rejectedRealtime: Array<{
    source: string;
    category: string;
    status: string;
  }>;
  failures: Array<{
    source: string;
    operation: string;
    status?: number;
  }>;
  evidence: Array<{
    source: string;
    category: string;
    retrievedAt: string;
    data: unknown;
  }>;
}

export interface OpenAiDecisionResult {
  responseId: string | null;
  model: string;
  decision: AiDecision;
}

export interface OpenAiDecisionClient {
  analyze(context: AiDecisionContext): Promise<OpenAiDecisionResult>;
}

export interface OpenAiDecisionClientOptions {
  apiKey: string;
  model?: string;
  fetchImpl?: FetchLike;
  baseUrl?: string;
}

const DEFAULT_MODEL = "gpt-6.2-sol";
const DEFAULT_BASE_URL = "https://api.openai.com/v1/responses";

const INSTRUCTIONS = `You are OptionGuard's final decision-explanation layer.

You receive pre-collected financial evidence and deterministic calculations. Do not invent prices, news, analyst views, provider statements, catalysts, options metrics, or events. Never claim that a provider said something unless the supplied source signal or evidence says it. Rejected realtime evidence is not decision-eligible and must not be used as current market evidence.

Keep provider-reported signals distinct from OptionGuard-derived calculations. Insider and congressional activity is descriptive evidence, not automatically bullish or bearish. Put/call ratios and RSI conditions are derived context, not vendor recommendations.

Your job is to synthesize the supplied evidence into a concise decision-support view. Surface conflicts and missing data. Prefer WAIT or WATCH when evidence is conflicting, freshness is weak, event risk is imminent, or entry quality is poor.

Return only JSON with exactly these fields:
summary, stance, confidence, action, timeHorizon, keyReasons, risks, conflicts, entryConditions, invalidationConditions, evidenceUsed.

stance must be one of: bullish, bearish, mixed, neutral, wait.
action must be one of: wait, watch, consider_bullish_setup, consider_bearish_setup, avoid_new_position.
confidence must be a number from 0 to 100.
keyReasons, risks, conflicts, entryConditions, invalidationConditions must be arrays of concise strings.
evidenceUsed must be an array of objects with source and category strings that refer only to supplied evidence/signals.
Do not include markdown or text outside the JSON object.`;

function required(name: string, value: string): string {
  const clean = value.trim();
  if (!clean) throw new Error(`${name} is required`);
  return clean;
}

function extractOutputText(raw: unknown): string | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const response = raw as Record<string, unknown>;
  const output = response.output;
  if (!Array.isArray(output)) return null;

  for (const item of output) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const content = (item as Record<string, unknown>).content;
    if (!Array.isArray(content)) continue;

    for (const part of content) {
      if (!part || typeof part !== "object" || Array.isArray(part)) continue;
      const record = part as Record<string, unknown>;
      if (
        record.type === "output_text" &&
        typeof record.text === "string" &&
        record.text.trim()
      ) {
        return record.text.trim();
      }
    }
  }

  return null;
}

function stringArray(value: unknown): string[] | null {
  if (!Array.isArray(value)) return null;
  const result: string[] = [];

  for (const item of value) {
    if (typeof item !== "string" || !item.trim()) return null;
    result.push(item.trim());
  }

  return result;
}

function evidenceRefs(value: unknown): AiDecisionEvidenceRef[] | null {
  if (!Array.isArray(value)) return null;
  const result: AiDecisionEvidenceRef[] = [];

  for (const item of value) {
    if (!item || typeof item !== "object" || Array.isArray(item)) return null;
    const record = item as Record<string, unknown>;
    if (
      typeof record.source !== "string" ||
      !record.source.trim() ||
      typeof record.category !== "string" ||
      !record.category.trim()
    ) {
      return null;
    }

    result.push({
      source: record.source.trim(),
      category: record.category.trim(),
    });
  }

  return result;
}

function validateDecision(value: unknown): AiDecision {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("OpenAI output does not satisfy the decision contract");
  }

  const record = value as Record<string, unknown>;
  const stances = new Set<AiDecisionStance>([
    "bullish",
    "bearish",
    "mixed",
    "neutral",
    "wait",
  ]);
  const actions = new Set<AiDecisionAction>([
    "wait",
    "watch",
    "consider_bullish_setup",
    "consider_bearish_setup",
    "avoid_new_position",
  ]);

  const stance =
    typeof record.stance === "string"
      ? (record.stance as AiDecisionStance)
      : null;
  const action =
    typeof record.action === "string"
      ? (record.action as AiDecisionAction)
      : null;
  const confidence =
    typeof record.confidence === "number" ? record.confidence : NaN;
  const keyReasons = stringArray(record.keyReasons);
  const risks = stringArray(record.risks);
  const conflicts = stringArray(record.conflicts);
  const entryConditions = stringArray(record.entryConditions);
  const invalidationConditions = stringArray(record.invalidationConditions);
  const used = evidenceRefs(record.evidenceUsed);

  if (
    typeof record.summary !== "string" ||
    !record.summary.trim() ||
    !stance ||
    !stances.has(stance) ||
    !Number.isFinite(confidence) ||
    confidence < 0 ||
    confidence > 100 ||
    !action ||
    !actions.has(action) ||
    typeof record.timeHorizon !== "string" ||
    !record.timeHorizon.trim() ||
    keyReasons == null ||
    risks == null ||
    conflicts == null ||
    entryConditions == null ||
    invalidationConditions == null ||
    used == null
  ) {
    throw new Error("OpenAI output does not satisfy the decision contract");
  }

  return {
    summary: record.summary.trim(),
    stance,
    confidence,
    action,
    timeHorizon: record.timeHorizon.trim(),
    keyReasons,
    risks,
    conflicts,
    entryConditions,
    invalidationConditions,
    evidenceUsed: used,
  };
}

async function parseResponse(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) return null;

  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

export function createOpenAiDecisionClient(
  options: OpenAiDecisionClientOptions,
): OpenAiDecisionClient {
  const apiKey = required("OpenAI API key", options.apiKey);
  const model = options.model?.trim() || DEFAULT_MODEL;
  const fetchImpl = options.fetchImpl ?? fetch;
  const baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;

  return {
    async analyze(context) {
      const response = await fetchImpl(baseUrl, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          model,
          instructions: INSTRUCTIONS,
          input: JSON.stringify(context),
          max_output_tokens: 1400,
        }),
      });

      const raw = await parseResponse(response);

      if (!response.ok) {
        const message =
          raw &&
          typeof raw === "object" &&
          !Array.isArray(raw) &&
          typeof (raw as any).error?.message === "string"
            ? `: ${(raw as any).error.message}`
            : "";
        throw new Error(
          `OpenAI Responses request failed with HTTP ${response.status} ${response.statusText}${message}`,
        );
      }

      const text = extractOutputText(raw);
      if (!text) {
        throw new Error("OpenAI Responses result did not contain output text");
      }

      let parsed: unknown;
      try {
        parsed = JSON.parse(text);
      } catch {
        throw new Error("OpenAI output was not valid JSON");
      }

      const responseRecord =
        raw && typeof raw === "object" && !Array.isArray(raw)
          ? (raw as Record<string, unknown>)
          : {};

      return {
        responseId:
          typeof responseRecord.id === "string" ? responseRecord.id : null,
        model:
          typeof responseRecord.model === "string"
            ? responseRecord.model
            : model,
        decision: validateDecision(parsed),
      };
    },
  };
}
