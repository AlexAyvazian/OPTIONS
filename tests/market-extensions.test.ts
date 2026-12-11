import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const srcFile = (path: string) => readFileSync(new URL("../" + path, import.meta.url), "utf8");

describe("original SmoothUI market components", () => {
  it("copies InfiniteSlider with original speed, pause and reduced-motion behavior", () => {
    const source = srcFile("components/smoothui/components/infinite-slider.tsx");
    expect(source).toContain('import useMeasure from "react-use-measure"');
    expect(source).toContain("speedOnHover");
    expect(source).toContain("useReducedMotion()");
    expect(source).toContain("EASE_LINEAR");
    expect(source).toContain("{children}\n        {children}");
  });

  it("copies OrbitalImageWheel unaltered, including snapping, momentum, keyboard and reduced-motion controls", () => {
    const source = srcFile("components/smoothui/components/orbital-image-wheel.tsx");
    for(const prop of ["onRotationChange", "snapTo", "startMomentum", "handleKeyDown", "useReducedMotion", "onPointerMove"]) {
      expect(source).toContain(prop);
    }
    expect(source).toContain("Orbital image wheel");
  });

  it("mounts both widgets directly in their original component forms", () => {
    const entry = srcFile("src/ui/tracker-entry.tsx");
    const html = srcFile("public/index.html");
    const adapter = srcFile("src/ui/market-extensions.tsx");
    expect(entry).toContain("MarketQuoteSlider");
    expect(entry).toContain("DailyCurrencyWheel");
    expect(html).toContain('id="market-quote-slider"');
    expect(html).toContain('id="daily-currency-wheel"');
    expect(adapter).toContain("<InfiniteSlider");
    expect(adapter).toContain("<OrbitalImageWheel");
    expect(adapter).not.toContain("glass-panel");
    expect(adapter).not.toContain("<Card");
  });

  it("shows sourced, dated daily FX rates rather than invented market ticks", () => {
    const source = srcFile("src/ui/market-extensions.tsx");
    expect(source).toContain("https://api.frankfurter.dev/v1/latest?base=USD&symbols=");
    expect(source).toContain("data.date");
    expect(source).toContain("1 USD = ");
    expect(source).toContain("Reference rates, not live executable market quotes");
    expect(source).toContain("/api/wall?scope=fast");
    expect(source).not.toContain("Math.random");
  });
});
