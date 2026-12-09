import {
  Activity,
  CandlestickChart,
  Gauge,
  Globe2,
  Landmark,
  Network,
  Newspaper,
  Radar,
  Radio,
  ScanLine,
} from "lucide-react";
import {
  createRef,
  useMemo,
  useRef,
  type ReactNode,
  type RefObject,
} from "react";
import { cn } from "./lib/utils.js";
import GlassCard from "./components/smoothui/GlassCard.js";
import AnimatedList, {
  type AnimatedListItem,
} from "./components/smoothui/AnimatedList.js";
import PinnedList, {
  type PinnedListItem,
} from "./components/smoothui/PinnedList.js";
import DynamicIsland from "./components/smoothui/DynamicIsland.js";
import { BentoGrid } from "./components/magicui/BentoGrid.js";
import { AnimatedBeam } from "./components/magicui/AnimatedBeam.js";
import { Marquee } from "./components/magicui/Marquee.js";
import { NumberTicker } from "./components/magicui/NumberTicker.js";
import { FloatingDock } from "./components/aceternity/FloatingDock.js";

export {
  AnimatedBeam,
  AnimatedList,
  BentoGrid,
  DynamicIsland,
  FloatingDock,
  GlassCard,
  Marquee,
  NumberTicker,
  PinnedList,
};

export interface ReadyPanelProps{
  id?:string;
  title:string;
  eyebrow?:string;
  status?:ReactNode;
  className?:string;
  children:ReactNode;
  interactive?:boolean;
}

export function ReadyPanel({
  id,
  title,
  eyebrow,
  status,
  className,
  children,
  interactive=true,
}:ReadyPanelProps){
  return (
    <section id={id} className={cn("ready-panel min-h-0",className)}>
      <GlassCard
        className="ready-glass-card h-full min-h-0"
        blur={16}
        radius={24}
        refraction={18}
        rimWidth={10}
        tint="oklch(0.16 0.012 250 / 0.52)"
        interactive={interactive}
      >
        <div className="ready-panel-inner">
          <header className="ready-panel-head">
            <div className="min-w-0">
              {eyebrow?<div className="ready-eyebrow">{eyebrow}</div>:null}
              <h2>{title}</h2>
            </div>
            {status?<div className="ready-panel-status">{status}</div>:null}
          </header>
          <div className="ready-panel-body">{children}</div>
        </div>
      </GlassCard>
    </section>
  );
}

export function ReadyBentoGrid({
  children,
  className,
}:{
  children:ReactNode;
  className?:string;
}){
  return (
    <BentoGrid className={cn("ready-bento-grid",className)}>
      {children}
    </BentoGrid>
  );
}

export interface ReadyTickerItem{
  symbol:string;
  price:number|null;
  changePct:number|null;
  score:number;
  direction:string;
}

function signed(value:number|null):string{
  if(value==null||!Number.isFinite(value))return "—";
  return (value>=0?"+":"")+value.toFixed(2)+"%";
}

export function ReadyTicker({items}:{items:ReadyTickerItem[]}){
  if(items.length===0){
    return <div className="ready-ticker-skeleton" aria-label="Loading live market ticker"/>;
  }
  return (
    <div className="ready-ticker-shell" aria-label="Live market ticker">
      <Marquee pauseOnHover repeat={3} className="[--duration:36s] [--gap:.35rem] p-0">
        {items.map((item)=>(
          <div className="ready-ticker-chip" key={item.symbol}>
            <strong>{item.symbol}</strong>
            <span>{item.price==null?"—":item.price.toLocaleString(undefined,{maximumFractionDigits:2})}</span>
            <em className={"ready-"+item.direction}>{signed(item.changePct)}</em>
            <b className={"ready-score ready-"+item.direction}>{item.score}</b>
          </div>
        ))}
      </Marquee>
    </div>
  );
}

export function ReadyStatusIsland({
  systemLive,
  marketOk,
  catalystOk,
  providerCount,
  totalProviders,
  time,
}:{
  systemLive:boolean;
  marketOk:boolean;
  catalystOk:boolean;
  providerCount:number;
  totalProviders:number;
  time:string;
}){
  const idle=(
    <div className="ready-island-row">
      <span className={"ready-live-dot "+(systemLive?"is-ok":"is-warn")}/>
      <strong>{systemLive?"SYSTEM LIVE":"CONNECTING"}</strong>
      <span className="ready-island-separator"/>
      <small>{providerCount}/{totalProviders||"—"} SOURCES</small>
      <time>{time}</time>
    </div>
  );
  const details=(
    <div className="ready-island-details">
      <span><i className={marketOk?"is-ok":"is-warn"}/>MARKET</span>
      <span><i className={catalystOk?"is-ok":"is-warn"}/>CATALYSTS</span>
      <span><i className={systemLive?"is-ok":"is-warn"}/>WORKER</span>
    </div>
  );
  return (
    <DynamicIsland
      className="ready-status-island"
      idleContent={idle}
      ringContent={details}
    />
  );
}

export function ReadyAnimatedFeed({
  items,
  maxVisible=8,
  className,
}:{
  items:Array<{id:string;content:ReactNode}>;
  maxVisible?:number;
  className?:string;
}){
  const list:AnimatedListItem[]=items.map((item)=>({
    id:item.id,
    content:item.content,
  }));
  return (
    <AnimatedList
      items={list}
      direction="down"
      maxVisible={maxVisible}
      pauseOnHover
      className={cn("ready-animated-feed",className)}
    />
  );
}

export function ReadyPinnedSignals({
  items,
}:{
  items:Array<{
    symbol:string;
    direction:string;
    score:number;
    changePct:number|null;
  }>;
}){
  const list:PinnedListItem[]=items.slice(0,8).map((item,index)=>({
    id:item.symbol,
    title:item.symbol,
    meta:
      item.direction.toUpperCase()+
      " · "+(item.changePct==null?"—":signed(item.changePct))+
      " · score "+item.score,
    pinned:index<3,
    icon:<Radar className="size-4"/>,
  }));
  return (
    <PinnedList
      items={list}
      maxPinned={5}
      label="Priority market signals"
      emptyPinnedMessage="Pin a market signal to keep it at the top."
      className="ready-pinned-signals"
    />
  );
}

export function ReadyNumber({
  value,
  decimals=0,
  className,
}:{
  value:number|null;
  decimals?:number;
  className?:string;
}){
  if(value==null||!Number.isFinite(value))return <span className={className}>—</span>;
  return (
    <NumberTicker
      value={value}
      decimalPlaces={decimals}
      className={className}
    />
  );
}

type NetworkNode={
  id:string;
  label:string;
  type:"source"|"event"|"topic"|"asset";
  group:"social"|"government";
};

export function ReadyNetwork({
  nodes,
}:{
  nodes:NetworkNode[];
}){
  const containerRef=useRef<HTMLDivElement>(null);
  const sources=useMemo(()=>nodes.filter((node)=>node.type==="source").slice(0,3),[nodes]);
  const center=useMemo(
    ()=>nodes.find((node)=>node.type==="event")??nodes.find((node)=>node.type==="topic")??null,
    [nodes],
  );
  const assets=useMemo(()=>nodes.filter((node)=>node.type==="asset").slice(0,5),[nodes]);

  const sourceRefs=useMemo(
    ()=>sources.map(()=>createRef<HTMLDivElement>()),
    [sources.map((source)=>source.id).join("|")],
  );
  const centerRef=useMemo(()=>createRef<HTMLDivElement>(),[center?.id]);
  const assetRefs=useMemo(
    ()=>assets.map(()=>createRef<HTMLDivElement>()),
    [assets.map((asset)=>asset.id).join("|")],
  );

  if(!center||sources.length===0||assets.length===0){
    return <div className="panel-empty">Waiting for the relationship engine to connect a source, catalyst and affected assets…</div>;
  }

  return (
    <div ref={containerRef} className="ready-beam-network">
      <div className="ready-network-column ready-network-sources">
        {sources.map((source,index)=>(
          <div ref={sourceRefs[index] as RefObject<HTMLDivElement>} className="ready-network-node is-source" key={source.id}>
            <small>{source.group.toUpperCase()}</small>
            <strong>{source.label}</strong>
          </div>
        ))}
      </div>
      <div className="ready-network-column ready-network-center">
        <div ref={centerRef} className="ready-network-node is-center">
          <small>{center.type.toUpperCase()}</small>
          <strong>{center.label}</strong>
        </div>
      </div>
      <div className="ready-network-column ready-network-assets">
        {assets.map((asset,index)=>(
          <div ref={assetRefs[index] as RefObject<HTMLDivElement>} className="ready-network-node is-asset" key={asset.id}>
            <strong>{asset.label}</strong>
          </div>
        ))}
      </div>

      {sources.map((source,index)=>(
        <AnimatedBeam
          key={"source-"+source.id}
          containerRef={containerRef}
          fromRef={sourceRefs[index] as RefObject<HTMLElement|null>}
          toRef={centerRef as RefObject<HTMLElement|null>}
          duration={3.8+index*.35}
          pathColor="rgba(255,255,255,.11)"
          pathOpacity={.55}
          pathWidth={1.2}
          gradientStartColor={source.group==="social"?"#b592ff":"#7dd3fc"}
          gradientStopColor="#ffffff"
          curvature={(index-1)*42}
        />
      ))}
      {assets.map((asset,index)=>(
        <AnimatedBeam
          key={"asset-"+asset.id}
          containerRef={containerRef}
          fromRef={centerRef as RefObject<HTMLElement|null>}
          toRef={assetRefs[index] as RefObject<HTMLElement|null>}
          duration={4.2+index*.28}
          delay={index*.12}
          pathColor="rgba(255,255,255,.10)"
          pathOpacity={.5}
          pathWidth={1.1}
          gradientStartColor="#ffffff"
          gradientStopColor="#4de6a8"
          curvature={(index-2)*28}
        />
      ))}
    </div>
  );
}

export function ReadyDock(){
  const items=[
    {title:"Scanner",href:"#scanner",icon:<ScanLine className="size-full"/>},
    {title:"Signals",href:"#signals",icon:<Gauge className="size-full"/>},
    {title:"Chart",href:"#chart",icon:<CandlestickChart className="size-full"/>},
    {title:"Network",href:"#network",icon:<Network className="size-full"/>},
    {title:"Government",href:"#government",icon:<Landmark className="size-full"/>},
    {title:"Social",href:"#social",icon:<Radio className="size-full"/>},
    {title:"News",href:"#news",icon:<Newspaper className="size-full"/>},
    {title:"Macro",href:"#macro",icon:<Globe2 className="size-full"/>},
    {title:"Sources",href:"#providers",icon:<Activity className="size-full"/>},
  ];
  return (
    <div className="ready-dock-wrap">
      <FloatingDock
        items={items}
        desktopClassName="ready-floating-dock"
        mobileClassName="ready-floating-dock-mobile"
      />
    </div>
  );
}
