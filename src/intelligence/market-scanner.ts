import type { ProviderEnvelope } from "../providers/types.js";

export type ScanAssetType="stock"|"future";
export type ScanDirection="bullish"|"bearish"|"neutral";

export interface MarketScanItem {
  symbol:string;
  assetType:ScanAssetType;
  direction:ScanDirection;
  score:number;
  strength:number;
  price:number|null;
  changePct:number|null;
  rsi14:number|null;
  ema9:number|null;
  ema21:number|null;
  vwap:number|null;
  macdHistogram:number|null;
  relativeVolume:number|null;
  latestTimestamp:string|null;
  reasons:string[];
}

export interface MarketScanFailure {
  symbol:string;
  assetType:ScanAssetType;
  message:string;
}

export interface MarketScanResult {
  generatedAt:string;
  source:string;
  interval:"5min"|"session"|"mixed";
  methodology:string;
  items:MarketScanItem[];
  bullish:MarketScanItem[];
  bearish:MarketScanItem[];
  neutral:MarketScanItem[];
  failures:MarketScanFailure[];
}

export interface MarketScannerBarsClient {
  getTimeSeries(
    symbol:string,
    options?:{
      interval?:string;
      outputsize?:number;
      assetType?:ScanAssetType;
    },
  ):Promise<ProviderEnvelope<unknown>>;
}

export interface ScanMarketRequest {
  stocks:string[];
  futures:string[];
  barsClient:MarketScannerBarsClient;
  sourceName:string;
  now?:()=>Date;
}

interface Bar {
  timestamp:string;
  open:number|null;
  high:number|null;
  low:number|null;
  close:number|null;
  volume:number|null;
}

function numberOrNull(value:unknown):number|null{
  const n=typeof value==="number"
    ?value
    :typeof value==="string"&&value.trim()
      ?Number(value)
      :NaN;
  return Number.isFinite(n)?n:null;
}

function normalizeSymbols(values:string[]):string[]{
  const seen=new Set<string>();
  const result:string[]=[];
  for(const value of values){
    const symbol=value.trim().toUpperCase();
    if(!symbol||seen.has(symbol)) continue;
    seen.add(symbol);
    result.push(symbol);
  }
  return result;
}

function barsFrom(data:unknown):Bar[]{
  if(!Array.isArray(data)) return [];
  return data
    .map((row):Bar|null=>{
      if(!row||typeof row!=="object"||Array.isArray(row)) return null;
      const item=row as Record<string,unknown>;
      if(typeof item.timestamp!=="string"||!item.timestamp.trim()) return null;
      const parsed=Date.parse(item.timestamp);
      if(!Number.isFinite(parsed)) return null;
      return {
        timestamp:new Date(parsed).toISOString(),
        open:numberOrNull(item.open),
        high:numberOrNull(item.high),
        low:numberOrNull(item.low),
        close:numberOrNull(item.close),
        volume:numberOrNull(item.volume),
      };
    })
    .filter((row):row is Bar=>row!=null)
    .sort((a,b)=>Date.parse(a.timestamp)-Date.parse(b.timestamp));
}

function emaSeries(values:number[],period:number):number[]{
  if(values.length===0) return [];
  const multiplier=2/(period+1);
  const result=[values[0]!];
  for(let i=1;i<values.length;i+=1){
    result.push(values[i]!*multiplier+result[i-1]!*(1-multiplier));
  }
  return result;
}

function lastEma(values:number[],period:number):number|null{
  if(values.length<period) return null;
  const series=emaSeries(values,period);
  return series[series.length-1]??null;
}

function rsi(values:number[],period=14):number|null{
  if(values.length<=period) return null;
  let gains=0;
  let losses=0;
  for(let i=values.length-period;i<values.length;i+=1){
    const change=values[i]!-values[i-1]!;
    if(change>=0) gains+=change;
    else losses-=change;
  }
  const averageGain=gains/period;
  const averageLoss=losses/period;
  if(averageLoss===0) return averageGain===0?50:100;
  const rs=averageGain/averageLoss;
  return 100-(100/(1+rs));
}

function macdHistogram(values:number[]):number|null{
  if(values.length<35) return null;
  const fast=emaSeries(values,12);
  const slow=emaSeries(values,26);
  const macd=values.map((_,index)=>fast[index]!-slow[index]!);
  const signal=emaSeries(macd,9);
  const last=macd[macd.length-1];
  const lastSignal=signal[signal.length-1];
  return last==null||lastSignal==null?null:last-lastSignal;
}

function round(value:number|null,digits=2):number|null{
  if(value==null||!Number.isFinite(value)) return null;
  const scale=10**digits;
  return Math.round(value*scale)/scale;
}

function average(values:number[]):number|null{
  if(values.length===0) return null;
  return values.reduce((sum,value)=>sum+value,0)/values.length;
}

function classify(
  symbol:string,
  assetType:ScanAssetType,
  rawBars:Bar[],
):MarketScanItem{
  const usable=rawBars.filter((bar)=>bar.close!=null);
  const closes=usable.map((bar)=>bar.close as number);
  const latest=usable[usable.length-1]??null;
  const first=usable[0]??null;
  const price=latest?.close??null;
  const ema9=lastEma(closes,9);
  const ema21=lastEma(closes,21);
  const rsi14=rsi(closes,14);
  const macdHist=macdHistogram(closes);

  let pv=0;
  let volume=0;
  for(const bar of usable){
    if(bar.volume==null||bar.volume<=0||bar.close==null) continue;
    const typical=
      bar.high!=null&&bar.low!=null
        ?(bar.high+bar.low+bar.close)/3
        :bar.close;
    pv+=typical*bar.volume;
    volume+=bar.volume;
  }
  const vwap=volume>0?pv/volume:null;

  const start=first?.close??null;
  const changePct=
    price!=null&&start!=null&&start!==0
      ?((price-start)/start)*100
      :null;

  const volumes=usable
    .map((bar)=>bar.volume)
    .filter((value):value is number=>value!=null&&value>=0);
  const latestVolume=volumes[volumes.length-1]??null;
  const baseline=average(volumes.slice(Math.max(0,volumes.length-21),-1));
  const relativeVolume=
    latestVolume!=null&&baseline!=null&&baseline>0
      ?latestVolume/baseline
      :null;

  let score=0;
  const reasons:string[]=[];

  if(price!=null&&ema9!=null&&ema21!=null){
    if(price>ema9&&ema9>ema21){
      score+=25;
      reasons.push("Price is above EMA 9 with EMA 9 above EMA 21.");
    }else if(price<ema9&&ema9<ema21){
      score-=25;
      reasons.push("Price is below EMA 9 with EMA 9 below EMA 21.");
    }
  }

  if(price!=null&&vwap!=null){
    if(price>vwap){
      score+=15;
      reasons.push("Price is trading above intraday VWAP.");
    }else if(price<vwap){
      score-=15;
      reasons.push("Price is trading below intraday VWAP.");
    }
  }

  if(macdHist!=null){
    if(macdHist>0){
      score+=15;
      reasons.push("MACD histogram is positive.");
    }else if(macdHist<0){
      score-=15;
      reasons.push("MACD histogram is negative.");
    }
  }

  if(rsi14!=null){
    if(rsi14>=55&&rsi14<=72){
      score+=15;
      reasons.push("RSI 14 shows constructive bullish momentum.");
    }else if(rsi14>=28&&rsi14<=45){
      score-=15;
      reasons.push("RSI 14 shows bearish momentum.");
    }else if(rsi14>72){
      score+=5;
      reasons.push("RSI 14 is strong but extended/overbought.");
    }else if(rsi14<28){
      score-=5;
      reasons.push("RSI 14 is weak but extended/oversold.");
    }
  }

  if(changePct!=null){
    if(changePct>=0.25){
      score+=15;
      reasons.push("The 5-minute lookback move is positive.");
    }else if(changePct<=-0.25){
      score-=15;
      reasons.push("The 5-minute lookback move is negative.");
    }else if(changePct>0){
      score+=5;
    }else if(changePct<0){
      score-=5;
    }
  }

  if(relativeVolume!=null&&relativeVolume>=1.25&&changePct!=null){
    if(changePct>0){
      score+=10;
      reasons.push("Latest volume is elevated while price is advancing.");
    }else if(changePct<0){
      score-=10;
      reasons.push("Latest volume is elevated while price is declining.");
    }
  }

  score=Math.max(-100,Math.min(100,Math.round(score)));
  const direction:ScanDirection=score>=25?"bullish":score<=-25?"bearish":"neutral";
  if(reasons.length===0) reasons.push("No decisive intraday technical alignment was detected.");

  return {
    symbol,
    assetType,
    direction,
    score,
    strength:Math.abs(score),
    price:round(price),
    changePct:round(changePct),
    rsi14:round(rsi14),
    ema9:round(ema9),
    ema21:round(ema21),
    vwap:round(vwap),
    macdHistogram:round(macdHist,4),
    relativeVolume:round(relativeVolume),
    latestTimestamp:latest?.timestamp??null,
    reasons,
  };
}

export interface DailyStockBar {
  symbol:string;
  timestamp:string;
  open:number|null;
  high:number|null;
  low:number|null;
  close:number|null;
  volume:number|null;
  vwap:number|null;
}

export function scanDailyStocks(rows:DailyStockBar[]):MarketScanItem[]{
  return rows.map(row=>{
    const open=row.open;
    const close=row.close;
    const high=row.high;
    const low=row.low;
    const vwap=row.vwap;
    const changePct=
      open!=null&&close!=null&&open!==0
        ?((close-open)/open)*100
        :null;
    const rangePosition=
      close!=null&&high!=null&&low!=null&&high>low
        ?(close-low)/(high-low)
        :null;

    let score=0;
    const reasons:string[]=[];

    if(open!=null&&close!=null){
      if(close>open){
        score+=25;
        reasons.push("Closed above the session open.");
      }else if(close<open){
        score-=25;
        reasons.push("Closed below the session open.");
      }
    }

    if(close!=null&&vwap!=null){
      if(close>vwap){
        score+=20;
        reasons.push("Closed above session VWAP.");
      }else if(close<vwap){
        score-=20;
        reasons.push("Closed below session VWAP.");
      }
    }

    if(rangePosition!=null){
      if(rangePosition>=0.7){
        score+=20;
        reasons.push("Closed in the upper part of the session range.");
      }else if(rangePosition<=0.3){
        score-=20;
        reasons.push("Closed in the lower part of the session range.");
      }
    }

    if(changePct!=null){
      if(changePct>=1.5)score+=20;
      else if(changePct>=0.5)score+=10;
      else if(changePct<=-1.5)score-=20;
      else if(changePct<=-0.5)score-=10;
      if(Math.abs(changePct)>=0.5){
        reasons.push(
          "Session move was "+(changePct>0?"positive ":"negative ")+
          Math.abs(changePct).toFixed(2)+"%.",
        );
      }
    }

    score=Math.max(-100,Math.min(100,Math.round(score)));
    const direction:ScanDirection=
      score>=25?"bullish":score<=-25?"bearish":"neutral";
    if(reasons.length===0){
      reasons.push("Latest available session did not show a decisive directional setup.");
    }

    return {
      symbol:row.symbol,
      assetType:"stock" as const,
      direction,
      score,
      strength:Math.abs(score),
      price:round(close),
      changePct:round(changePct),
      rsi14:null,
      ema9:null,
      ema21:null,
      vwap:round(vwap),
      macdHistogram:null,
      relativeVolume:null,
      latestTimestamp:row.timestamp,
      reasons,
    };
  }).sort((a,b)=>b.strength-a.strength||a.symbol.localeCompare(b.symbol));
}

async function inBatches<T,R>(
  values:T[],
  size:number,
  task:(value:T)=>Promise<R>,
):Promise<PromiseSettledResult<R>[]>{
  const results:PromiseSettledResult<R>[]=[];
  for(let index=0;index<values.length;index+=size){
    const batch=values.slice(index,index+size);
    results.push(...await Promise.allSettled(batch.map(task)));
  }
  return results;
}

export async function scanMarket(request:ScanMarketRequest):Promise<MarketScanResult>{
  const now=request.now??(()=>new Date());
  const assets=[
    ...normalizeSymbols(request.stocks).map(symbol=>({symbol,assetType:"stock" as const})),
    ...normalizeSymbols(request.futures).map(symbol=>({symbol,assetType:"future" as const})),
  ];

  const settled=await inBatches(assets,4,async(asset)=>{
    const envelope=await request.barsClient.getTimeSeries(asset.symbol,{
      interval:"5m",
      outputsize:100,
      assetType:asset.assetType,
    });
    const bars=barsFrom(envelope.data);
    if(bars.length<2) throw new Error("insufficient 5-minute bar data");
    return classify(asset.symbol,asset.assetType,bars);
  });

  const items:MarketScanItem[]=[];
  const failures:MarketScanFailure[]=[];
  settled.forEach((result,index)=>{
    const asset=assets[index]!;
    if(result.status==="fulfilled") items.push(result.value);
    else failures.push({
      symbol:asset.symbol,
      assetType:asset.assetType,
      message:result.reason instanceof Error?result.reason.message:String(result.reason),
    });
  });

  items.sort((a,b)=>b.strength-a.strength||a.symbol.localeCompare(b.symbol));
  const bullish=items.filter(item=>item.direction==="bullish");
  const bearish=items.filter(item=>item.direction==="bearish");
  const neutral=items.filter(item=>item.direction==="neutral");

  return {
    generatedAt:now().toISOString(),
    source:request.sourceName,
    interval:"5min",
    methodology:
      "Directional score derived from 5-minute EMA 9/21 alignment, VWAP, MACD histogram, RSI 14, lookback price change and relative volume. Score is a signal-strength index, not a probability or trade instruction.",
    items,
    bullish,
    bearish,
    neutral,
    failures,
  };
}
