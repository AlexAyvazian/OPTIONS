import { describe, expect, it, vi } from "vitest";
import { createTruthSocialClient } from "../src/providers/truth-social.js";

describe("Truth Social public announcements", () => {
  it("retrieves public posts without an API key and preserves the exact post", async () => {
    const fetchImpl = vi.fn(async (input: string | URL | Request) => {
      const url = new URL(String(input));
      if (url.pathname === "/api/v1/accounts/lookup") {
        expect(url.searchParams.get("acct")).toBe("realDonaldTrump");
        return new Response(JSON.stringify({
          id: "107780257626128497",
          acct: "realDonaldTrump",
          display_name: "Donald J. Trump",
        }), { status: 200 });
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

    const client = createTruthSocialClient({
      fetchImpl,
      now: () => new Date("2026-12-07T14:21:00Z"),
    });
    const result = await client.getPublicPosts("realDonaldTrump", 10);

    expect(result.source).toBe("Truth Social");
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

  it("falls back to the labeled Trump's Truth RSS archive when the direct API blocks the request",async()=>{
    const fetchImpl=vi.fn(async(input:string|URL|Request)=>{
      const url=new URL(String(input));
      if(url.hostname==="truthsocial.com"){
        return new Response("Forbidden",{status:403,statusText:"Forbidden"});
      }
      if(url.hostname==="www.trumpstruth.org"&&url.pathname==="/feed"){
        expect(url.searchParams.get("limit")).toBe("10");
        return new Response(`<?xml version="1.0"?>
<rss version="2.0"><channel>
<title>Trump’s Truth - Latest Posts</title>
<item>
<title><![CDATA[To Members of the Federal Reserve Board: Rates should go down.]]></title>
<link>https://www.trumpstruth.org/statuses/43913</link>
<guid>https://www.trumpstruth.org/statuses/43913</guid>
<pubDate>Wed, 09 Dec 2026 00:26:15 +0000</pubDate>
<description><![CDATA[<p>To Members of the Federal Reserve Board: Rates should go down.</p>]]></description>
</item>
</channel></rss>`,{status:200,headers:{"content-type":"application/rss+xml"}});
      }
      throw new Error("Unexpected URL "+url.toString());
    });

    const client=createTruthSocialClient({
      fetchImpl,
      now:()=>new Date("2026-12-09T00:30:00Z"),
    });
    const result=await client.getPublicPosts("realDonaldTrump",10);

    expect(result.source).toBe("Trump's Truth archive");
    expect(result.category).toBe("social-announcement");
    expect(result.data).toEqual([{
      id:"43913",
      authorHandle:"realDonaldTrump",
      authorName:"Donald J. Trump",
      timestamp:"2026-12-09T00:26:15.000Z",
      url:"https://www.trumpstruth.org/statuses/43913",
      text:"To Members of the Federal Reserve Board: Rates should go down.",
    }]);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });
});
