import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("Traders Receipts ready-made component composition",()=>{
  it("builds the wall from the selected upstream component families",()=>{
    const wall=readFileSync("src/frontend/IntelligenceWall.tsx","utf8");
    const ready=readFileSync("src/frontend/components/ReadyWallComponents.tsx","utf8");

    expect(wall).toContain("ReadyWallComponents");
    expect(ready).toContain("GlassCard");
    expect(ready).toContain("AnimatedList");
    expect(ready).toContain("PinnedList");
    expect(ready).toContain("DynamicIsland");
    expect(ready).toContain("BentoGrid");
    expect(ready).toContain("AnimatedBeam");
    expect(ready).toContain("Marquee");
    expect(ready).toContain("NumberTicker");
    expect(ready).toContain("FloatingDock");
  });

  it("keeps Matrix rain isolated to the entry transition instead of the wall",()=>{
    const landing=readFileSync("src/frontend/LandingExperience.tsx","utf8");
    const wall=readFileSync("src/frontend/IntelligenceWall.tsx","utf8");
    const extended=readFileSync("src/frontend/ExtendedIntelligencePanels.tsx","utf8");

    expect(landing).toContain("MatrixWash");
    expect(wall).not.toContain("MatrixWash");
    expect(extended).not.toContain("MatrixWash");
  });
});
