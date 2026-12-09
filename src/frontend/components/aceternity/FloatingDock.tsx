"use client";

import { IconLayoutNavbarCollapse } from "@tabler/icons-react";
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useSpring,
  useTransform,
  type MotionValue,
} from "motion/react";
import { useRef, useState, type ReactNode } from "react";
import { cn } from "../../lib/utils.js";

export interface FloatingDockItem{
  title:string;
  icon:ReactNode;
  href:string;
}

export function FloatingDock({
  items,
  desktopClassName,
  mobileClassName,
}:{
  items:FloatingDockItem[];
  desktopClassName?:string;
  mobileClassName?:string;
}){
  return (
    <>
      <FloatingDockDesktop items={items} className={desktopClassName}/>
      <FloatingDockMobile items={items} className={mobileClassName}/>
    </>
  );
}

function FloatingDockMobile({items,className}:{items:FloatingDockItem[];className?:string}){
  const [open,setOpen]=useState(false);
  return (
    <div className={cn("relative block md:hidden",className)}>
      <AnimatePresence>
        {open&&(
          <motion.div
            layoutId="nav"
            className="absolute inset-x-0 bottom-full mb-2 flex flex-col gap-2"
          >
            {items.map((item,idx)=>(
              <motion.div
                key={item.title}
                initial={{opacity:0,y:10}}
                animate={{opacity:1,y:0}}
                exit={{opacity:0,y:10,transition:{delay:idx*.05}}}
                transition={{delay:(items.length-1-idx)*.05}}
              >
                <a
                  href={item.href}
                  aria-label={item.title}
                  className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-neutral-900/90 text-white backdrop-blur-xl"
                >
                  <div className="h-4 w-4">{item.icon}</div>
                </a>
              </motion.div>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
      <button
        aria-label="Toggle navigation dock"
        onClick={()=>setOpen(!open)}
        className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-neutral-900/90"
        type="button"
      >
        <IconLayoutNavbarCollapse className="h-5 w-5 text-neutral-300"/>
      </button>
    </div>
  );
}

function FloatingDockDesktop({items,className}:{items:FloatingDockItem[];className?:string}){
  const mouseX=useMotionValue(Infinity);
  return (
    <motion.nav
      aria-label="Wall navigation"
      onMouseMove={(event)=>mouseX.set(event.pageX)}
      onMouseLeave={()=>mouseX.set(Infinity)}
      className={cn(
        "mx-auto hidden h-16 items-end gap-3 rounded-2xl border border-white/10 bg-neutral-950/80 px-4 pb-3 shadow-2xl backdrop-blur-2xl md:flex",
        className,
      )}
    >
      {items.map((item)=>(
        <IconContainer mouseX={mouseX} key={item.title} {...item}/>
      ))}
    </motion.nav>
  );
}

function IconContainer({
  mouseX,
  title,
  icon,
  href,
}:FloatingDockItem&{mouseX:MotionValue<number>}){
  const ref=useRef<HTMLDivElement>(null);
  const distance=useTransform(mouseX,(value)=>{
    const bounds=ref.current?.getBoundingClientRect()??{x:0,width:0};
    return value-bounds.x-bounds.width/2;
  });
  const widthTransform=useTransform(distance,[-150,0,150],[40,72,40]);
  const heightTransform=useTransform(distance,[-150,0,150],[40,72,40]);
  const iconWidth=useTransform(distance,[-150,0,150],[18,34,18]);
  const iconHeight=useTransform(distance,[-150,0,150],[18,34,18]);
  const width=useSpring(widthTransform,{mass:.1,stiffness:150,damping:12});
  const height=useSpring(heightTransform,{mass:.1,stiffness:150,damping:12});
  const widthIcon=useSpring(iconWidth,{mass:.1,stiffness:150,damping:12});
  const heightIcon=useSpring(iconHeight,{mass:.1,stiffness:150,damping:12});
  const [hovered,setHovered]=useState(false);

  return (
    <a href={href} aria-label={title}>
      <motion.div
        ref={ref}
        style={{width,height}}
        onMouseEnter={()=>setHovered(true)}
        onMouseLeave={()=>setHovered(false)}
        className="relative flex aspect-square items-center justify-center rounded-full border border-white/10 bg-neutral-800/90 text-white"
      >
        <AnimatePresence>
          {hovered&&(
            <motion.div
              initial={{opacity:0,y:10,x:"-50%"}}
              animate={{opacity:1,y:0,x:"-50%"}}
              exit={{opacity:0,y:2,x:"-50%"}}
              className="absolute -top-9 left-1/2 w-fit rounded-md border border-white/10 bg-black/90 px-2 py-1 text-[10px] whitespace-pre text-white shadow-xl"
            >
              {title}
            </motion.div>
          )}
        </AnimatePresence>
        <motion.div style={{width:widthIcon,height:heightIcon}} className="flex items-center justify-center">
          {icon}
        </motion.div>
      </motion.div>
    </a>
  );
}
