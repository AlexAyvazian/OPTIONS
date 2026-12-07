import { createAnalyzeHandler } from "../api/analyze.js";
import { createMonitorHandler } from "../api/monitor.js";
import type { Environment } from "../config/provider-runtime.js";

type WorkerEnvironment=Environment & {
  OPTIONGUARD_GATEWAY_SECRET?:string;
};

function json(body:unknown,status:number):Response{
  return new Response(JSON.stringify(body),{
    status,
    headers:{
      "content-type":"application/json; charset=utf-8",
      "cache-control":"no-store",
    },
  });
}

const worker={
  async fetch(request:Request,env:WorkerEnvironment):Promise<Response>{
    const url=new URL(request.url);

    if(url.pathname==="/health"){
      return json({status:"ok",service:"optionguard-gateway"},200);
    }

    if(url.pathname!=="/api/analyze"&&url.pathname!=="/api/monitor"){
      return json({error:"not found"},404);
    }

    const expected=env.OPTIONGUARD_GATEWAY_SECRET?.trim();
    if(!expected){
      return json({error:"gateway secret is not configured"},503);
    }

    const supplied=request.headers.get("x-optionguard-gateway-secret")||"";
    if(supplied!==expected){
      return json({error:"unauthorized"},401);
    }

    const handler=
      url.pathname==="/api/monitor"
        ?createMonitorHandler(env)
        :createAnalyzeHandler(env);
    return handler(request);
  },
};

export default worker;
