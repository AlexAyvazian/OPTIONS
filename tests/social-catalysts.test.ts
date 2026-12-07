import { describe, expect, it } from "vitest";
import { deriveSocialCatalysts } from "../src/intelligence/social-catalysts.js";

describe("social catalyst analysis", () => {
  it("keeps the raw Trump post while transparently mapping tariff/semiconductor exposure", () => {
    const now = new Date("2026-12-07T14:30:00.000Z");
    const result = deriveSocialCatalysts([{
      source: "Truth Social",
      category: "social-announcement",
      retrievedAt: now.toISOString(),
      data: [{
        id: "1",
        authorHandle: "realDonaldTrump",
        authorName: "Donald J. Trump",
        timestamp: "2026-12-07T14:20:00.000Z",
        url: "https://truthsocial.com/@realDonaldTrump/1",
        text: "I am announcing a 25% tariff on semiconductors from China.",
      }],
      raw: {},
    }], "NVDA", now);
    expect(result.events).toHaveLength(1);
    expect(result.events[0].rawText).toContain("25% tariff");
    expect(result.events[0].topics).toEqual(expect.arrayContaining(["tariffs", "semiconductors", "china"]));
    expect(result.events[0].affectedAssets).toEqual(expect.arrayContaining(["NVDA", "AMD", "TSM", "SMH", "SOXX"]));
    expect(result.events[0].severity).toBe("high");
    expect(result.events[0].ageMinutes).toBe(10);
  });
});
