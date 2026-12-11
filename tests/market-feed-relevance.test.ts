import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { collectExtendedWall } from "../src/providers/extended-wall.js";
import type { FetchLike } from "../src/providers/types.js";

const read = (file: string) => readFileSync(new URL("../" + file, import.meta.url), "utf8");

describe("market intelligence wall source relevance", () => {
  it("does not report 2007 legislative records or unrelated postal bills as current market announcements", async () => {
    let called = "";
    const fetchImpl: FetchLike = async (input) => {
      called = String(input);
      return new Response(JSON.stringify({ bills: [
        { title: "Expressing the sense of Congress on a North American Union", latestAction: { actionDate: "2007-05-05" }, url: "https://api.congress.gov/v3/bill/110/hres/1" },
        { title: "Financial market structure and investor protection bill", latestAction: { actionDate: "2026-12-09" }, url: "https://api.congress.gov/v3/bill/119/hr/500" },
        { title: "Rename a Post Office in the state", latestAction: { actionDate: "2026-12-10" }, url: "https://api.congress.gov/v3/bill/119/hr/501" }
      ] }), { status: 200 });
    };
    const wall = await collectExtendedWall({ CONGRESS_API_KEY: "sample" }, "macro", {
      fetchImpl,
      now: () => new Date("2026-12-10T21:00:00Z"),
    });
    expect(wall.failures).toEqual([]);
    expect(wall.items.filter(i => i.kind === "government").map(i => i.label)).toEqual([
      "Financial market structure and investor protection bill",
    ]);
    expect(new URL(called).searchParams.get("sort")).toBe("updateDate desc");
    expect(called).toContain("sort=updateDate+desc");
    expect(new URL(called).searchParams.get("fromDateTime")).toContain("2026-11-");
  });

  it("does not expose old regulatory lists in the social media interface", () => {
    const ui = read("src/ui/tracker-entry.tsx");
    expect(ui).not.toContain("Government and regulatory announcements");
    expect(ui).toContain("social-post-grid");
  });

  it("fades the edges of the original scrolling components and formats compact quote observation timestamps", () => {
    const css = read("public/styles.css");
    expect(css).toContain("#market-quote-slider {");
    expect(css).toContain("mask-image: linear-gradient(");
    expect(css).toContain("#news-headlines {");
    const adapter = read("src/ui/market-extensions.tsx");
    expect(adapter).toContain("formatQuoteObservation(item.publishedAt)");
    expect(adapter).not.toContain('item.source}{item.publishedAt ? " · " + item.publishedAt : ""}');
  });
});
