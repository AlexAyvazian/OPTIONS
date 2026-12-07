import { ProviderHttpError } from "../providers/http.js";
import type { ProviderEnvelope } from "../providers/types.js";

interface TradierEvidenceClient {
  getQuotes(symbols:string[],includeGreeks?:boolean):Promise<ProviderEnvelope<unknown>>;
  getOptionExpirations(symbol:string):Promise<ProviderEnvelope<unknown>>;
  getOptionChain(symbol:string,expiration:string,includeGreeks?:boolean):Promise<ProviderEnvelope<unknown>>;
}
interface TwelveDataEvidenceClient {
  getTimeSeries(symbol:string,options?:{interval?:string;outputsize?:number}):Promise<ProviderEnvelope<unknown>>;
}
interface FinnhubEvidenceClient {
  getQuote(symbol:string):Promise<ProviderEnvelope<unknown>>;
  getCompanyNews(symbol:string,from:string,to:string):Promise<ProviderEnvelope<unknown>>;
  getRecommendationTrends(symbol:string):Promise<ProviderEnvelope<unknown>>;
}
interface TheNewsApiEvidenceClient {
  search(symbol:string,publishedAfter?:Date,limit?:number):Promise<ProviderEnvelope<unknown>>;
}
interface CurrentsEvidenceClient {
  search(symbol:string,startDate?:Date,endDate?:Date,limit?:number):Promise<ProviderEnvelope<unknown>>;
}
interface GdeltEvidenceClient {
  search(symbol:string,limit?:number):Promise<ProviderEnvelope<unknown>>;
}
interface TruthSocialEvidenceClient {
  getPublicPosts(handle:string,limit?:number):Promise<ProviderEnvelope<unknown>>;
}
interface FmpEvidenceClient {
  getInsiderTrades(symbol:string,limit?:number):Promise<ProviderEnvelope<unknown>>;
  getInsiderStatistics(symbol:string):Promise<ProviderEnvelope<unknown>>;
  getSenateTrades(symbol:string,limit?:number):Promise<ProviderEnvelope<unknown>>;
  getHouseTrades(symbol:string,limit?:number):Promise<ProviderEnvelope<unknown>>;
}
interface FredEvidenceClient {
  getObservations(seriesId:string,options?:{
    limit?:number;sortOrder?:"asc"|"desc";observationStart?:string;
    observationEnd?:string;units?:string;
  }):Promise<ProviderEnvelope<unknown>>;
}
interface SecEvidenceClient {
  resolveCik(symbol:string):Promise<string|null>;
  getSubmissions(cik:string|number):Promise<ProviderEnvelope<unknown>>;
  getCompanyFacts(cik:string|number):Promise<ProviderEnvelope<unknown>>;
}

export interface EvidenceSnapshotClients {
  tradier?:TradierEvidenceClient;
  twelveData?:TwelveDataEvidenceClient;
  finnhub?:FinnhubEvidenceClient;
  theNewsApi?:TheNewsApiEvidenceClient;
  currents?:CurrentsEvidenceClient;
  gdelt?:GdeltEvidenceClient;
  truthSocial?:TruthSocialEvidenceClient;
  fmp?:FmpEvidenceClient;
  fred?:FredEvidenceClient;
  sec?:SecEvidenceClient;
}

export interface EvidenceFailure {
  source:string;
  operation:string;
  message:string;
  status?:number;
}

export interface EvidenceSnapshot {
  symbol:string;
  generatedAt:string;
  selectedExpiration:string|null;
  evidence:ProviderEnvelope<unknown>[];
  failures:EvidenceFailure[];
}

export interface EvidenceSnapshotRequest {
  symbol:string;
  expiration?:string;
  macroSeries?:string[];
  cik?:string|number;
  socialHandles?:string[];
  clients:EvidenceSnapshotClients;
  now?:()=>Date;
}

interface EvidenceTask {
  source:string;
  operation:string;
  run:()=>Promise<ProviderEnvelope<unknown>>;
}

function normalizeSymbol(symbol:string):string {
  const clean=symbol.trim().toUpperCase();
  if(!clean) throw new Error("Symbol is required");
  return clean;
}

function normalizeMacroSeries(series:string[]|undefined):string[] {
  const input=series&&series.length>0?series:["DGS10","VIXCLS","FEDFUNDS"];
  const seen=new Set<string>();
  const result:string[]=[];
  for(const value of input){
    const clean=value.trim().toUpperCase();
    if(!clean||seen.has(clean)) continue;
    seen.add(clean);
    result.push(clean);
  }
  return result;
}

function normalizeSocialHandles(handles:string[]|undefined):string[] {
  const input=handles&&handles.length>0?handles:["realDonaldTrump"];
  const seen=new Set<string>();
  const result:string[]=[];
  for(const value of input){
    const clean=value.trim().replace(/^@/,"");
    const key=clean.toLowerCase();
    if(!clean||seen.has(key)) continue;
    seen.add(key);
    result.push(clean);
  }
  return result.slice(0,10);
}

function safeFailureMessage(reason:unknown):string {
  const raw=reason instanceof Error?reason.message:String(reason);
  return raw
    .replace(/([?&](?:api_?key|apikey|api_token|token)=)[^&\s]+/gi,"$1[redacted]")
    .replace(/(Bearer\s+)[A-Za-z0-9._~+\/=-]+/gi,"$1[redacted]");
}

function failureFor(task:EvidenceTask,reason:unknown):EvidenceFailure {
  const failure:EvidenceFailure={
    source:reason instanceof ProviderHttpError?reason.source:task.source,
    operation:task.operation,
    message:safeFailureMessage(reason),
  };
  if(reason instanceof ProviderHttpError) failure.status=reason.status;
  return failure;
}

async function settleTasks(
  tasks:EvidenceTask[],
  evidence:ProviderEnvelope<unknown>[],
  failures:EvidenceFailure[],
):Promise<void>{
  const settled=await Promise.allSettled(tasks.map((task)=>task.run()));
  settled.forEach((result,index)=>{
    const task=tasks[index];
    if(result.status==="fulfilled") evidence.push(result.value);
    else failures.push(failureFor(task,result.reason));
  });
}

function expirationDates(envelope:ProviderEnvelope<unknown>):string[] {
  if(!Array.isArray(envelope.data)) return [];
  const values:string[]=[];
  for(const row of envelope.data){
    if(typeof row==="string"){
      values.push(row);
      continue;
    }
    if(!row||typeof row!=="object"||Array.isArray(row)) continue;
    const record=row as Record<string,unknown>;
    const value=
      typeof record.date==="string"?record.date:
      typeof record.expiration_date==="string"?record.expiration_date:
      typeof record.expiration==="string"?record.expiration:null;
    if(value) values.push(value);
  }
  return [...new Set(values)].filter((value)=>/^\d{4}-\d{2}-\d{2}$/.test(value));
}

function autoSelectExpiration(
  envelope:ProviderEnvelope<unknown>,
  now:Date,
):string|null{
  const dayMs=86_400_000;
  const today=Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),now.getUTCDate());
  const candidates=expirationDates(envelope)
    .map((date)=>({date,time:Date.parse(date+"T00:00:00Z")}))
    .filter((item)=>Number.isFinite(item.time)&&item.time>=today)
    .map((item)=>({...item,dte:Math.round((item.time-today)/dayMs)}))
    .sort((a,b)=>a.time-b.time);

  const preferred=candidates
    .filter((item)=>item.dte>=14&&item.dte<=60)
    .sort((a,b)=>Math.abs(a.dte-30)-Math.abs(b.dte-30)||a.time-b.time)[0];
  return preferred?.date??candidates[0]?.date??null;
}

export async function buildEvidenceSnapshot(
  request:EvidenceSnapshotRequest,
):Promise<EvidenceSnapshot>{
  const symbol=normalizeSymbol(request.symbol);
  const now=request.now??(()=>new Date());
  const generatedAt=now();
  const evidence:ProviderEnvelope<unknown>[]=[];
  const failures:EvidenceFailure[]=[];
  let selectedExpiration=request.expiration?.trim()||null;

  if(request.clients.tradier){
    const tradier=request.clients.tradier;
    const quoteTask:EvidenceTask={
      source:"Tradier",operation:"quotes",
      run:()=>tradier.getQuotes([symbol],true),
    };
    const expirationsTask:EvidenceTask={
      source:"Tradier",operation:"option-expirations",
      run:()=>tradier.getOptionExpirations(symbol),
    };
    const settled=await Promise.allSettled([quoteTask.run(),expirationsTask.run()]);
    if(settled[0].status==="fulfilled") evidence.push(settled[0].value);
    else failures.push(failureFor(quoteTask,settled[0].reason));

    if(settled[1].status==="fulfilled"){
      evidence.push(settled[1].value);
      if(!selectedExpiration){
        selectedExpiration=autoSelectExpiration(settled[1].value,generatedAt);
      }
    }else{
      failures.push(failureFor(expirationsTask,settled[1].reason));
    }

    if(selectedExpiration){
      const chainTask:EvidenceTask={
        source:"Tradier",operation:"option-chain",
        run:()=>tradier.getOptionChain(symbol,selectedExpiration as string,true),
      };
      try{
        evidence.push(await chainTask.run());
      }catch(reason){
        failures.push(failureFor(chainTask,reason));
      }
    }
  }

  const tasks:EvidenceTask[]=[];

  if(request.clients.twelveData){
    const client=request.clients.twelveData;
    tasks.push({
      source:"Twelve Data",operation:"5-minute-bars",
      run:()=>client.getTimeSeries(symbol,{interval:"5min",outputsize:100}),
    });
  }

  if(request.clients.finnhub){
    const client=request.clients.finnhub;
    const to=generatedAt.toISOString().slice(0,10);
    const fromDate=new Date(generatedAt.getTime()-3*86_400_000);
    const from=fromDate.toISOString().slice(0,10);
    tasks.push({source:"Finnhub",operation:"quote",run:()=>client.getQuote(symbol)});
    tasks.push({source:"Finnhub",operation:"company-news",run:()=>client.getCompanyNews(symbol,from,to)});
    tasks.push({source:"Finnhub",operation:"recommendation-trends",run:()=>client.getRecommendationTrends(symbol)});
  }

  const newsSince=new Date(generatedAt.getTime()-6*60*60*1000);
  if(request.clients.theNewsApi){
    const client=request.clients.theNewsApi;
    tasks.push({source:"The News API",operation:"search",run:()=>client.search(symbol,newsSince,20)});
  }
  if(request.clients.currents){
    const client=request.clients.currents;
    tasks.push({source:"Currents",operation:"search",run:()=>client.search(symbol,newsSince,generatedAt,20)});
  }
  if(request.clients.gdelt){
    const client=request.clients.gdelt;
    tasks.push({source:"GDELT",operation:"search",run:()=>client.search(symbol,20)});
  }

  if(request.clients.truthSocial){
    const client=request.clients.truthSocial;
    for(const handle of normalizeSocialHandles(request.socialHandles)){
      tasks.push({
        source:"Truth Social",
        operation:"posts:@"+handle,
        run:()=>client.getPublicPosts(handle,20),
      });
    }
  }

  if(request.clients.fmp){
    const client=request.clients.fmp;
    tasks.push({source:"Financial Modeling Prep",operation:"insider-trades",run:()=>client.getInsiderTrades(symbol,100)});
    tasks.push({source:"Financial Modeling Prep",operation:"insider-statistics",run:()=>client.getInsiderStatistics(symbol)});
    tasks.push({source:"Financial Modeling Prep",operation:"senate-trades",run:()=>client.getSenateTrades(symbol,100)});
    tasks.push({source:"Financial Modeling Prep",operation:"house-trades",run:()=>client.getHouseTrades(symbol,100)});
  }

  if(request.clients.fred){
    const client=request.clients.fred;
    for(const seriesId of normalizeMacroSeries(request.macroSeries)){
      tasks.push({
        source:"FRED",operation:"macro:"+seriesId,
        run:()=>client.getObservations(seriesId,{limit:20,sortOrder:"desc"}),
      });
    }
  }

  if(request.clients.sec){
    const client=request.clients.sec;
    let resolvedCik: string | number | null =
      request.cik!=null&&String(request.cik).trim()?request.cik:null;

    if(resolvedCik==null){
      try{
        resolvedCik=await client.resolveCik(symbol);
      }catch(reason){
        failures.push(failureFor({
          source:"SEC EDGAR",
          operation:"ticker-to-cik",
          run:()=>Promise.reject(reason),
        },reason));
      }
    }

    if(resolvedCik!=null){
      const cik=resolvedCik;
      tasks.push({source:"SEC EDGAR",operation:"submissions",run:()=>client.getSubmissions(cik)});
      tasks.push({source:"SEC EDGAR",operation:"company-facts",run:()=>client.getCompanyFacts(cik)});
    }
  }

  await settleTasks(tasks,evidence,failures);

  return {
    symbol,
    generatedAt:generatedAt.toISOString(),
    selectedExpiration,
    evidence,
    failures,
  };
}
