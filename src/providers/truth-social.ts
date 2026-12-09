import { requestJson } from "./http.js";
import type { Clock, FetchLike, ProviderEnvelope } from "./types.js";

const SOURCE = "Truth Social";
const ARCHIVE_SOURCE = "Trump's Truth archive";
const DEFAULT_BASE_URL = "https://truthsocial.com";
const DEFAULT_ARCHIVE_FEED_URL = "https://www.trumpstruth.org/feed";

export interface PublicSocialPost {
  id: string;
  authorHandle: string;
  authorName: string;
  timestamp: string;
  url: string;
  text: string;
}

export interface TruthSocialClientOptions {
  fetchImpl?: FetchLike;
  now?: Clock;
  baseUrl?: string;
  archiveFeedUrl?: string;
}

export interface TruthSocialClient {
  getPublicPosts(
    handle: string,
    limit?: number,
  ): Promise<ProviderEnvelope<PublicSocialPost[]>>;
}

function cleanHandle(value: string): string {
  const clean = value.trim().replace(/^@/, "");
  if (!clean) throw new Error("Truth Social handle is required");
  return clean;
}

function decodeHtml(value: string): string {
  return value
    .replace(/^\s*<!\[CDATA\[/i, "")
    .replace(/\]\]>\s*$/i, "")
    .replace(/<br\s*\/?\s*>/gi, "\n")
    .replace(/<\/p>\s*<p>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#8217;|&rsquo;/g, "’")
    .replace(/&#8216;|&lsquo;/g, "‘")
    .replace(/&#8220;|&ldquo;/g, "“")
    .replace(/&#8221;|&rdquo;/g, "”")
    .replace(/\u00a0/g, " ")
    .replace(/\s+\n/g, "\n")
    .replace(/\n\s+/g, "\n")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

function iso(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? new Date(parsed).toISOString() : null;
}

function xmlTag(item:string,name:string):string{
  const pattern=new RegExp(
    "<"+name+"(?:\\s[^>]*)?>([\\s\\S]*?)<\\/"+name+">",
    "i",
  );
  return pattern.exec(item)?.[1]?.trim()??"";
}

function parseArchiveFeed(xml:string,limit:number):PublicSocialPost[]{
  const entries=xml.match(/<item\b[\s\S]*?<\/item>/gi)??[];
  return entries.slice(0,limit).flatMap((item)=>{
    const url=decodeHtml(xmlTag(item,"link"));
    const timestamp=iso(decodeHtml(xmlTag(item,"pubDate")));
    const description=decodeHtml(xmlTag(item,"description"));
    const title=decodeHtml(xmlTag(item,"title"));
    const text=description||title;
    const id=/\/statuses\/(\d+)/.exec(url)?.[1]??"";
    if(!url||!timestamp||!text||!id)return [];
    return [{
      id,
      authorHandle:"realDonaldTrump",
      authorName:"Donald J. Trump",
      timestamp,
      url,
      text,
    }];
  });
}

export function createTruthSocialClient(
  options: TruthSocialClientOptions = {},
): TruthSocialClient {
  const fetchImpl = options.fetchImpl ?? fetch;
  const now = options.now ?? (() => new Date());
  const baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/$/, "");
  const archiveFeedUrl = options.archiveFeedUrl ?? DEFAULT_ARCHIVE_FEED_URL;
  const accountIds = new Map<string, string>();

  async function accountId(handle: string): Promise<string> {
    const cached = accountIds.get(handle.toLowerCase());
    if (cached) return cached;

    const url = new URL(baseUrl + "/api/v1/accounts/lookup");
    url.searchParams.set("acct", handle);
    const raw = await requestJson<any>({
      source: SOURCE,
      url,
      fetchImpl,
      init: {
        method: "GET",
        headers: { Accept: "application/json", "User-Agent": "TradersReceipts/1.0" },
      },
    });
    const id = typeof raw?.id === "string" ? raw.id.trim() : "";
    if (!id) throw new Error(SOURCE + " account lookup returned no id for @" + handle);
    accountIds.set(handle.toLowerCase(), id);
    return id;
  }

  async function directPosts(
    handle:string,
    limit:number,
  ):Promise<ProviderEnvelope<PublicSocialPost[]>>{
    const id = await accountId(handle);
    const url = new URL(
      baseUrl + "/api/v1/accounts/" + encodeURIComponent(id) + "/statuses",
    );
    url.searchParams.set("limit", String(limit));
    url.searchParams.set("exclude_reblogs", "true");
    url.searchParams.set("exclude_replies", "true");

    const raw = await requestJson<any>({
      source: SOURCE,
      url,
      fetchImpl,
      init: {
        method: "GET",
        headers: { Accept: "application/json", "User-Agent": "TradersReceipts/1.0" },
      },
    });

    const rows = Array.isArray(raw) ? raw : [];
    const data: PublicSocialPost[] = rows
      .map((row: any) => {
        if (row?.reblog) return null;
        const timestamp = iso(row?.created_at);
        const postId = typeof row?.id === "string" ? row.id : "";
        const postUrl = typeof row?.url === "string" ? row.url : "";
        if (!timestamp || !postId || !postUrl) return null;

        const account =
          row?.account && typeof row.account === "object" ? row.account : {};
        return {
          id: postId,
          authorHandle:
            typeof account.acct === "string" && account.acct.trim()
              ? account.acct
              : handle,
          authorName:
            typeof account.display_name === "string" &&
            account.display_name.trim()
              ? decodeHtml(account.display_name)
              : handle,
          timestamp,
          url: postUrl,
          text: decodeHtml(typeof row?.content === "string" ? row.content : ""),
        };
      })
      .filter(
        (row: PublicSocialPost | null): row is PublicSocialPost => row != null,
      );

    return {
      source: SOURCE,
      category: "social-announcement",
      retrievedAt: now().toISOString(),
      data,
      raw,
    };
  }

  async function archivedTrumpPosts(
    limit:number,
  ):Promise<ProviderEnvelope<PublicSocialPost[]>>{
    const url=new URL(archiveFeedUrl);
    url.searchParams.set("limit",String(limit));
    const response=await fetchImpl(url,{
      method:"GET",
      headers:{
        Accept:"application/rss+xml, application/xml, text/xml, */*",
        "User-Agent":"TradersReceipts/1.0",
      },
    });
    if(!response.ok){
      throw new Error(
        ARCHIVE_SOURCE+" request failed with HTTP "+
        response.status+" "+response.statusText,
      );
    }
    const raw=await response.text();
    const data=parseArchiveFeed(raw,limit);
    if(data.length===0){
      throw new Error(ARCHIVE_SOURCE+" returned no usable posts");
    }
    return {
      source:ARCHIVE_SOURCE,
      category:"social-announcement",
      retrievedAt:now().toISOString(),
      data,
      raw,
    };
  }

  return {
    async getPublicPosts(inputHandle, requestedLimit = 20) {
      const handle = cleanHandle(inputHandle);
      const limit = Math.max(1, Math.min(40, Math.trunc(requestedLimit)));

      try{
        return await directPosts(handle,limit);
      }catch(error){
        if(handle.toLowerCase()!=="realdonaldtrump")throw error;
        return archivedTrumpPosts(limit);
      }
    },
  };
}
