import { createAnalyzeHandler } from "../api/analyze.js";
import { createScanHandler } from "../api/scan.js";
import { createPulseHandler } from "../api/pulse.js";
import { createExtendedWallHandler } from "../api/extended-wall.js";
import { createMarketHandler } from "../api/market.js";
import type {
  Environment,
  ProviderRuntimeOptions,
} from "../config/provider-runtime.js";
import { APP_CSS, APP_HTML, APP_JS } from "./assets.js";

export type AppRequestHandler=(request:Request)=>Promise<Response>;

function textResponse(
  body:string,
  contentType:string,
  status=200,
):Response{
  return new Response(body,{
    status,
    headers:{"content-type":contentType,"cache-control":"no-store"},
  });
}

function jsonResponse(body:unknown,status:number):Response{
  return new Response(JSON.stringify(body),{
    status,
    headers:{
      "content-type":"application/json; charset=utf-8",
      "cache-control":"no-store",
    },
  });
}

function value(env:Environment,key:string):string|undefined{
  const candidate=env[key]?.trim();
  return candidate?candidate:undefined;
}

export function createAppRequestHandler(
  env:Environment,
  options:ProviderRuntimeOptions={},
):AppRequestHandler{
  const analyzeHandler=createAnalyzeHandler(env,options);
  const scanHandler=createScanHandler(env,options);
  const pulseHandler=createPulseHandler(env,options);
  const extendedWallHandler=createExtendedWallHandler(env,options);
  const marketHandler=createMarketHandler(env,options);
  const gatewayUrl=value(env,"OPTIONGUARD_GATEWAY_URL");
  const gatewaySecret=value(env,"OPTIONGUARD_GATEWAY_SECRET");
  const fetchImpl=options.fetchImpl??fetch;

  async function proxyGateway(request:Request):Promise<Response>{
    if(!gatewayUrl){
      const localPath=new URL(request.url).pathname;
      if(localPath==="/api/analyze") return analyzeHandler(request);
      if(localPath==="/api/scan") return scanHandler(request);
      if(localPath==="/api/pulse") return pulseHandler(request);
      if(localPath==="/api/wall") return extendedWallHandler(request);
      if(localPath==="/api/market") return marketHandler(request);
      const { createMonitorHandler }=await import("../api/monitor.js");
      return createMonitorHandler(env,options)(request);
    }
    if(!gatewaySecret){
      return jsonResponse({error:"OPTIONGUARD_GATEWAY_SECRET is required when OPTIONGUARD_GATEWAY_URL is configured"},500);
    }

    let target:URL;
    try{
      const incoming=new URL(request.url);
      const base=new URL(gatewayUrl);
      target=new URL(incoming.pathname+incoming.search,base);
    }catch{
      return jsonResponse({error:"OPTIONGUARD_GATEWAY_URL is invalid"},500);
    }

    try{
      return await fetchImpl(target,{
        method:request.method,
        headers:{
          Accept:"application/json",
          "x-optionguard-gateway-secret":gatewaySecret,
        },
      });
    }catch(error){
      return jsonResponse({
        error:"Cloudflare gateway request failed",
        detail:error instanceof Error?error.message:String(error),
      },502);
    }
  }

  return async(request)=>{
    const url=new URL(request.url);

    if(url.pathname==="/api/analyze"||url.pathname==="/api/monitor"||url.pathname==="/api/scan"||url.pathname==="/api/pulse"||url.pathname==="/api/wall"||url.pathname==="/api/market"){
      return proxyGateway(request);
    }

    if(
      request.method.toUpperCase()==="GET"&&
      (url.pathname==="/"||url.pathname==="/index.html")
    ){
      return textResponse(APP_HTML,"text/html; charset=utf-8");
    }

    if(request.method.toUpperCase()==="GET"&&url.pathname==="/styles.css"){
      return textResponse(APP_CSS,"text/css; charset=utf-8");
    }

    if(request.method.toUpperCase()==="GET"&&url.pathname==="/app.js"){
      return textResponse(APP_JS,"text/javascript; charset=utf-8");
    }

    if(request.method.toUpperCase()==="GET"&&url.pathname==="/health"){
      return jsonResponse({status:"ok",service:"optionguard"},200);
    }

    return jsonResponse({error:"not found"},404);
  };
}
