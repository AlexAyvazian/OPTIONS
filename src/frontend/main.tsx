import { useState } from "react";
import { createRoot } from "react-dom/client";
import "@xyflow/react/dist/style.css";
import "./styles.css";
import { LandingExperience } from "./LandingExperience.js";
import { IntelligenceWall } from "./IntelligenceWall.js";

function App(){
  const [entered,setEntered]=useState(
    ()=>new URLSearchParams(window.location.search).get("wall")==="1",
  );

  return (
    <div className="traders-receipts-app">
      <IntelligenceWall active={entered}/>
      {!entered&&(
        <LandingExperience onComplete={()=>setEntered(true)}/>
      )}
    </div>
  );
}

const root=document.getElementById("app");
if(!root) throw new Error("Traders Receipts root element is missing");
createRoot(root).render(<App/>);
