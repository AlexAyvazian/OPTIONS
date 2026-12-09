import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("SmoothUI Glass Card upstream installation",()=>{
  it("uses the publisher component and demo source directly",()=>{
    const component=readFileSync("src/components/smoothui/glass-card/index.tsx","utf8");
    const demo=readFileSync("src/App.tsx","utf8");

    expect(component).toContain("export default function GlassCard");
    expect(component).toContain('from "@repo/smoothui-utils"');
    expect(demo).toContain('from "@repo/smoothui/components/glass-card"');
    expect(demo).toContain("const GlassCardDemo = () =>");
    expect(demo).toContain("Refraction Index");
  });
});
