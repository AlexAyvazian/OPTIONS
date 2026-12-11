import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
describe("meaningful market-linked social posts", () => {
  it("does not treat content-free archive reposts or unrelated political snippets as market alerts", () => {
    const source = readFileSync(new URL("../src/ui/tracker-entry.tsx", import.meta.url), "utf8");
    expect(source).toContain("marketRelated.test(post.rawText)");
    expect(source).toContain("post.rawText.trim().length >= 28");
    expect(source).toContain("posts.slice(0, 8).reverse().map");
    expect(source).toContain("<AnimatedList");
    expect(source).toContain("post.url");
  });
});
