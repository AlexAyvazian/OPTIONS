import type {
  NormalizedOptionContract,
  OptionsLiquidity,
} from "./derived-options-analysis.js";

export type TradePlanAction = "enter" | "wait" | "reject";
export type TradeDirection = "bullish" | "bearish" | "neutral";

export interface TradePlanInput {
  symbol: string;
  referencePrice: number | null;
  synthesis: {
    bias: "bullish" | "bearish" | "mixed" | "neutral";
    confidence: number;
    conflict: boolean;
  };
  technicals: {
    trend: "bullish" | "bearish" | "mixed" | "unavailable";
    rsi14: number | null;
    latestPrice: number | null;
    support: number | null;
    resistance: number | null;
  };
  optionSource: {
    source: string;
    liquidity: OptionsLiquidity;
    atmCall: NormalizedOptionContract | null;
    atmPut: NormalizedOptionContract | null;
    bestCall?: NormalizedOptionContract | null;
    bestPut?: NormalizedOptionContract | null;
    bestCallScore?: number | null;
    bestPutScore?: number | null;
  } | null;
  social: {
    highestSeverity: "none" | "low" | "medium" | "high";
    newestAgeMinutes: number | null;
  };
  accountSize?: number;
  riskPct?: number;
  asOf?: Date;
}

export interface TradeContractPlan {
  source: string;
  symbol: string | null;
  type: "call" | "put";
  strike: number;
  expiration: string | null;
  bid: number | null;
  ask: number;
  mid: number | null;
  spreadPct: number | null;
  delta: number | null;
  iv: number | null;
  theta: number | null;
  maxLossPerContract: number;
  breakeven: number;
  selectionMethod: string;
  selectionScore: number | null;
}

export interface PositionSizePlan {
  accountSize: number;
  riskPct: number;
  riskBudget: number;
  contracts: number;
  plannedMaxLoss: number;
}

export interface ExpectedMovePlan {
  dte: number;
  iv: number;
  move: number;
  movePct: number;
  lower: number;
  upper: number;
  method: string;
}

export interface BreakevenProbabilityPlan {
  probabilityPct:number;
  threshold:number;
  dte:number;
  iv:number;
  method:string;
}

export interface TradePlan {
  symbol: string;
  action: TradePlanAction;
  direction: TradeDirection;
  confidence: number;
  contract: TradeContractPlan | null;
  positionSize: PositionSizePlan | null;
  expectedMove: ExpectedMovePlan | null;
  breakevenProbability: BreakevenProbabilityPlan | null;
  entryUnderlying: number | null;
  stopUnderlying: number | null;
  targetUnderlying: number | null;
  reasons: string[];
  warnings: string[];
  missing: string[];
}

function round(value: number, places = 2): number {
  const factor = 10 ** places;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

function normalCdf(value:number):number{
  const sign=value<0?-1:1;
  const x=Math.abs(value)/Math.sqrt(2);
  const t=1/(1+0.3275911*x);
  const erf=sign*(
    1-
    (((((1.061405429*t-1.453152027)*t)+1.421413741)*t-0.284496736)*t+0.254829592)*
      t*Math.exp(-x*x)
  );
  return 0.5*(1+erf);
}

export function buildTradePlan(input: TradePlanInput): TradePlan {
  const reasons: string[] = [];
  const warnings: string[] = [];
  const missing: string[] = [];

  const direction: TradeDirection =
    input.synthesis.bias === "bullish"
      ? "bullish"
      : input.synthesis.bias === "bearish"
        ? "bearish"
        : "neutral";

  let action: TradePlanAction = "enter";

  if (input.referencePrice == null || input.referencePrice <= 0) {
    missing.push("fresh live reference price");
    action = "wait";
  }

  if (direction === "neutral" || input.synthesis.confidence < 45) {
    warnings.push("Directional evidence is not strong enough for a new entry.");
    action = "wait";
  } else {
    reasons.push(
      "Source synthesis is " +
        direction +
        " with " +
        round(input.synthesis.confidence, 0) +
        "% confidence.",
    );
  }

  if (input.synthesis.conflict) {
    warnings.push("Source disagreement is present.");
    if (action === "enter") action = "wait";
  }

  if (
    input.social.highestSeverity === "high" &&
    input.social.newestAgeMinutes != null &&
    input.social.newestAgeMinutes <= 60
  ) {
    warnings.push(
      "Fresh high-severity social catalyst detected; do not chase the first move.",
    );
    action = "wait";
  }

  if (
    input.technicals.trend !== "unavailable" &&
    input.technicals.trend !== "mixed" &&
    direction !== "neutral"
  ) {
    if (input.technicals.trend === direction) {
      reasons.push(
        "5-minute technical trend confirms the " + direction + " setup.",
      );
    } else {
      warnings.push("Technical trend conflicts with the source synthesis.");
      action = "wait";
    }
  }

  if (input.technicals.rsi14 != null) {
    if (direction === "bullish" && input.technicals.rsi14 >= 70) {
      warnings.push("RSI is overbought; late-entry/chasing risk is elevated.");
      action = "wait";
    }
    if (direction === "bearish" && input.technicals.rsi14 <= 30) {
      warnings.push("RSI is oversold; late-entry/chasing risk is elevated.");
      action = "wait";
    }
  }

  const optionSource = input.optionSource;
  if (!optionSource) {
    missing.push("fresh options chain");
    action = "wait";
  } else if (optionSource.liquidity === "wide") {
    warnings.push("Options bid/ask spreads are wide.");
    action = "reject";
  }

  const selected =
    direction === "bullish"
      ? optionSource?.bestCall ?? optionSource?.atmCall ?? null
      : direction === "bearish"
        ? optionSource?.bestPut ?? optionSource?.atmPut ?? null
        : null;
  const selectedScore =
    direction === "bullish"
      ? optionSource?.bestCallScore ?? null
      : direction === "bearish"
        ? optionSource?.bestPutScore ?? null
        : null;

  let contract: TradeContractPlan | null = null;
  let positionSize: PositionSizePlan | null = null;
  let expectedMove: ExpectedMovePlan | null = null;
  let breakevenProbability: BreakevenProbabilityPlan | null = null;

  if (selected) {
    if (
      selected.strike == null ||
      selected.strike <= 0 ||
      selected.ask == null ||
      selected.ask <= 0 ||
      selected.type == null
    ) {
      missing.push("executable option ask/strike");
      action = "wait";
    } else {
      const maxLossPerContract = round(selected.ask * 100);
      const breakeven =
        selected.type === "call"
          ? selected.strike + selected.ask
          : selected.strike - selected.ask;

      contract = {
        source: selected.source,
        symbol: selected.symbol,
        type: selected.type,
        strike: selected.strike,
        expiration: selected.expiration,
        bid: selected.bid,
        ask: selected.ask,
        mid: selected.mid,
        spreadPct: selected.spreadPct,
        delta: selected.delta,
        iv: selected.iv,
        theta: selected.theta,
        maxLossPerContract,
        breakeven: round(breakeven),
        selectionMethod:
          selectedScore == null
            ? "nearest-to-money fallback from the fresh primary options chain"
            : "ranked directional contract using spread, delta, volume, open interest and moneyness",
        selectionScore:selectedScore,
      };

      if (selected.spreadPct != null && selected.spreadPct > 15) {
        warnings.push("Selected contract spread exceeds 15%; execution quality is too poor.");
        action = "reject";
      }
      if (selectedScore != null && selectedScore < 45) {
        warnings.push("Best available directional contract has a low liquidity/fit score.");
        action = "reject";
      }

      if (
        input.referencePrice != null &&
        input.referencePrice > 0 &&
        selected.iv != null &&
        selected.iv > 0 &&
        selected.expiration
      ) {
        const asOf = input.asOf ?? new Date();
        const startUtc = Date.UTC(
          asOf.getUTCFullYear(),
          asOf.getUTCMonth(),
          asOf.getUTCDate(),
        );
        const expirationUtc = Date.parse(selected.expiration + "T00:00:00Z");
        const dte = Number.isFinite(expirationUtc)
          ? Math.max(0, Math.round((expirationUtc - startUtc) / 86_400_000))
          : 0;

        if (dte > 0) {
          const move = input.referencePrice * selected.iv * Math.sqrt(dte / 365);
          expectedMove = {
            dte,
            iv: selected.iv,
            move: round(move),
            movePct: round((move / input.referencePrice) * 100),
            lower: round(input.referencePrice - move),
            upper: round(input.referencePrice + move),
            method:
              "OptionGuard one-standard-deviation approximation: underlying × IV × sqrt(DTE / 365)",
          };

          const timeYears=dte/365;
          const sigmaRootT=selected.iv*Math.sqrt(timeYears);
          if(sigmaRootT>0&&breakeven>0){
            const z=(
              Math.log(breakeven/input.referencePrice)+
              0.5*selected.iv*selected.iv*timeYears
            )/sigmaRootT;
            const probability=
              selected.type==="call"
                ?1-normalCdf(z)
                :normalCdf(z);
            breakevenProbability={
              probabilityPct:round(Math.max(0,Math.min(1,probability))*100),
              threshold:round(breakeven),
              dte,
              iv:selected.iv,
              method:
                "OptionGuard rough zero-drift lognormal estimate using current IV and DTE; not a broker probability-of-profit model",
            };
          }
        }
      }

      if (
        input.accountSize != null &&
        input.accountSize > 0 &&
        input.riskPct != null &&
        input.riskPct > 0
      ) {
        const riskBudget = input.accountSize * (input.riskPct / 100);
        const contracts = Math.max(
          0,
          Math.floor(riskBudget / maxLossPerContract),
        );
        positionSize = {
          accountSize: input.accountSize,
          riskPct: input.riskPct,
          riskBudget: round(riskBudget),
          contracts,
          plannedMaxLoss: round(contracts * maxLossPerContract),
        };

        if (contracts < 1) {
          warnings.push("The contract exceeds the configured risk budget.");
          action = "reject";
        }
      }
    }
  } else if (direction !== "neutral" && optionSource) {
    missing.push("ATM " + (direction === "bullish" ? "call" : "put"));
    action = "wait";
  }

  const stopUnderlying =
    direction === "bullish"
      ? input.technicals.support
      : direction === "bearish"
        ? input.technicals.resistance
        : null;
  const targetUnderlying =
    direction === "bullish"
      ? input.technicals.resistance
      : direction === "bearish"
        ? input.technicals.support
        : null;

  if (stopUnderlying == null) missing.push("technical invalidation level");
  if (targetUnderlying == null) missing.push("technical target level");

  return {
    symbol: input.symbol.trim().toUpperCase(),
    action,
    direction,
    confidence: round(input.synthesis.confidence, 0),
    contract,
    positionSize,
    expectedMove,
    breakevenProbability,
    entryUnderlying:
      input.referencePrice == null ? null : round(input.referencePrice),
    stopUnderlying:
      stopUnderlying == null ? null : round(stopUnderlying),
    targetUnderlying:
      targetUnderlying == null ? null : round(targetUnderlying),
    reasons,
    warnings,
    missing: [...new Set(missing)],
  };
}
