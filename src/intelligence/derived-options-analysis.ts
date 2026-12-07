import type { ProviderEnvelope } from "../providers/types.js";

export type OptionType = "call" | "put";

export interface NormalizedOptionContract {
  source: string;
  symbol: string | null;
  type: OptionType | null;
  strike: number | null;
  expiration: string | null;
  bid: number | null;
  ask: number | null;
  mid: number | null;
  spreadPct: number | null;
  volume: number | null;
  openInterest: number | null;
  iv: number | null;
  delta: number | null;
  gamma: number | null;
  theta: number | null;
  vega: number | null;
}

export type OptionsLiquidity =
  | "tight"
  | "moderate"
  | "wide"
  | "unavailable";

export interface OptionsSourceSummary {
  source: string;
  contractCount: number;
  callCount: number;
  putCount: number;
  totalVolume: number | null;
  totalOpenInterest: number | null;
  putCallVolumeRatio: number | null;
  putCallOpenInterestRatio: number | null;
  medianSpreadPct: number | null;
  liquidity: OptionsLiquidity;
  atmCall: NormalizedOptionContract | null;
  atmPut: NormalizedOptionContract | null;
  bestCall: NormalizedOptionContract | null;
  bestPut: NormalizedOptionContract | null;
  bestCallScore: number | null;
  bestPutScore: number | null;
}

export interface OptionsCrossSourceSummary {
  sourceCount: number;
  medianPutCallVolumeRatio: number | null;
  medianPutCallOpenInterestRatio: number | null;
  medianSpreadPct: number | null;
}

export interface DerivedOptionsAnalysis {
  sources: OptionsSourceSummary[];
  crossSource: OptionsCrossSourceSummary;
}

function record(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function numberOrNull(value: unknown): number | null {
  const numeric =
    typeof value === "number"
      ? value
      : typeof value === "string" && value.trim()
        ? Number(value)
        : NaN;
  return Number.isFinite(numeric) ? numeric : null;
}

function nonNegative(value: unknown): number | null {
  const numeric = numberOrNull(value);
  return numeric != null && numeric >= 0 ? numeric : null;
}

function positive(value: unknown): number | null {
  const numeric = numberOrNull(value);
  return numeric != null && numeric > 0 ? numeric : null;
}

function round(value: number, places = 6): number {
  const factor = 10 ** places;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? sorted[middle]
    : round((sorted[middle - 1] + sorted[middle]) / 2);
}

function optionType(value: unknown): OptionType | null {
  if (typeof value !== "string") return null;
  const normalized = value.trim().toLowerCase();
  if (normalized === "call" || normalized === "c") return "call";
  if (normalized === "put" || normalized === "p") return "put";
  return null;
}

function parseOccSymbol(
  value: unknown,
): { type: OptionType; strike: number; expiration: string } | null {
  if (typeof value !== "string") return null;
  const cleaned = value.trim().toUpperCase().replace(/^O:/, "");
  const match = /^(?:[A-Z0-9.]+)(\d{2})(\d{2})(\d{2})([CP])(\d{8})$/.exec(
    cleaned,
  );
  if (!match) return null;

  const year = 2000 + Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const type = match[4] === "C" ? "call" : "put";
  const strike = Number(match[5]) / 1000;

  if (
    !Number.isFinite(year) ||
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31 ||
    !Number.isFinite(strike)
  ) {
    return null;
  }

  return {
    type,
    strike,
    expiration: `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`,
  };
}

function quoteMetrics(
  bidValue: unknown,
  askValue: unknown,
): { bid: number | null; ask: number | null; mid: number | null; spreadPct: number | null } {
  const bid = positive(bidValue);
  const ask = positive(askValue);

  if (bid == null || ask == null || ask < bid) {
    return { bid, ask, mid: null, spreadPct: null };
  }

  const mid = (bid + ask) / 2;
  const spreadPct = mid > 0 ? round(((ask - bid) / mid) * 100) : null;

  return {
    bid,
    ask,
    mid: round(mid),
    spreadPct,
  };
}

function normalizeTradier(
  source: string,
  row: Record<string, unknown>,
): NormalizedOptionContract {
  const greeks = record(row.greeks);
  const occ = parseOccSymbol(row.symbol);
  const quote = quoteMetrics(row.bid, row.ask);

  return {
    source,
    symbol: typeof row.symbol === "string" ? row.symbol : null,
    type: optionType(row.option_type) ?? occ?.type ?? null,
    strike: positive(row.strike) ?? occ?.strike ?? null,
    expiration:
      typeof row.expiration_date === "string"
        ? row.expiration_date
        : (occ?.expiration ?? null),
    ...quote,
    volume: nonNegative(row.volume),
    openInterest: nonNegative(row.open_interest),
    iv: numberOrNull(greeks?.mid_iv),
    delta: numberOrNull(greeks?.delta),
    gamma: numberOrNull(greeks?.gamma),
    theta: numberOrNull(greeks?.theta),
    vega: numberOrNull(greeks?.vega),
  };
}

function normalizeMarketData(
  source:string,
  row:Record<string,unknown>,
):NormalizedOptionContract{
  const occ=parseOccSymbol(row.symbol);
  const quote=quoteMetrics(row.bid,row.ask);
  return {
    source,
    symbol:typeof row.symbol==="string"?row.symbol:null,
    type:optionType(row.option_type)??occ?.type??null,
    strike:positive(row.strike)??occ?.strike??null,
    expiration:
      typeof row.expiration==="string"
        ?row.expiration
        :(occ?.expiration??null),
    ...quote,
    volume:nonNegative(row.volume),
    openInterest:nonNegative(row.open_interest),
    iv:numberOrNull(row.iv),
    delta:numberOrNull(row.delta),
    gamma:numberOrNull(row.gamma),
    theta:numberOrNull(row.theta),
    vega:numberOrNull(row.vega),
  };
}

function normalizeAlpaca(
  source: string,
  row: Record<string, unknown>,
): NormalizedOptionContract {
  const quoteRow = record(row.latestQuote);
  const greeks = record(row.greeks);
  const dailyBar = record(row.dailyBar);
  const occ = parseOccSymbol(row.symbol);
  const quote = quoteMetrics(quoteRow?.bp, quoteRow?.ap);

  return {
    source,
    symbol: typeof row.symbol === "string" ? row.symbol : null,
    type: occ?.type ?? null,
    strike: occ?.strike ?? null,
    expiration: occ?.expiration ?? null,
    ...quote,
    volume: nonNegative(dailyBar?.v),
    openInterest: null,
    iv: numberOrNull(row.impliedVolatility),
    delta: numberOrNull(greeks?.delta),
    gamma: numberOrNull(greeks?.gamma),
    theta: numberOrNull(greeks?.theta),
    vega: numberOrNull(greeks?.vega),
  };
}

function normalizeMassive(
  source: string,
  row: Record<string, unknown>,
): NormalizedOptionContract {
  const details = record(row.details);
  const quoteRow = record(row.last_quote);
  const day = record(row.day);
  const greeks = record(row.greeks);
  const symbol =
    typeof details?.ticker === "string"
      ? details.ticker
      : typeof row.ticker === "string"
        ? row.ticker
        : null;
  const occ = parseOccSymbol(symbol);
  const quote = quoteMetrics(
    quoteRow?.bid ?? quoteRow?.bid_price,
    quoteRow?.ask ?? quoteRow?.ask_price,
  );

  return {
    source,
    symbol,
    type: optionType(details?.contract_type) ?? occ?.type ?? null,
    strike: positive(details?.strike_price) ?? occ?.strike ?? null,
    expiration:
      typeof details?.expiration_date === "string"
        ? details.expiration_date
        : (occ?.expiration ?? null),
    ...quote,
    volume: nonNegative(day?.volume),
    openInterest: nonNegative(row.open_interest),
    iv: numberOrNull(row.implied_volatility),
    delta: numberOrNull(greeks?.delta),
    gamma: numberOrNull(greeks?.gamma),
    theta: numberOrNull(greeks?.theta),
    vega: numberOrNull(greeks?.vega),
  };
}

function normalizeIntrinio(
  source: string,
  row: Record<string, unknown>,
): NormalizedOptionContract {
  const option = record(row.option);
  const price = record(row.price);
  const stats = record(row.stats);
  const symbol =
    typeof option?.code === "string"
      ? option.code
      : typeof option?.option_code === "string"
        ? option.option_code
        : null;
  const quote = quoteMetrics(price?.bid, price?.ask);

  return {
    source,
    symbol,
    type: optionType(option?.type),
    strike: positive(option?.strike),
    expiration:
      typeof option?.expiration === "string" ? option.expiration : null,
    ...quote,
    volume: nonNegative(price?.volume),
    openInterest: nonNegative(price?.open_interest),
    iv: numberOrNull(stats?.implied_volatility),
    delta: numberOrNull(stats?.delta),
    gamma: numberOrNull(stats?.gamma),
    theta: numberOrNull(stats?.theta),
    vega: numberOrNull(stats?.vega),
  };
}

function normalizeContract(
  source: string,
  row: Record<string, unknown>,
): NormalizedOptionContract | null {
  if (source === "Tradier") return normalizeTradier(source, row);
  if (source === "MarketData.app") return normalizeMarketData(source, row);
  if (source === "Alpaca") return normalizeAlpaca(source, row);
  if (source === "Massive") return normalizeMassive(source, row);
  if (source === "Intrinio") return normalizeIntrinio(source, row);
  return null;
}

function closestAtm(
  contracts: NormalizedOptionContract[],
  type: OptionType,
  referencePrice: number | null,
): NormalizedOptionContract | null {
  if (referencePrice == null || referencePrice <= 0) return null;

  const candidates = contracts
    .filter(
      (contract) =>
        contract.type === type &&
        contract.strike != null &&
        contract.strike > 0,
    )
    .sort((a, b) => {
      const aDistance = Math.abs((a.strike ?? 0) - referencePrice);
      const bDistance = Math.abs((b.strike ?? 0) - referencePrice);
      return aDistance - bDistance || (a.strike ?? 0) - (b.strike ?? 0);
    });

  return candidates[0] ?? null;
}

function directionalContractScore(
  contract:NormalizedOptionContract,
  referencePrice:number|null,
):number|null{
  if(
    referencePrice==null ||
    referencePrice<=0 ||
    contract.strike==null ||
    contract.strike<=0 ||
    contract.bid==null ||
    contract.ask==null ||
    contract.mid==null ||
    contract.spreadPct==null ||
    contract.spreadPct>20
  ){
    return null;
  }

  const absDelta=contract.delta==null?null:Math.abs(contract.delta);
  const spreadScore=35*Math.max(0,1-Math.min(contract.spreadPct,20)/20);
  const deltaScore=absDelta==null
    ? 15
    : 30*Math.max(0,1-Math.abs(absDelta-0.55)/0.35);
  const oiScore=contract.openInterest==null
    ? 0
    : 20*Math.min(1,Math.log10(contract.openInterest+1)/4);
  const volumeScore=contract.volume==null
    ? 0
    : 10*Math.min(1,Math.log10(contract.volume+1)/3);
  const moneynessDistance=Math.abs(contract.strike-referencePrice)/referencePrice;
  const moneynessScore=5*Math.max(0,1-moneynessDistance/0.10);

  return round(spreadScore+deltaScore+oiScore+volumeScore+moneynessScore);
}

function bestDirectionalContract(
  contracts:NormalizedOptionContract[],
  type:OptionType,
  referencePrice:number|null,
):{contract:NormalizedOptionContract|null;score:number|null}{
  const ranked=contracts
    .filter((contract)=>contract.type===type)
    .map((contract)=>({
      contract,
      score:directionalContractScore(contract,referencePrice),
    }))
    .filter((item):item is {contract:NormalizedOptionContract;score:number}=>
      item.score!=null
    )
    .sort((a,b)=>
      b.score-a.score ||
      (a.contract.spreadPct??Infinity)-(b.contract.spreadPct??Infinity) ||
      Math.abs((a.contract.strike??0)-(referencePrice??0))-
        Math.abs((b.contract.strike??0)-(referencePrice??0))
    );

  return ranked[0]??{contract:null,score:null};
}

function ratio(put: number, call: number, hasPut: boolean, hasCall: boolean): number | null {
  if (!hasPut || !hasCall || call <= 0) return null;
  return round(put / call);
}

function summarizeSource(
  source: string,
  contracts: NormalizedOptionContract[],
  referencePrice: number | null,
): OptionsSourceSummary {
  const calls = contracts.filter((contract) => contract.type === "call");
  const puts = contracts.filter((contract) => contract.type === "put");

  const volumes = contracts
    .map((contract) => contract.volume)
    .filter((value): value is number => value != null);
  const openInterests = contracts
    .map((contract) => contract.openInterest)
    .filter((value): value is number => value != null);

  const callVolumes = calls
    .map((contract) => contract.volume)
    .filter((value): value is number => value != null);
  const putVolumes = puts
    .map((contract) => contract.volume)
    .filter((value): value is number => value != null);
  const callOi = calls
    .map((contract) => contract.openInterest)
    .filter((value): value is number => value != null);
  const putOi = puts
    .map((contract) => contract.openInterest)
    .filter((value): value is number => value != null);

  const totalCallVolume = callVolumes.reduce((sum, value) => sum + value, 0);
  const totalPutVolume = putVolumes.reduce((sum, value) => sum + value, 0);
  const totalCallOi = callOi.reduce((sum, value) => sum + value, 0);
  const totalPutOi = putOi.reduce((sum, value) => sum + value, 0);

  const spreadValues = contracts
    .map((contract) => contract.spreadPct)
    .filter((value): value is number => value != null);
  const medianSpreadPct = median(spreadValues);

  const liquidity: OptionsLiquidity =
    medianSpreadPct == null
      ? "unavailable"
      : medianSpreadPct <= 5
        ? "tight"
        : medianSpreadPct <= 15
          ? "moderate"
          : "wide";

  const bestCall=bestDirectionalContract(contracts,"call",referencePrice);
  const bestPut=bestDirectionalContract(contracts,"put",referencePrice);

  return {
    source,
    contractCount: contracts.length,
    callCount: calls.length,
    putCount: puts.length,
    totalVolume:
      volumes.length > 0
        ? volumes.reduce((sum, value) => sum + value, 0)
        : null,
    totalOpenInterest:
      openInterests.length > 0
        ? openInterests.reduce((sum, value) => sum + value, 0)
        : null,
    putCallVolumeRatio: ratio(
      totalPutVolume,
      totalCallVolume,
      putVolumes.length > 0,
      callVolumes.length > 0,
    ),
    putCallOpenInterestRatio: ratio(
      totalPutOi,
      totalCallOi,
      putOi.length > 0,
      callOi.length > 0,
    ),
    medianSpreadPct,
    liquidity,
    atmCall: closestAtm(contracts, "call", referencePrice),
    atmPut: closestAtm(contracts, "put", referencePrice),
    bestCall: bestCall.contract,
    bestPut: bestPut.contract,
    bestCallScore: bestCall.score,
    bestPutScore: bestPut.score,
  };
}

export function deriveOptionsAnalysis(
  evidence: ProviderEnvelope<unknown>[],
  referencePrice: number | null,
): DerivedOptionsAnalysis {
  const grouped = new Map<string, NormalizedOptionContract[]>();

  for (const item of evidence) {
    if (item.category !== "options-chain" || !Array.isArray(item.data)) {
      continue;
    }

    const contracts: NormalizedOptionContract[] = [];

    for (const rawRow of item.data) {
      const row = record(rawRow);
      if (!row) continue;

      const normalized = normalizeContract(item.source, row);
      if (normalized) contracts.push(normalized);
    }

    if (contracts.length === 0) continue;

    const existing = grouped.get(item.source) ?? [];
    existing.push(...contracts);
    grouped.set(item.source, existing);
  }

  const sources = Array.from(grouped.entries()).map(([source, contracts]) =>
    summarizeSource(source, contracts, referencePrice),
  );

  return {
    sources,
    crossSource: {
      sourceCount: sources.length,
      medianPutCallVolumeRatio: median(
        sources
          .map((source) => source.putCallVolumeRatio)
          .filter((value): value is number => value != null),
      ),
      medianPutCallOpenInterestRatio: median(
        sources
          .map((source) => source.putCallOpenInterestRatio)
          .filter((value): value is number => value != null),
      ),
      medianSpreadPct: median(
        sources
          .map((source) => source.medianSpreadPct)
          .filter((value): value is number => value != null),
      ),
    },
  };
}
