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
  analyzeNewsEvidence,
  type NewsAnalysis,
} from "../intelligence/news-analysis.js";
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
import {
  deriveSocialCatalysts,
  type SocialCatalystAnalysis,
} from "../intelligence/social-catalysts.js";
import {
  deriveTechnicalAnalysis,
  type TechnicalAnalysis,
} from "../intelligence/technical-analysis.js";
import {
  buildTradePlan,
  type TradePlan,
} from "../intelligence/trade-plan.js";

export interface TradingWorkspaceRequest {
  symbol:string;
  expiration?:string;
  macroSeries?:string[];
  cik?:string|number;
  socialHandles?:string[];
  accountSize?:number;
  riskPct?:number;
  profile?:"full"|"live";
}

export interface TradingWorkspaceResult {
  snapshot:EvidenceSnapshot;
  analysis:EvidenceAnalysis;
  derived:DerivedMarketAnalysis;
  options:DerivedOptionsAnalysis;
  ownership:OwnershipActivityAnalysis;
  technicals:TechnicalAnalysis;
  social:SocialCatalystAnalysis;
  news:NewsAnalysis;
  tradePlan:TradePlan;
}

export interface TradingWorkspace {
  providerStatus:ProviderStatus[];
  analyze(request:TradingWorkspaceRequest):Promise<TradingWorkspaceResult>;
}

export function createTradingWorkspace(
  env:Environment,
  options:ProviderRuntimeOptions={},
):TradingWorkspace{
  const clock=options.now??(()=>new Date());
  const runtime=createProviderRuntime(env,{...options,now:clock});

  return {
    providerStatus:runtime.status,

    async analyze(request){
      const snapshot=await buildEvidenceSnapshot({
        symbol:request.symbol,
        expiration:request.expiration,
        macroSeries:request.macroSeries,
        cik:request.cik,
        socialHandles:request.socialHandles,
        profile:request.profile,
        clients:runtime.clients,
        now:clock,
      });

      const analysisNow=clock();
      const analysis=analyzeEvidence(snapshot.evidence,analysisNow);
      const derived=deriveMarketAnalysis(analysis.decisionEvidence,{now:analysisNow});
      const optionsAnalysis=deriveOptionsAnalysis(
        snapshot.evidence,
        derived.livePrice.referencePrice,
      );
      const decisionOptionsAnalysis=deriveOptionsAnalysis(
        analysis.decisionEvidence,
        derived.livePrice.referencePrice,
      );
      const ownership=deriveOwnershipActivity(analysis.decisionEvidence);
      const technicals=deriveTechnicalAnalysis(analysis.decisionEvidence);
      const social=deriveSocialCatalysts(
        analysis.decisionEvidence,
        snapshot.symbol,
        analysisNow,
      );
      const news=analyzeNewsEvidence(analysis.decisionEvidence);
      const primaryOptions=
        decisionOptionsAnalysis.sources.find((source)=>source.source==="MarketData.app")??null;

      const tradePlan=buildTradePlan({
        symbol:snapshot.symbol,
        referencePrice:derived.livePrice.referencePrice,
        synthesis:analysis.synthesis,
        technicals,
        optionSource:primaryOptions,
        social,
        accountSize:request.accountSize,
        riskPct:request.riskPct,
        asOf:analysisNow,
      });

      return {
        snapshot,
        analysis,
        derived,
        options:optionsAnalysis,
        ownership,
        technicals,
        social,
        news,
        tradePlan,
      };
    },
  };
}
