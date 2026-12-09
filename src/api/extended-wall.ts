import type { Environment } from "../config/provider-runtime.js";
import {
  collectExtendedWall,
  type ExtendedWallOptions,
  type ExtendedWallScope,
} from "../providers/extended-wall.js";

export type ExtendedWallHandler=(request:Request)=>Promise<Response>;

const SCOPES=new Set<ExtendedWallScope>(["fast","news","macro","daily"]);

function json(body:unknown,status=200,cacheControl="no-store"):Response{
  return new Response(JSON.stringify(body),{
    status,
    headers:{
      "content-type":"application/json; charset=utf-8",
      "cache-control":cacheControl,
    },
  });
}

export function createExtendedWallHandler(
  env:Environment,
  options:ExtendedWallOptions={},
):ExtendedWallHandler{
  return async(request)=>{
    if(request.method.toUpperCase()!=="GET"){
      return json({error:"method not allowed"},405);
    }

    const url=new URL(request.url);
    const rawScope=(url.searchParams.get("scope")??"fast").toLowerCase();
    if(!SCOPES.has(rawScope as ExtendedWallScope)){
      return json({error:"scope must be fast, news, macro, or daily"},400);
    }

    const scope=rawScope as ExtendedWallScope;
    const result=await collectExtendedWall(env,scope,options);
    const maxAge=scope==="fast"
      ?120
      :scope==="news"
        ?900
        :scope==="macro"
          ?3600
          :21600;

    return json(result,200,"public, max-age="+maxAge+", stale-while-revalidate="+maxAge);
  };
}
