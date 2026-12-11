import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
const read = (path: string) => readFileSync(new URL("../" + path, import.meta.url), "utf8");

describe("exact original animated live social timeline", () => {
  it("copies the supplied Magic UI AnimatedList byte-for-byte", () => {
    const registry = JSON.parse(read("vendor/upstream/magicui/animated-list.registry.json"));
    expect(read("registry/magicui/animated-list.tsx")).toBe(registry.files[0].content);
  });

  it("shows real source-linked posts through AnimatedList without demo data or frames", () => {
    const ui = read("src/ui/tracker-entry.tsx");
    expect(ui).toContain('from "../../registry/magicui/animated-list.js"');
    expect(ui).toContain('<AnimatedList className="social-post-grid"');
    expect(ui).toContain("post.rawText");
    expect(ui).toContain("post.url");
    expect(ui).not.toContain("AnimatedBeamDemo");
    expect(ui).not.toContain("SelectedAnimations");
    expect(ui).not.toContain("Math.random");
  });
});
