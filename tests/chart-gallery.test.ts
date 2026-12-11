import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
const read = (name: string) => readFileSync(new URL("../" + name, import.meta.url), "utf8");
describe("original chart examples (not arbitrary repurposed widgets)", () => {
  it("archives original chart sources while mounting the live market chart", () => {
    const html = read("public/index.html");
    const examples = read("public/chart-examples.js");
    expect(html).toContain('id="chart-examples"');
    expect(html).toContain('id="container"');
    expect(html).not.toContain('id="chart-example-picker"');
    expect(html).toContain('id="chart-symbols"');
    expect(html).toContain('src="./live-chart.js"');
    expect(html).not.toContain('src="./chart-examples.js"');
    expect(read("public/live-chart.js")).toContain("/api/market?symbol=");
    expect(examples).toContain('"/examples/tradingview/"');
    expect(examples).toContain('"/charts/echarts/"');
    expect(examples).toContain('import("/tradingview-engine.js")');
    expect(read("src/ui/tradingview-engine.ts")).toContain('from "lightweight-charts"');
    expect(JSON.parse(read("package.json")).dependencies["lightweight-charts"]).toBe("5.3.0");
    expect(examples).toContain("import(");
    expect(examples).not.toContain("<iframe");
  });
  it("preserves the unmodified original chart sample code", () => {
    expect(read("examples/tradingview/candlestick.js")).toContain("generateCandles(\u0029");
    expect(read("examples/echarts/area-stack-gradient.ts")).toContain("Gradient Stacked Area Chart");
    expect(read("examples/echarts/gauge-clock.ts")).toContain("name: 'second'");
    expect(read("public/chart-examples.js")).toContain("Original sample data");
  });
  it("serves original JavaScript examples and compiled TypeScript examples from known paths", () => {
    const server = read("src/server/node.ts");
    expect(server).toContain("examples/tradingview|charts/echarts");
    expect(server).toContain("chartAsset[2]");
    const pkg = read("package.json");
    expect(pkg).toContain("examples/echarts/*.ts");
  });
});
