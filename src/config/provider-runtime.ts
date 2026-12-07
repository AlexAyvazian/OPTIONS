import type { EvidenceSnapshotClients } from "../intelligence/evidence-snapshot.js";
import { createCurrentsClient } from "../providers/currents.js";
import { createFinnhubClient } from "../providers/finnhub.js";
import { createFmpClient } from "../providers/fmp.js";
import { createFredClient } from "../providers/fred.js";
import { createGdeltClient } from "../providers/gdelt.js";
import { createSecClient } from "../providers/sec.js";
import { createTheNewsApiClient } from "../providers/the-news-api.js";
import { createTradierClient } from "../providers/tradier.js";
import { createTruthSocialClient } from "../providers/truth-social.js";
import { createTwelveDataClient } from "../providers/twelve-data.js";
import type { Clock, FetchLike } from "../providers/types.js";

export type Environment = Record<string,string|undefined>;

export type ProviderId =
  | "tradier"
  | "twelveData"
  | "finnhub"
  | "theNewsApi"
  | "currents"
  | "gdelt"
  | "truthSocial"
  | "fmp"
  | "fred"
  | "sec";

export interface ProviderStatus {
  id:ProviderId;
  name:string;
  configured:boolean;
  missing:string[];
  access:"free-core"|"free-keyless"|"optional-free-plan";
}

export interface ProviderRuntime {
  clients:EvidenceSnapshotClients;
  status:ProviderStatus[];
}

export interface ProviderRuntimeOptions {
  fetchImpl?:FetchLike;
  now?:Clock;
}

function value(env:Environment,key:string):string|undefined {
  const candidate=env[key]?.trim();
  return candidate?candidate:undefined;
}

function keyedStatus(
  id:ProviderId,
  name:string,
  envKey:string,
  configured:boolean,
  access:ProviderStatus["access"]="free-core",
):ProviderStatus{
  return {id,name,configured,missing:configured?[]:[envKey],access};
}

export function createProviderRuntime(
  env:Environment,
  options:ProviderRuntimeOptions={},
):ProviderRuntime{
  const clients:EvidenceSnapshotClients={};
  const status:ProviderStatus[]=[];

  const tradier=value(env,"TRADIER_ACCESS_TOKEN");
  status.push(keyedStatus("tradier","Tradier","TRADIER_ACCESS_TOKEN",Boolean(tradier)));
  if(tradier){
    clients.tradier=createTradierClient({
      accessToken:tradier,fetchImpl:options.fetchImpl,now:options.now,
    });
  }

  const twelveData=value(env,"TWELVE_DATA_API_KEY");
  status.push(keyedStatus("twelveData","Twelve Data","TWELVE_DATA_API_KEY",Boolean(twelveData)));
  if(twelveData){
    clients.twelveData=createTwelveDataClient({
      apiKey:twelveData,fetchImpl:options.fetchImpl,now:options.now,
    });
  }

  const finnhub=value(env,"FINNHUB_API_KEY");
  status.push(keyedStatus("finnhub","Finnhub","FINNHUB_API_KEY",Boolean(finnhub)));
  if(finnhub){
    clients.finnhub=createFinnhubClient({
      apiKey:finnhub,fetchImpl:options.fetchImpl,now:options.now,
    });
  }

  const newsToken=value(env,"THE_NEWS_API_TOKEN");
  status.push(keyedStatus("theNewsApi","The News API","THE_NEWS_API_TOKEN",Boolean(newsToken)));
  if(newsToken){
    clients.theNewsApi=createTheNewsApiClient({
      apiToken:newsToken,fetchImpl:options.fetchImpl,now:options.now,
    });
  }

  const currents=value(env,"CURRENTS_API_KEY");
  status.push(keyedStatus("currents","Currents","CURRENTS_API_KEY",Boolean(currents)));
  if(currents){
    clients.currents=createCurrentsClient({
      apiKey:currents,fetchImpl:options.fetchImpl,now:options.now,
    });
  }

  const publicFeedsEnabled=(value(env,"PUBLIC_FEEDS_ENABLED")??"").toLowerCase()==="true";

  status.push({
    id:"gdelt",
    name:"GDELT",
    configured:publicFeedsEnabled,
    missing:publicFeedsEnabled?[]:["PUBLIC_FEEDS_ENABLED=true"],
    access:"free-keyless",
  });
  status.push({
    id:"truthSocial",
    name:"Truth Social public feed",
    configured:publicFeedsEnabled,
    missing:publicFeedsEnabled?[]:["PUBLIC_FEEDS_ENABLED=true"],
    access:"free-keyless",
  });

  if(publicFeedsEnabled){
    clients.gdelt=createGdeltClient({fetchImpl:options.fetchImpl,now:options.now});
    clients.truthSocial=createTruthSocialClient({
      fetchImpl:options.fetchImpl,now:options.now,
    });
  }

  const fmp=value(env,"FMP_API_KEY");
  status.push(keyedStatus(
    "fmp","Financial Modeling Prep","FMP_API_KEY",Boolean(fmp),"optional-free-plan",
  ));
  if(fmp){
    clients.fmp=createFmpClient({
      apiKey:fmp,fetchImpl:options.fetchImpl,now:options.now,
    });
  }

  const fred=value(env,"FRED_API_KEY");
  status.push(keyedStatus("fred","FRED","FRED_API_KEY",Boolean(fred)));
  if(fred){
    clients.fred=createFredClient({
      apiKey:fred,fetchImpl:options.fetchImpl,now:options.now,
    });
  }

  const secUserAgent=value(env,"SEC_USER_AGENT");
  status.push(keyedStatus("sec","SEC EDGAR","SEC_USER_AGENT",Boolean(secUserAgent)));
  if(secUserAgent){
    clients.sec=createSecClient({
      userAgent:secUserAgent,fetchImpl:options.fetchImpl,now:options.now,
    });
  }

  return {clients,status};
}
