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

export interface TradingWorkspaceResult {
  snapshot: EvidenceSnapshot;
  analysis: EvidenceAnalysis;
  derived: DerivedMarketAnalysis;
  options: DerivedOptionsAnalysis;
  ownership: OwnershipActivityAnalysis;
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

      return {
        snapshot,
        analysis,
        derived,
        options,
        ownership,
      };
    },
  };
}
