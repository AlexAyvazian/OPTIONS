import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import {
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type SortingState,
} from "@tanstack/react-table";
import {
  Background,
  Controls,
  ReactFlow,
  type Edge,
  type Node,
} from "@xyflow/react";
import * as echarts from "echarts";
import { apiUrl } from "./api.js";
import { ExtendedIntelligencePanels } from "./ExtendedIntelligencePanels.js";
import {
  CandlestickSeries,
  ColorType,
  LineSeries,
  createChart,
  type UTCTimestamp,
} from "lightweight-charts";

type ScanDirection="bullish"|"bearish"|"neutral";
type ScanItem={
  symbol:string;
  assetType:"stock"|"future";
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
};

type ProviderStatus={
  id:string;
  name:string;
  configured:boolean;
  missing:string[];
  access:string;
  detail?:string;
};

type ScanResponse={
  providerStatus:ProviderStatus[];
  result:{
    generatedAt:string;
    source:string;
    interval:string;
    methodology:string;
    items:ScanItem[];
    bullish:ScanItem[];
    bearish:ScanItem[];
    neutral:ScanItem[];
    failures:Array<{symbol:string;assetType:string;message:string}>;
  };
};

type PulsePost={
  id?:string;
  url?:string;
  text?:string;
  content?:string;
  createdAt?:string;
  created_at?:string;
  account?:{display_name?:string;username?:string};
  author?:string;
  [key:string]:unknown;
};

type PulseGovernmentItem={
  source:string;
  title:string;
  summary?:string|null;
  url?:string|null;
  publishedAt?:string|null;
  topics:string[];
  affectedAssets:string[];
};

type PulseNode={
  id:string;
  label:string;
  type:"source"|"event"|"topic"|"asset";
  group:"social"|"government";
};
type PulseEdge={source:string;target:string;kind:string};

type PulseResponse={
  generatedAt:string;
  social:{
    posts:PulsePost[];
    events:Array<{
      source:string;
      rawText:string;
      authorHandle:string|null;
      url:string|null;
      publishedAt:string|null;
      topics:string[];
      affectedAssets:string[];
      severity:string;
    }>;
    highestSeverity:string;
  };
  government:{
    items:PulseGovernmentItem[];
    feeds:Array<{source:string;ok:boolean;count:number;error?:string|null}>;
  };
  network:{nodes:PulseNode[];edges:PulseEdge[]};
  failures:Array<{source:string;message:string}>;
};

type TradePlan={
  symbol:string;
  action:"enter"|"wait"|"reject";
  direction:"bullish"|"bearish"|"neutral";
  confidence:number;
  contract:null|{
    source:string;
    symbol:string|null;
    type:"call"|"put";
    strike:number;
    expiration:string|null;
    ask:number;
    bid:number|null;
    spreadPct:number|null;
    delta:number|null;
    iv:number|null;
    theta:number|null;
    maxLossPerContract:number;
    breakeven:number;
    selectionScore:number|null;
  };
  expectedMove:null|{
    dte:number;
    move:number;
    movePct:number;
    lower:number;
    upper:number;
  };
  breakevenProbability:null|{
    probabilityPct:number;
    threshold:number;
  };
  entryUnderlying:number|null;
  stopUnderlying:number|null;
  targetUnderlying:number|null;
  reasons:string[];
  warnings:string[];
  missing:string[];
};

type AnalyzeResponse={
  providerStatus:ProviderStatus[];
  snapshot:{
    evidence:Array<{
      source:string;
      category:string;
      retrievedAt:string;
      data:unknown;
    }>;
  };
  analysis:{
    synthesis:{
      bias:"bullish"|"bearish"|"mixed"|"neutral";
      confidence:number;
      conflict:boolean;
    };
  };
  tradePlan:TradePlan;
  options:{
    sources:Array<{
      source:string;
      contractCount:number;
      callCount:number;
      putCount:number;
      totalVolume:number|null;
      totalOpenInterest:number|null;
      putCallVolumeRatio:number|null;
      putCallOpenInterestRatio:number|null;
      medianSpreadPct:number|null;
      liquidity:string;
      bestCallScore:number|null;
      bestPutScore:number|null;
    }>;
  };
  news?:{
    events?:Array<{headline?:string;title?:string;url?:string;source?:string}>;
  };
};

type TracePoint={time:number;value:number};
type MarketBar={
  timestamp:string;
  open:number;
  high:number;
  low:number;
  close:number;
  volume:number|null;
};

type MarketResponse={
  generatedAt:string;
  symbol:string;
  bars:MarketBar[];
  quote:null|{
    price:number;
    change:number|null;
    changePct:number|null;
    open:number|null;
    high:number|null;
    low:number|null;
    previousClose:number|null;
    timestamp:string|null;
  };
  failures:Array<{source:string;operation:string;message:string;status?:number}>;
};

function marketBarsFromAnalysis(analysis:AnalyzeResponse|null):MarketBar[]{
  const evidence=analysis?.snapshot?.evidence??[];
  const envelope=evidence.find((item)=>item.category==="market-bars"&&Array.isArray(item.data));
  if(!envelope||!Array.isArray(envelope.data))return [];

  return envelope.data.flatMap((value)=>{
    if(value==null||typeof value!=="object"||Array.isArray(value))return [];
    const row=value as Record<string,unknown>;
    const timestamp=typeof row.timestamp==="string"?row.timestamp:"";
    const parsed=Date.parse(timestamp);
    const numbers=["open","high","low","close"].map((key)=>{
      const value=row[key];
      const number=typeof value==="number"?value:typeof value==="string"?Number(value):NaN;
      return Number.isFinite(number)?number:null;
    });
    if(!Number.isFinite(parsed)||numbers.some((number)=>number==null))return [];
    const volumeRaw=row.volume;
    const volume=typeof volumeRaw==="number"
      ?volumeRaw
      :typeof volumeRaw==="string"&&volumeRaw.trim()
        ?Number(volumeRaw)
        :null;
    return [{
      timestamp:new Date(parsed).toISOString(),
      open:numbers[0] as number,
      high:numbers[1] as number,
      low:numbers[2] as number,
      close:numbers[3] as number,
      volume:Number.isFinite(volume)?volume:null,
    }];
  }).sort((a,b)=>Date.parse(a.timestamp)-Date.parse(b.timestamp));
}

const formatNumber=(value:number|null,digits=2)=>
  value==null||!Number.isFinite(value)?"—":value.toLocaleString(undefined,{
    maximumFractionDigits:digits,
    minimumFractionDigits:digits,
  });

const formatSigned=(value:number|null,digits=2)=>
  value==null||!Number.isFinite(value)
    ?"—"
    :`${value>=0?"+":""}${value.toFixed(digits)}%`;

const directionClass=(direction:ScanDirection)=>`is-${direction}`;

function usePolling<T>(url:string,intervalMs:number){
  const [data,setData]=useState<T|null>(null);
  const [error,setError]=useState<string|null>(null);
  const [updatedAt,setUpdatedAt]=useState<Date|null>(null);

  useEffect(()=>{
    let cancelled=false;
    let controller:AbortController|null=null;

    const load=async()=>{
      controller?.abort();
      controller=new AbortController();
      try{
        const response=await fetch(apiUrl(url),{
          headers:{Accept:"application/json"},
          signal:controller.signal,
          cache:"no-store",
        });
        if(!response.ok) throw new Error(`${response.status} ${response.statusText}`);
        const body=await response.json() as T;
        if(cancelled) return;
        setData(body);
        setError(null);
        setUpdatedAt(new Date());
      }catch(reason){
        if(cancelled||controller?.signal.aborted) return;
        setError(reason instanceof Error?reason.message:String(reason));
      }
    };

    void load();
    const timer=window.setInterval(()=>void load(),intervalMs);
    return ()=>{
      cancelled=true;
      controller?.abort();
      window.clearInterval(timer);
    };
  },[url,intervalMs]);

  return {data,error,updatedAt};
}

function LiveDot({ok=true}:{ok?:boolean}){
  return <span className={`live-dot ${ok?"is-ok":"is-error"}`} aria-hidden="true"/>;
}

function Panel({
  title,
  eyebrow,
  children,
  className="",
  status,
}:{
  title:string;
  eyebrow?:string;
  children:ReactNode;
  className?:string;
  status?:React.ReactNode;
}){
  return (
    <section className={`intel-panel ${className}`}>
      <header className="intel-panel-head">
        <div>
          {eyebrow&&<div className="intel-eyebrow">{eyebrow}</div>}
          <h2>{title}</h2>
        </div>
        {status&&<div className="intel-panel-status">{status}</div>}
      </header>
      <div className="intel-panel-body">{children}</div>
    </section>
  );
}

function TickerRail({items}:{items:ScanItem[]}){
  if(items.length===0){
    return (
      <div className="ticker-rail is-loading">
        {Array.from({length:10},(_,index)=><span key={index} className="ticker-skeleton"/>)}
      </div>
    );
  }
  return (
    <div className="ticker-rail" aria-label="Live market scanner ticker">
      <div className="ticker-track">
        {[...items,...items].map((item,index)=>(
          <div className="ticker-item" key={`${item.symbol}-${index}`}>
            <span className="ticker-symbol">{item.symbol}</span>
            <span className="ticker-price">{formatNumber(item.price)}</span>
            <span className={`ticker-change ${directionClass(item.direction)}`}>
              {formatSigned(item.changePct)}
            </span>
            <span className={`signal-pip ${directionClass(item.direction)}`}>{item.score}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function ScannerTable({
  items,
  onFocus,
  focusSymbol,
}:{
  items:ScanItem[];
  onFocus:(symbol:string)=>void;
  focusSymbol:string|null;
}){
  const [sorting,setSorting]=useState<SortingState>([{id:"strength",desc:true}]);
  const columns=useMemo<ColumnDef<ScanItem>[]>(()=>[
    {
      accessorKey:"symbol",
      header:"SYMBOL",
      cell:({row})=>(
        <button
          className={`symbol-button ${row.original.symbol===focusSymbol?"is-active":""}`}
          onClick={()=>onFocus(row.original.symbol)}
        >
          {row.original.symbol}
          <small>{row.original.assetType==="future"?"FUT":"EQ"}</small>
        </button>
      ),
    },
    {
      accessorKey:"direction",
      header:"SIGNAL",
      cell:({getValue})=>{
        const value=getValue<ScanDirection>();
        return <span className={`direction-badge ${directionClass(value)}`}>{value.toUpperCase()}</span>;
      },
    },
    {
      accessorKey:"score",
      header:"SCORE",
      cell:({getValue})=><strong className="mono">{getValue<number>()}</strong>,
    },
    {
      accessorKey:"strength",
      header:"POWER",
      cell:({getValue})=>(
        <div className="strength-meter">
          <span style={{"--strength":`${getValue<number>()}%`} as CSSProperties}/>
          <em>{getValue<number>()}</em>
        </div>
      ),
    },
    {
      accessorKey:"price",
      header:"PRICE",
      cell:({getValue})=><span className="mono">{formatNumber(getValue<number|null>())}</span>,
    },
    {
      accessorKey:"changePct",
      header:"MOVE",
      cell:({row})=>(
        <span className={`mono move-value ${directionClass(row.original.direction)}`}>
          {formatSigned(row.original.changePct)}
        </span>
      ),
    },
    {
      accessorKey:"rsi14",
      header:"RSI",
      cell:({getValue})=><span className="mono">{formatNumber(getValue<number|null>(),1)}</span>,
    },
    {
      accessorKey:"relativeVolume",
      header:"REL VOL",
      cell:({getValue})=><span className="mono">{formatNumber(getValue<number|null>(),2)}</span>,
    },
  ],[focusSymbol,onFocus]);

  const table=useReactTable({
    data:items,
    columns,
    state:{sorting},
    onSortingChange:setSorting,
    getCoreRowModel:getCoreRowModel(),
    getSortedRowModel:getSortedRowModel(),
  });

  return (
    <div className="scanner-table-wrap">
      <table className="scanner-table">
        <thead>
          {table.getHeaderGroups().map((group)=>(
            <tr key={group.id}>
              {group.headers.map((header)=>(
                <th key={header.id}>
                  {header.isPlaceholder?null:(
                    <button
                      className="table-sort"
                      onClick={header.column.getToggleSortingHandler()}
                    >
                      {flexRender(header.column.columnDef.header,header.getContext())}
                      {header.column.getIsSorted()==="asc"?" ↑":header.column.getIsSorted()==="desc"?" ↓":""}
                    </button>
                  )}
                </th>
              ))}
            </tr>
          ))}
        </thead>
        <tbody>
          {table.getRowModel().rows.map((row)=>(
            <tr
              key={row.id}
              className={row.original.symbol===focusSymbol?"is-focused":""}
              onDoubleClick={()=>onFocus(row.original.symbol)}
            >
              {row.getVisibleCells().map((cell)=>(
                <td key={cell.id}>{flexRender(cell.column.columnDef.cell,cell.getContext())}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {items.length===0&&<div className="panel-empty">Scanner is establishing the first market snapshot…</div>}
    </div>
  );
}

function SignalBars({items}:{items:ScanItem[]}){
  const ref=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    if(!ref.current) return;
    const chart=echarts.init(ref.current,undefined,{renderer:"canvas"});
    const top=items.slice(0,12);
    chart.setOption({
      animationDuration:450,
      backgroundColor:"transparent",
      grid:{left:42,right:14,top:12,bottom:28},
      xAxis:{
        type:"category",
        data:top.map((item)=>item.symbol),
        axisLine:{lineStyle:{color:"rgba(255,255,255,.12)"}},
        axisTick:{show:false},
        axisLabel:{color:"rgba(255,255,255,.58)",fontFamily:"ui-monospace",fontSize:10},
      },
      yAxis:{
        type:"value",
        min:-100,
        max:100,
        splitLine:{lineStyle:{color:"rgba(255,255,255,.055)"}},
        axisLabel:{color:"rgba(255,255,255,.36)",fontSize:9},
      },
      tooltip:{trigger:"axis",backgroundColor:"rgba(5,5,7,.94)",borderColor:"rgba(255,255,255,.18)",textStyle:{color:"#fff"}},
      series:[{
        type:"bar",
        data:top.map((item)=>({
          value:item.score,
          itemStyle:{
            color:item.direction==="bullish"?"#4de6a8":item.direction==="bearish"?"#ff6175":"#d9c46d",
            borderRadius:item.score>=0?[4,4,0,0]:[0,0,4,4],
          },
        })),
        barMaxWidth:22,
      }],
    });
    const observer=new ResizeObserver(()=>chart.resize());
    observer.observe(ref.current);
    return ()=>{
      observer.disconnect();
      chart.dispose();
    };
  },[items]);
  return <div className="signal-chart" ref={ref}/>;
}

function LiveTrace({
  symbol,
  bars,
  points,
}:{
  symbol:string|null;
  bars:MarketBar[];
  points:TracePoint[];
}){
  const ref=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    if(!ref.current)return;
    const chart=createChart(ref.current,{
      autoSize:true,
      layout:{
        background:{type:ColorType.Solid,color:"transparent"},
        textColor:"rgba(255,255,255,.52)",
        fontFamily:"-apple-system,BlinkMacSystemFont,system-ui,sans-serif",
        fontSize:10,
      },
      grid:{
        vertLines:{color:"rgba(255,255,255,.045)"},
        horzLines:{color:"rgba(255,255,255,.045)"},
      },
      rightPriceScale:{borderColor:"rgba(255,255,255,.10)"},
      timeScale:{
        borderColor:"rgba(255,255,255,.10)",
        timeVisible:true,
        secondsVisible:false,
      },
      crosshair:{
        vertLine:{color:"rgba(255,255,255,.25)"},
        horzLine:{color:"rgba(255,255,255,.25)"},
      },
    });

    if(bars.length>=2){
      const series=chart.addSeries(CandlestickSeries,{
        upColor:"#4de6a8",
        downColor:"#ff6175",
        wickUpColor:"#4de6a8",
        wickDownColor:"#ff6175",
        borderVisible:false,
        priceLineVisible:true,
      });
      series.setData(bars.map((bar)=>({
        time:Math.floor(Date.parse(bar.timestamp)/1000) as UTCTimestamp,
        open:bar.open,
        high:bar.high,
        low:bar.low,
        close:bar.close,
      })));
    }else{
      const series=chart.addSeries(LineSeries,{
        color:"#f4f6f8",
        lineWidth:2,
        priceLineVisible:true,
        lastValueVisible:true,
      });
      series.setData(points.map((point)=>({
        time:Math.floor(point.time/1000) as UTCTimestamp,
        value:point.value,
      })));
    }

    chart.timeScale().fitContent();
    return ()=>chart.remove();
  },[bars,points]);

  const usingCandles=bars.length>=2;
  return (
    <div className="trace-wrap">
      <div className="trace-label">
        <span>{symbol??"—"}</span>
        <small>{usingCandles?"5-MINUTE MARKET BARS · CONNECTED PROVIDER":"LIVE SNAPSHOT TRACE · ACTUAL POLLED PRICES"}</small>
      </div>
      <div className="trace-chart" ref={ref}/>
      {!usingCandles&&points.length<2&&(
        <div className="trace-placeholder">Building price history from incoming live evidence…</div>
      )}
    </div>
  );
}

function NetworkGraph({network}:{network:PulseResponse["network"]|null}){
  const graph=useMemo(()=>{
    const allNodes=network?.nodes??[];
    const allEdges=network?.edges??[];
    const byId=new Map(allNodes.map((node)=>[node.id,node]));

    const socialEvents=allNodes
      .filter((node)=>node.type==="event"&&node.group==="social")
      .slice(0,3);
    const governmentEvents=allNodes
      .filter((node)=>node.type==="event"&&node.group==="government")
      .slice(0,Math.max(0,8-socialEvents.length));
    const events=[...socialEvents,...governmentEvents];
    const eventIds=new Set(events.map((node)=>node.id));

    const sourceIds:string[]=[];
    for(const edge of allEdges){
      if(!eventIds.has(edge.target))continue;
      const node=byId.get(edge.source);
      if(node?.type==="source"&&!sourceIds.includes(node.id))sourceIds.push(node.id);
      if(sourceIds.length>=3)break;
    }

    const topicIds:string[]=[];
    for(const edge of allEdges){
      if(!eventIds.has(edge.source))continue;
      const node=byId.get(edge.target);
      if(node?.type==="topic"&&!topicIds.includes(node.id))topicIds.push(node.id);
      if(topicIds.length>=7)break;
    }

    const topicSet=new Set(topicIds);
    const assetIds:string[]=[];
    for(const edge of allEdges){
      if(!topicSet.has(edge.source))continue;
      const node=byId.get(edge.target);
      if(node?.type==="asset"&&!assetIds.includes(node.id))assetIds.push(node.id);
      if(assetIds.length>=10)break;
    }

    const selectedIds=new Set([
      ...sourceIds,
      ...events.map((node)=>node.id),
      ...topicIds,
      ...assetIds,
    ]);
    const inputNodes=allNodes.filter((node)=>selectedIds.has(node.id));

    const groups:Record<PulseNode["type"],PulseNode[]>={
      source:[],event:[],topic:[],asset:[],
    };
    inputNodes.forEach((node)=>groups[node.type].push(node));

    const columns:Record<PulseNode["type"],number>={
      source:36,event:230,topic:500,asset:700,
    };

    const nodes:Node[]=inputNodes.map((node)=>{
      const list=groups[node.type];
      const index=list.findIndex((candidate)=>candidate.id===node.id);
      const gap=Math.min(70,Math.max(42,390/Math.max(list.length,1)));
      const y=26+index*gap;
      return {
        id:node.id,
        position:{x:columns[node.type],y},
        data:{label:node.label},
        type:"default",
        style:{
          width:node.type==="source"
            ?150
            :node.type==="event"
              ?230
              :node.type==="topic"
                ?145
                :92,
          borderRadius:node.type==="asset"?999:9,
          border:node.group==="social"
            ?"1px solid rgba(181,146,255,.58)"
            :"1px solid rgba(255,255,255,.20)",
          background:node.type==="asset"
            ?"rgba(255,255,255,.09)"
            :node.group==="social"
              ?"rgba(90,58,136,.27)"
              :"rgba(255,255,255,.052)",
          color:"#f8f8fa",
          fontSize:node.type==="event"?9:10,
          lineHeight:1.28,
          padding:node.type==="event"?"7px 8px":"7px 9px",
          boxShadow:"0 7px 24px rgba(0,0,0,.24)",
        },
      };
    });

    const edges:Edge[]=allEdges
      .filter((edge)=>selectedIds.has(edge.source)&&selectedIds.has(edge.target))
      .slice(0,44)
      .map((edge,index)=>({
        id:`${edge.source}->${edge.target}-${index}`,
        source:edge.source,
        target:edge.target,
        animated:edge.kind==="asset",
        style:{
          stroke:edge.kind==="asset"
            ?"rgba(255,255,255,.32)"
            :"rgba(255,255,255,.22)",
          strokeWidth:edge.kind==="asset"?1.2:1,
        },
      }));

    return {nodes,edges,knownCount:allNodes.length};
  },[network]);

  return (
    <div className="network-graph">
      {graph.nodes.length>0?(
        <>
          <div className="network-focus-count">
            FOCUS {graph.nodes.length} / KNOWN {graph.knownCount}
          </div>
          <ReactFlow
            nodes={graph.nodes}
            edges={graph.edges}
            fitView
            fitViewOptions={{padding:0.08,minZoom:0.55,maxZoom:1.15}}
            nodesDraggable
            nodesConnectable={false}
            elementsSelectable
            minZoom={0.45}
            maxZoom={1.7}
            proOptions={{hideAttribution:true}}
          >
            <Background color="rgba(255,255,255,.065)" gap={24} size={1}/>
            <Controls showInteractive={false}/>
          </ReactFlow>
        </>
      ):(
        <div className="panel-empty">Relationship engine is waiting for the first catalyst graph…</div>
      )}
    </div>
  );
}

function GovernmentFeed({items}:{items:PulseGovernmentItem[]}){
  return (
    <div className="intel-feed">
      {items.slice(0,10).map((item,index)=>(
        <article className="feed-row" key={`${item.source}-${item.title}-${index}`}>
          <div className="feed-meta">
            <span>{item.source}</span>
            <time>{item.publishedAt?new Date(item.publishedAt).toLocaleTimeString([],{
              hour:"2-digit",minute:"2-digit",
            }):"LIVE"}</time>
          </div>
          <h3>{item.title}</h3>
          {item.affectedAssets.length>0&&(
            <div className="asset-tags">
              {item.affectedAssets.slice(0,8).map((asset)=><span key={asset}>{asset}</span>)}
            </div>
          )}
        </article>
      ))}
      {items.length===0&&<div className="panel-empty">Monitoring official government feeds…</div>}
    </div>
  );
}

function SocialFeed({events}:{events:PulseResponse["social"]["events"]}){
  return (
    <div className="intel-feed">
      {events.slice(0,10).map((event,index)=>(
        <article className="feed-row social-row" key={`${event.source}-${index}`}>
          <div className="feed-meta">
            <span>
              {event.authorHandle?`@${event.authorHandle}`:event.source}
              <small className="social-source-label"> · {event.source}</small>
            </span>
            <span className="social-feed-actions">
              {event.publishedAt&&(
                <time>{new Date(event.publishedAt).toLocaleTimeString([],{
                  hour:"2-digit",
                  minute:"2-digit",
                })}</time>
              )}
              {event.url&&(
                <a href={event.url} target="_blank" rel="noreferrer">SOURCE ↗</a>
              )}
              <em className={`severity severity-${event.severity}`}>{event.severity}</em>
            </span>
          </div>
          <p>{event.rawText}</p>
          {event.affectedAssets.length>0&&(
            <div className="asset-tags">
              {event.affectedAssets.slice(0,8).map((asset)=><span key={asset}>{asset}</span>)}
            </div>
          )}
        </article>
      ))}
      {events.length===0&&<div className="panel-empty">Monitoring public social signals…</div>}
    </div>
  );
}

const clockZones=[
  ["LOS ANGELES","America/Los_Angeles"],
  ["NEW YORK","America/New_York"],
  ["CHICAGO","America/Chicago"],
  ["LONDON","Europe/London"],
  ["FRANKFURT","Europe/Berlin"],
  ["TOKYO","Asia/Tokyo"],
  ["HONG KONG","Asia/Hong_Kong"],
  ["SYDNEY","Australia/Sydney"],
] as const;

function WorldClocks(){
  const [now,setNow]=useState(()=>new Date());
  useEffect(()=>{
    const timer=window.setInterval(()=>setNow(new Date()),1000);
    return ()=>window.clearInterval(timer);
  },[]);
  return (
    <div className="clock-grid">
      {clockZones.map(([label,timeZone])=>(
        <div className="clock-cell" key={timeZone}>
          <span>{label}</span>
          <strong>{new Intl.DateTimeFormat("en-US",{
            timeZone,
            hour:"2-digit",
            minute:"2-digit",
            second:"2-digit",
            hour12:false,
          }).format(now)}</strong>
        </div>
      ))}
    </div>
  );
}

function TradeDecision({analysis,symbol}:{analysis:AnalyzeResponse|null;symbol:string|null}){
  const plan=analysis?.tradePlan;
  if(!symbol) return <div className="panel-empty">Waiting for the scanner to rank the first candidate…</div>;
  if(!plan) return <div className="decision-loading">Running evidence synthesis for {symbol}…</div>;

  return (
    <div className={`trade-decision action-${plan.action}`}>
      <div className="decision-hero">
        <span>{plan.symbol}</span>
        <strong>{plan.action.toUpperCase()}</strong>
        <em>{plan.confidence}% CONFIDENCE</em>
      </div>
      <div className="decision-levels">
        <div><span>ENTRY</span><strong>{formatNumber(plan.entryUnderlying)}</strong></div>
        <div><span>STOP</span><strong>{formatNumber(plan.stopUnderlying)}</strong></div>
        <div><span>TARGET</span><strong>{formatNumber(plan.targetUnderlying)}</strong></div>
      </div>
      {plan.contract&&(
        <div className="contract-strip">
          <span>{plan.contract.type.toUpperCase()}</span>
          <strong>{plan.contract.strike}</strong>
          <span>{plan.contract.expiration??"—"}</span>
          <span>ASK {formatNumber(plan.contract.ask)}</span>
          <span>Δ {formatNumber(plan.contract.delta,2)}</span>
          <span>IV {plan.contract.iv==null?"—":`${(plan.contract.iv*100).toFixed(1)}%`}</span>
        </div>
      )}
      {plan.expectedMove&&(
        <div className="expected-move">
          EXPECTED MOVE ±{formatNumber(plan.expectedMove.move)} ({plan.expectedMove.movePct.toFixed(2)}%)
          <small>{formatNumber(plan.expectedMove.lower)} — {formatNumber(plan.expectedMove.upper)}</small>
        </div>
      )}
      <div className="decision-reasons">
        {plan.reasons.slice(0,3).map((reason)=><p key={reason}>+ {reason}</p>)}
        {plan.warnings.slice(0,3).map((warning)=><p className="warning" key={warning}>! {warning}</p>)}
        {plan.missing.slice(0,2).map((missing)=><p className="missing" key={missing}>· Missing: {missing}</p>)}
      </div>
    </div>
  );
}

export function IntelligenceWall({active}:{active:boolean}){
  const scan=usePolling<ScanResponse>("/api/scan?scope=all",75_000);
  const pulse=usePolling<PulseResponse>("/api/pulse",90_000);
  const items=scan.data?.result.items??[];
  const stocks=items.filter((item)=>item.assetType==="stock");
  const futures=items.filter((item)=>item.assetType==="future");
  const autoFocus=stocks[0]?.symbol??items[0]?.symbol??null;
  const [manualFocus,setManualFocus]=useState<string|null>(null);
  const focusSymbol=manualFocus&&items.some((item)=>item.symbol===manualFocus)
    ?manualFocus
    :autoFocus;
  const focusItem=items.find((item)=>item.symbol===focusSymbol)??null;
  const market=usePolling<MarketResponse>(
    `/api/market?symbol=${encodeURIComponent(focusSymbol??"SPY")}`,
    60_000,
  );
  const [analysis,setAnalysis]=useState<AnalyzeResponse|null>(null);
  const [analysisError,setAnalysisError]=useState<string|null>(null);
  const [trace,setTrace]=useState<TracePoint[]>([]);
  const analysisBars=useMemo(()=>marketBarsFromAnalysis(analysis),[analysis]);
  const fastBars=market.data?.symbol===focusSymbol?market.data.bars:[];
  const marketBars=fastBars.length>0?fastBars:analysisBars;

  useEffect(()=>{
    if(!focusSymbol){
      setAnalysis(null);
      return;
    }
    let cancelled=false;
    let controller:AbortController|null=null;
    const load=async()=>{
      controller?.abort();
      controller=new AbortController();
      try{
        const response=await fetch(apiUrl(`/api/analyze?symbol=${encodeURIComponent(focusSymbol)}&social=realDonaldTrump`),{
          signal:controller.signal,
          headers:{Accept:"application/json"},
          cache:"no-store",
        });
        if(!response.ok) throw new Error(`${response.status} ${response.statusText}`);
        const body=await response.json() as AnalyzeResponse;
        if(cancelled) return;
        setAnalysis(body);
        setAnalysisError(null);
      }catch(reason){
        if(cancelled||controller?.signal.aborted) return;
        setAnalysisError(reason instanceof Error?reason.message:String(reason));
      }
    };
    setAnalysis(null);
    void load();
    const timer=window.setInterval(()=>void load(),300_000);
    return ()=>{
      cancelled=true;
      controller?.abort();
      window.clearInterval(timer);
    };
  },[focusSymbol]);

  useEffect(()=>{
    if(!focusSymbol||focusItem?.price==null) return;
    const sample={time:Date.now(),value:focusItem.price};
    setTrace((previous)=>{
      const forSameSymbol=(previous as Array<TracePoint&{symbol?:string}>)
        .filter((point)=>point.symbol==null||point.symbol===focusSymbol);
      const next=[...forSameSymbol,{...sample,symbol:focusSymbol}];
      return next.slice(-120);
    });
  },[focusSymbol,focusItem?.price,scan.updatedAt]);

  useEffect(()=>{
    setTrace([]);
  },[focusSymbol]);

  const configuredProviders=scan.data?.providerStatus.filter((provider)=>provider.configured).length??0;
  const totalProviders=scan.data?.providerStatus.length??0;
  const wallStatus=Boolean(scan.data||pulse.data);
  const freshTime=Math.max(
    scan.updatedAt?.getTime()??0,
    pulse.updatedAt?.getTime()??0,
  );

  return (
    <main className={`intelligence-wall ${active?"is-active":"is-preloading"}`} aria-hidden={!active}>
      <div className="wall-noise" aria-hidden="true"/>
      <header className="wall-header">
        <div className="wall-brand">
          <span className="wall-mark">TR</span>
          <div>
            <strong>TRADERS RECEIPTS</strong>
            <small>LIVE MARKET INTELLIGENCE WALL</small>
          </div>
        </div>
        <div className="wall-health">
          <span><LiveDot ok={wallStatus}/>SYSTEM {wallStatus?"LIVE":"CONNECTING"}</span>
          <span><LiveDot ok={!scan.error}/>MARKET FEED</span>
          <span><LiveDot ok={!pulse.error}/>CATALYST FEED</span>
          <span className="provider-count">CORE {configuredProviders}/{totalProviders||"—"}</span>
          <time>{freshTime?new Date(freshTime).toLocaleTimeString([],{hour:"2-digit",minute:"2-digit",second:"2-digit"}):"SYNCING"}</time>
        </div>
      </header>

      <TickerRail items={items.slice(0,14)}/>

      <div className="intel-grid">
        <Panel
          className="panel-scanner"
          eyebrow="AUTONOMOUS DISCOVERY"
          title="Market Scanner"
          status={<span><LiveDot ok={!scan.error}/>{scan.data?.result.source??"CONNECTING"}</span>}
        >
          <ScannerTable items={items} onFocus={setManualFocus} focusSymbol={focusSymbol}/>
        </Panel>

        <Panel
          className="panel-signal"
          eyebrow="CROSS-MARKET"
          title="Signal Pressure"
          status={<span>{items.length} ASSETS</span>}
        >
          <SignalBars items={items}/>
        </Panel>

        <Panel
          className="panel-trace"
          eyebrow="LIVE PRICE"
          title={focusSymbol?`${focusSymbol} Trace`:"Priority Asset"}
          status={focusItem?(
            <span className={directionClass(focusItem.direction)}>
              {focusItem.direction.toUpperCase()} · {focusItem.score} · {marketBars.length||"…"} BARS
            </span>
          ):undefined}
        >
          <LiveTrace symbol={focusSymbol} bars={marketBars} points={trace}/>
        </Panel>

        <Panel
          className="panel-network"
          eyebrow="RELATIONSHIP ENGINE"
          title="Catalyst Network"
          status={<span><LiveDot ok={!pulse.error}/>{pulse.data?.network.nodes.length??0} NODES</span>}
        >
          <NetworkGraph network={pulse.data?.network??null}/>
        </Panel>

        <Panel
          className="panel-government"
          eyebrow="OFFICIAL SOURCES"
          title="Government Intelligence"
          status={<span>{pulse.data?.government.feeds.filter((feed)=>feed.ok).length??0}/{pulse.data?.government.feeds.length??0} FEEDS</span>}
        >
          <GovernmentFeed items={pulse.data?.government.items??[]}/>
        </Panel>

        <Panel
          className="panel-social"
          eyebrow="PUBLIC SIGNALS"
          title="Social Catalyst Monitor"
          status={<span className={`severity severity-${pulse.data?.social.highestSeverity??"none"}`}>{(pulse.data?.social.highestSeverity??"none").toUpperCase()}</span>}
        >
          <SocialFeed events={pulse.data?.social.events??[]}/>
        </Panel>

        <Panel
          className="panel-decision"
          eyebrow="EVIDENCE SYNTHESIS"
          title="Trade Decision"
          status={analysisError?<span className="error-text">{analysisError}</span>:undefined}
        >
          <TradeDecision analysis={analysis} symbol={focusSymbol}/>
        </Panel>

        <Panel
          className="panel-futures"
          eyebrow="DERIVATIVES"
          title="Futures Pulse"
          status={<span>{futures.length} CONTRACTS</span>}
        >
          <div className="future-grid">
            {futures.map((item)=>(
              <button key={item.symbol} onClick={()=>setManualFocus(item.symbol)} className={directionClass(item.direction)}>
                <span>{item.symbol}</span>
                <strong>{formatNumber(item.price)}</strong>
                <em>{formatSigned(item.changePct)}</em>
                <small>{item.score} SIGNAL</small>
              </button>
            ))}
            {futures.length===0&&<div className="panel-empty">Connecting futures contracts…</div>}
          </div>
        </Panel>

        <Panel
          className="panel-clocks"
          eyebrow="GLOBAL SESSIONS"
          title="World Clocks"
        >
          <WorldClocks/>
        </Panel>
      </div>

      <ExtendedIntelligencePanels/>

      <footer className="wall-footer">
        <span>LIVE DATA AUTO-REFRESH · NO MANUAL PROMPT REQUIRED</span>
        <span>{scan.data?.result.failures.length??0} MARKET FAILURES · {pulse.data?.failures.length??0} CATALYST FAILURES</span>
      </footer>
    </main>
  );
}
