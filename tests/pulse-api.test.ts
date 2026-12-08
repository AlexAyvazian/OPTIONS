import { describe, expect, it, vi } from "vitest";
import { createPulseHandler } from "../src/api/pulse.js";

const NOW = new Date("2026-12-08T08:15:00.000Z");

describe("market pulse dashboard", () => {
  it("returns social posts, official government announcements, and network links without a ticker", async () => {
    const fetchImpl = vi.fn(async (input: string | URL | Request) => {
      const url = new URL(String(input));

      if (url.hostname === "truthsocial.com" && url.pathname === "/api/v1/accounts/lookup") {
        return new Response(JSON.stringify({ id: "107780257626128497" }), { status: 200 });
      }

      if (url.hostname === "truthsocial.com" && url.pathname.includes("/statuses")) {
        return new Response(JSON.stringify([{
          id: "1",
          created_at: "2026-12-08T08:05:00.000Z",
          url: "https://truthsocial.com/@realDonaldTrump/1",
          content: "New tariffs on imported autos and chips.",
          account: { acct: "realDonaldTrump", display_name: "Donald J. Trump" },
        }]), { status: 200 });
      }

      if (url.hostname === "www.federalreserve.gov") {
        return new Response(`<?xml version="1.0"?><rss><channel><item>
          <title>Federal Reserve issues monetary policy statement</title>
          <link>https://www.federalreserve.gov/newsevents/pressreleases/monetary20261208a.htm</link>
          <pubDate>Tue, 08 Dec 2026 07:45:00 GMT</pubDate>
          <description>Federal Reserve statement on interest rates.</description>
        </item></channel></rss>`, { status: 200, headers: { "content-type": "application/xml" } });
      }

      if (url.hostname === "www.sec.gov") {
        return new Response(`<?xml version="1.0"?><rss><channel><item>
          <title>SEC announces market structure proposal</title>
          <link>https://www.sec.gov/newsroom/press-releases/example</link>
          <pubDate>Tue, 08 Dec 2026 07:30:00 GMT</pubDate>
          <description>Proposal affecting securities market structure.</description>
        </item></channel></rss>`, { status: 200, headers: { "content-type": "application/xml" } });
      }

      if (url.hostname === "home.treasury.gov") {
        return new Response(`<html><body>
          <time datetime="2026-12-08T07:00:00Z">December 8, 2026</time>
          <a href="/news/press-releases/jy9999">Treasury announces sanctions action</a>
        </body></html>`, { status: 200, headers: { "content-type": "text/html" } });
      }

      throw new Error("unexpected URL " + url.toString());
    });

    const handler = createPulseHandler(
      { PUBLIC_FEEDS_ENABLED: "true" },
      { fetchImpl, now: () => new Date(NOW) },
    );

    const response = await handler(new Request("https://optionguard.test/api/pulse"));
    expect(response.status).toBe(200);

    const body = await response.json();
    expect(body.social.posts).toHaveLength(1);
    expect(body.social.posts[0]).toEqual(expect.objectContaining({
      authorHandle: "realDonaldTrump",
    }));
    expect(body.government.items.map((item: any) => item.source)).toEqual(
      expect.arrayContaining(["Federal Reserve", "SEC", "U.S. Treasury"]),
    );
    expect(body.network.nodes.length).toBeGreaterThan(3);
    expect(body.network.edges.length).toBeGreaterThan(2);
  });
});
