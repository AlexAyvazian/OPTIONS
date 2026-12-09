"use client";

import { motion, useReducedMotion } from "motion/react";
import { type ReactNode, useState } from "react";
import { cn } from "../../lib/utils.js";

export type DynamicIslandView="idle"|"ring"|"timer";

export interface DynamicIslandProps{
  className?:string;
  idleContent?:ReactNode;
  ringContent?:ReactNode;
  timerContent?:ReactNode;
  view?:DynamicIslandView;
  onViewChange?:(view:DynamicIslandView)=>void;
}

const BOUNCE:Record<string,number>={
  "idle-ring":0.5,
  "idle-timer":0.3,
  "ring-idle":0.5,
  "ring-timer":0.35,
  "timer-idle":0.3,
  "timer-ring":0.35,
};

export default function DynamicIsland({
  className,
  idleContent,
  ringContent,
  timerContent,
  view:controlledView,
  onViewChange,
}:DynamicIslandProps){
  const [internalView,setInternalView]=useState<DynamicIslandView>("idle");
  const [variantKey,setVariantKey]=useState("idle");
  const reduce=useReducedMotion();
  const view=controlledView??internalView;
  const content=view==="ring"?ringContent:view==="timer"?timerContent:idleContent;

  const setView=(next:DynamicIslandView)=>{
    if(next===view)return;
    setVariantKey(view+"-"+next);
    setInternalView(next);
    onViewChange?.(next);
  };

  return (
    <div className={cn("relative flex items-center justify-center",className)}>
      <motion.button
        type="button"
        aria-label="System status"
        className="mx-auto w-fit min-w-[112px] overflow-hidden rounded-full border border-white/10 bg-black text-white shadow-[0_10px_38px_rgba(0,0,0,.4)]"
        layout
        onClick={()=>setView(view==="idle"?"ring":"idle")}
        style={{borderRadius:32}}
        transition={reduce?{duration:0}:{
          bounce:BOUNCE[variantKey]??0.4,
          duration:.25,
          type:"spring" as const,
        }}
      >
        <motion.div
          key={view}
          initial={reduce?false:{filter:"blur(5px)",opacity:0,scale:.9}}
          animate={reduce?{opacity:1,scale:1}:{filter:"blur(0px)",opacity:1,scale:1}}
          transition={reduce?{duration:0}:{type:"spring",bounce:.25}}
        >
          {content}
        </motion.div>
      </motion.button>
    </div>
  );
}
