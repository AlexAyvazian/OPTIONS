import {
  createTradingWorkspace,
  type TradingWorkspaceRequest,
  type TradingWorkspaceResult,
} from "../app/trading-workspace.js";
import type {
  Environment,
  ProviderRuntimeOptions,
} from "../config/provider-runtime.js";

export type AnalyzeHandler=(request:Request)=>Promise<Response>;

function jsonResponse(
  body:unknown,
  status:number,
  headers:Record<string,string>={},
):Response{
  return new Response(JSON.stringify(body),{
    status,
    headers:{"content-type":"application/json; charset=utf-8",...headers},
  });
}

function parseMacroSeries(searchParams:URLSearchParams):string[]{
  const seen=new Set<string>();
  const result:string[]=[];
  for(const value of searchParams.getAll("macro")){
    for(const piece of value.split(",")){
      const clean=piece.trim().toUpperCase();
      if(!clean||seen.has(clean)) continue;
      seen.add(clean);
      result.push(clean);
    }
  }
  return result;
}

function parseSocialHandles(searchParams:URLSearchParams):string[]{
  const seen=new Set<string>();
  const result:string[]=[];
  for(const value of searchParams.getAll("social")){
    for(const piece of value.split(",")){
      const clean=piece.trim().replace(/^@/,"");
      const key=clean.toLowerCase();
      if(!clean||seen.has(key)) continue;
      seen.add(key);
      result.push(clean);
    }
  }
  return result.slice(0,10);
}

function parseCik(value:string|null):string|undefined{
  if(value==null||!value.trim()) return undefined;
  const clean=value.trim().replace(/^CIK/i,"");
  if(!/^\d+$/.test(clean)) throw new Error("cik must contain only digits");
  return clean;
}

function parsePositiveNumber(
  value:string|null,
  label:string,
  maximum?:number,
):number|undefined{
  if(value==null||!value.trim()) return undefined;
  const parsed=Number(value);
  if(!Number.isFinite(parsed)||parsed<=0){
    throw new Error(label+" must be a positive number");
  }
  if(maximum!=null&&parsed>maximum){
    throw new Error(label+" must be no more than "+maximum);
  }
  return parsed;
}

function publicSnapshot(snapshot:TradingWorkspaceResult["snapshot"]){
  return {
    ...snapshot,
    evidence:snapshot.evidence.filter((item)=>item.source!=="MarketData.app"),
  };
}

function publicAnalysis(analysis:TradingWorkspaceResult["analysis"]){
  return {
    freshness:analysis.freshness,
    signals:analysis.signals,
    synthesis:analysis.synthesis,
  };
}

function publicOptions(options:TradingWorkspaceResult["options"]){
  return {
    crossSource:options.crossSource,
    sources:options.sources.map((source)=>({
      source:source.source,
      contractCount:source.contractCount,
      callCount:source.callCount,
      putCount:source.putCount,
      totalVolume:source.totalVolume,
      totalOpenInterest:source.totalOpenInterest,
      putCallVolumeRatio:source.putCallVolumeRatio,
      putCallOpenInterestRatio:source.putCallOpenInterestRatio,
      medianSpreadPct:source.medianSpreadPct,
      liquidity:source.liquidity,
      bestCallScore:source.bestCallScore,
      bestPutScore:source.bestPutScore,
    })),
  };
}

export function createAnalyzeHandler(
  env:Environment,
  options:ProviderRuntimeOptions={},
):AnalyzeHandler{
  const workspace=createTradingWorkspace(env,options);

  return async(request)=>{
    if(request.method.toUpperCase()!=="GET"){
      return jsonResponse({error:"method not allowed"},405,{allow:"GET"});
    }

    const url=new URL(request.url);
    const symbol=url.searchParams.get("symbol")?.trim().toUpperCase();
    if(!symbol){
      return jsonResponse({error:"symbol query parameter is required"},400);
    }

    let cik:string|undefined;
    let accountSize:number|undefined;
    let riskPct:number|undefined;

    try{
      cik=parseCik(url.searchParams.get("cik"));
      accountSize=parsePositiveNumber(
        url.searchParams.get("accountSize"),
        "accountSize",
      );
      riskPct=parsePositiveNumber(
        url.searchParams.get("riskPct"),
        "riskPct",
        10,
      );
    }catch(error){
      return jsonResponse({
        error:error instanceof Error?error.message:"invalid analysis parameter",
      },400);
    }

    const expiration=url.searchParams.get("expiration")?.trim()||undefined;
    const profile=url.searchParams.get("profile")==="live"?"live":undefined;
    const macroSeries=parseMacroSeries(url.searchParams);
    const socialHandles=parseSocialHandles(url.searchParams);

    const normalizedRequest:TradingWorkspaceRequest={
      symbol,
      ...(expiration?{expiration}:{}),
      ...(macroSeries.length>0?{macroSeries}:{}),
      ...(socialHandles.length>0?{socialHandles}:{}),
      ...(cik?{cik}:{}),
      ...(accountSize!=null?{accountSize}:{}),
      ...(riskPct!=null?{riskPct}:{}),
      ...(profile?{profile}:{}),
    };

    try{
      const result=await workspace.analyze(normalizedRequest);
      return jsonResponse({
        request:normalizedRequest,
        providerStatus:workspace.providerStatus,
        snapshot:publicSnapshot(result.snapshot),
        analysis:publicAnalysis(result.analysis),
        derived:result.derived,
        options:publicOptions(result.options),
        ownership:result.ownership,
        technicals:result.technicals,
        social:result.social,
        news:result.news,
        tradePlan:result.tradePlan,
      },200);
    }catch(error){
      return jsonResponse({
        error:error instanceof Error?error.message:"analysis failed",
      },500);
    }
  };
}
