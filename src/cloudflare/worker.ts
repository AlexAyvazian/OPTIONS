import { createAnalyzeHandler } from "../api/analyze.js";
import { createMonitorHandler } from "../api/monitor.js";
import { createScanHandler } from "../api/scan.js";
import { createPulseHandler } from "../api/pulse.js";
import { createExtendedWallHandler } from "../api/extended-wall.js";
import { createMarketHandler } from "../api/market.js";
import type { Environment } from "../config/provider-runtime.js";

type WorkerEnvironment=Environment & {
  OPTIONGUARD_GATEWAY_SECRET?:string;
  OPTIONGUARD_ALLOWED_ORIGIN?:string;
};

function json(body:unknown,status:number,headers:HeadersInit={}):Response{
  return new Response(JSON.stringify(body),{
    status,
    headers:{
      "content-type":"application/json; charset=utf-8",
      "cache-control":"no-store",
      ...headers,
    },
  });
}

function allowedOrigin(request:Request,env:WorkerEnvironment):string|null{
  const configured=env.OPTIONGUARD_ALLOWED_ORIGIN?.trim();
  const origin=request.headers.get("origin")?.trim();
  return configured&&origin===configured?origin:null;
}

function corsHeaders(origin:string):HeadersInit{
  return {
    "access-control-allow-origin":origin,
    "access-control-allow-methods":"GET, OPTIONS",
    "access-control-allow-headers":"Accept, Content-Type",
    "access-control-max-age":"86400",
    "vary":"Origin",
  };
}

function withCors(response:Response,origin:string|null):Response{
  if(!origin)return response;
  const headers=new Headers(response.headers);
  for(const [name,value] of Object.entries(corsHeaders(origin))){
    headers.set(name,String(value));
  }
  return new Response(response.body,{status:response.status,statusText:response.statusText,headers});
}

const worker={
  async fetch(request:Request,env:WorkerEnvironment):Promise<Response>{
    const url=new URL(request.url);
    const browserOrigin=allowedOrigin(request,env);

    if(request.method.toUpperCase()==="OPTIONS"){
      if(!browserOrigin)return json({error:"origin not allowed"},403);
      return new Response(null,{status:204,headers:corsHeaders(browserOrigin)});
    }

    if(url.pathname==="/health"){
      return withCors(json({status:"ok",service:"optionguard-gateway"},200),browserOrigin);
    }

    if(url.pathname!=="/api/analyze"&&url.pathname!=="/api/monitor"&&url.pathname!=="/api/scan"&&url.pathname!=="/api/pulse"&&url.pathname!=="/api/wall"&&url.pathname!=="/api/market"){
      return withCors(json({error:"not found"},404),browserOrigin);
    }

    if(!browserOrigin){
      const expected=env.OPTIONGUARD_GATEWAY_SECRET?.trim();
      if(!expected){
        return json({error:"gateway secret is not configured"},503);
      }

      const supplied=request.headers.get("x-optionguard-gateway-secret")||"";
      if(supplied!==expected){
        return json({error:"unauthorized"},401);
      }
    }

    const handler=
      url.pathname==="/api/monitor"
        ?createMonitorHandler(env)
        :url.pathname==="/api/scan"
          ?createScanHandler(env)
          :url.pathname==="/api/pulse"
            ?createPulseHandler(env)
            :url.pathname==="/api/wall"
              ?createExtendedWallHandler(env)
              :url.pathname==="/api/market"
                ?createMarketHandler(env)
                :createAnalyzeHandler(env);
    return withCors(await handler(request),browserOrigin);
  },
};

export default worker;
