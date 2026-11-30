import { buildAiDecisionContext } from "../ai/decision-context.js";
import {
  createOpenAiDecisionClient,
  type AiDecision,
} from "../ai/openai-decision.js";
import {
  createProviderRuntime,
  type Environment,
  type ProviderRuntimeOptions,
  type ProviderStatus,
} from "../config/provider-runtime.js";
import {
  analyzeEvidence,
  type EvidenceAnalysis,
} from "../intelligence/evidence-analysis.js";
import {
  deriveMarketAnalysis,
  type DerivedMarketAnalysis,
} from "../intelligence/derived-market-analysis.js";
import {
  deriveOptionsAnalysis,
  type DerivedOptionsAnalysis,
} from "../intelligence/derived-options-analysis.js";
import {
  deriveOwnershipActivity,
  type OwnershipActivityAnalysis,
} from "../intelligence/derived-ownership-activity.js";
import {
  buildEvidenceSnapshot,
  type EvidenceSnapshot,
} from "../intelligence/evidence-snapshot.js";

export interface TradingWorkspaceRequest {
  symbol: string;
  expiration?: string;
  macroSeries?: string[];
  cik?: string | number;
}

export type AiDecisionState =
  | {
      status: "unconfigured";
      model: null;
      responseId: null;
      decision: null;
      error: null;
    }
  | {
      status: "completed";
      model: string;
      responseId: string | null;
      decision: AiDecision;
      error: null;
    }
  | {
      status: "failed";
      model: string;
      responseId: null;
      decision: null;
      error: string;
    };

export interface TradingWorkspaceResult {
  snapshot: EvidenceSnapshot;
  analysis: EvidenceAnalysis;
  derived: DerivedMarketAnalysis;
  options: DerivedOptionsAnalysis;
  ownership: OwnershipActivityAnalysis;
  aiDecision: AiDecisionState;
}

export interface TradingWorkspace {
  providerStatus: ProviderStatus[];
  analyze(
    request: TradingWorkspaceRequest,
  ): Promise<TradingWorkspaceResult>;
}

export function createTradingWorkspace(
  env: Environment,
  options: ProviderRuntimeOptions = {},
): TradingWorkspace {
  const clock = options.now ?? (() => new Date());
  const runtime = createProviderRuntime(env, {
    ...options,
    now: clock,
  });
  const openAiApiKey = env.OPENAI_API_KEY?.trim();
  const openAiModel = env.OPENAI_MODEL?.trim() || "gpt-6.2-sol";
  const openAiClient = openAiApiKey
    ? createOpenAiDecisionClient({
        apiKey: openAiApiKey,
        model: openAiModel,
        fetchImpl: options.fetchImpl,
      })
    : null;

  return {
    providerStatus: runtime.status,

    async analyze(request) {
      const snapshot = await buildEvidenceSnapshot({
        symbol: request.symbol,
        expiration: request.expiration,
        macroSeries: request.macroSeries,
        cik: request.cik,
        clients: runtime.clients,
        now: clock,
      });

      const analysisNow = clock();
      const analysis = analyzeEvidence(snapshot.evidence, analysisNow);
      const derived = deriveMarketAnalysis(analysis.decisionEvidence, {
        now: analysisNow,
      });
      const options = deriveOptionsAnalysis(
        analysis.decisionEvidence,
        derived.livePrice.referencePrice,
      );
      const ownership = deriveOwnershipActivity(
        analysis.decisionEvidence,
      );

      let aiDecision: AiDecisionState = {
        status: "unconfigured",
        model: null,
        responseId: null,
        decision: null,
        error: null,
      };

      if (openAiClient) {
        try {
          const context = buildAiDecisionContext({
            symbol: snapshot.symbol,
            generatedAt: snapshot.generatedAt,
            evidence: analysis.decisionEvidence,
            analysis,
            derived,
            options,
            ownership,
            failures: snapshot.failures,
          });
          const result = await openAiClient.analyze(context);
          aiDecision = {
            status: "completed",
            model: result.model,
            responseId: result.responseId,
            decision: result.decision,
            error: null,
          };
        } catch (error) {
          const rawMessage =
            error instanceof Error ? error.message : String(error);
          const safeMessage = openAiApiKey
            ? rawMessage.split(openAiApiKey).join("[redacted]")
            : rawMessage;
          aiDecision = {
            status: "failed",
            model: openAiModel,
            responseId: null,
            decision: null,
            error: safeMessage,
          };
        }
      }

      return {
        snapshot,
        analysis,
        derived,
        options,
        ownership,
        aiDecision,
      };
    },
  };
}
