import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (file: string) => readFileSync(new URL("../" + file, import.meta.url), "utf8");

describe("requested city clocks and complete currency orbit", () => {
  it("removes the Activity Tracker and its unused navigation but retains the original Tremor source", () => {
    const page = read("public/index.html");
    const entry = read("src/ui/tracker-entry.tsx");
    expect(page).not.toContain('id="provider-tracker"');
    expect(page).not.toContain('id="tremor-tracker"');
    expect(page).not.toContain("Activity tracker");
    expect(entry).not.toContain('["tremor-tracker",');
    expect(entry).not.toContain("function ProviderTracker()");
    expect(entry).not.toContain('href: "#provider-tracker"');
    expect(page).toContain('id="daily-currency-wheel"');
  });

  it("renders twelve timezone-aware clocks labelled with both city and country", () => {
    const html = read("public/index.html");
    const clocks = read("public/world-watches.js");
    const places = [
      ["New York City", "United States", "America/New_York"],
      ["London", "United Kingdom", "Europe/London"],
      ["Berlin", "Germany", "Europe/Berlin"],
      ["Tokyo", "Japan", "Asia/Tokyo"],
      ["Hong Kong", "China", "Asia/Hong_Kong"],
      ["Sydney", "Australia", "Australia/Sydney"],
      ["Brussels", "Belgium", "Europe/Brussels"],
      ["Beijing", "China", "Asia/Shanghai"],
      ["Toronto", "Canada", "America/Toronto"],
      ["Singapore", "Singapore", "Asia/Singapore"],
      ["Mumbai", "India", "Asia/Kolkata"],
      ["Dubai", "United Arab Emirates", "Asia/Dubai"],
    ];
    expect(html.match(/data-watch-zone="/g)).toHaveLength(places.length);
    for (const [city, country, zone] of places) {
      expect(html).toContain('data-watch-zone="' + zone + '"');
      expect(html).toContain('<strong class="watch-city">' + city + "</strong>");
      expect(html).toContain('<span class="watch-country">' + country + "</span>");
      expect(clocks).toContain('"' + zone + '"');
    }
    expect(clocks).toContain("Intl.DateTimeFormat");
    expect(clocks).toContain("originalClockOption()");
  });

  it("retains the original orbital wheel while adding four more distinct currencies and showing the entire 400px circle", () => {
    const adapter = read("src/ui/market-extensions.tsx");
    const css = read("public/styles.css");
    for (const code of ["EUR","GBP","JPY","CHF","CAD","AUD","HKD","CNY","SGD","INR","KRW","BRL"]) {
      expect(adapter).toContain('code: "' + code + '"');
    }
    expect(adapter).toContain('className="fx-orbital-wheel"');
    expect(adapter).toContain("<OrbitalImageWheel");
    expect(css).toContain(".fx-orbital-wheel { isolation: isolate;");
    expect(css).toContain(".daily-fx { grid-column: span 4;");
    expect(css).not.toContain(".daily-fx { overflow-x: auto; }");
    const original = read("components/smoothui/components/orbital-image-wheel.tsx");
    expect(original).toContain("const DEFAULT_RADIUS = 160;");
    expect(original).toContain("const ITEM_SIZE = 80;");
  });
});
