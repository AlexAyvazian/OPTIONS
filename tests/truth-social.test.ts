import { describe, expect, it, vi } from "vitest";
import { createTruthSocialClient } from "../src/providers/truth-social.js";

describe("Truth Social public announcements", () => {
  it("retrieves public posts without an API key and preserves the exact post", async () => {
    const fetchImpl = vi.fn(async (input: string | URL | Request) => {
      const url = new URL(String(input));
      if (url.pathname === "/api/v1/accounts/lookup") {
        expect(url.searchParams.get("acct")).toBe("realDonaldTrump");
        return new Response(JSON.stringify({ id: "107780257626128497", acct: "realDonaldTrump", display_name: "Donald J. Trump" }), { status: 200 });
      }
      if (url.pathname === "/api/v1/accounts/107780257626128497/statuses") {
        return new Response(JSON.stringify([{
          id: "123",
          created_at: "2026-12-07T14:20:00.000Z",
          url: "https://truthsocial.com/@realDonaldTrump/123",
          content: "<p>25% tariff on semiconductors from China.</p>",
          account: { acct: "realDonaldTrump", display_name: "Donald J. Trump" },
          reblog: null,
        }]), { status: 200 });
      }
      throw new Error("Unexpected URL " + url.toString());
    });
    const client = createTruthSocialClient({ fetchImpl, now: () => new Date("2026-12-07T14:21:00Z") });
    const result = await client.getPublicPosts("realDonaldTrump", 10);
    expect(result.category).toBe("social-announcement");
    expect(result.data[0]).toEqual({
      id: "123",
      authorHandle: "realDonaldTrump",
      authorName: "Donald J. Trump",
      timestamp: "2026-12-07T14:20:00.000Z",
      url: "https://truthsocial.com/@realDonaldTrump/123",
      text: "25% tariff on semiconductors from China.",
    });
  });
});
