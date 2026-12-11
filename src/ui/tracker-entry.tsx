import React, { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import { DailyCurrencyWheel, MarketQuoteSlider } from "./market-extensions.js";
import { FloatingDock } from "../../components/ui/floating-dock.js";
import { Marquee } from "../../registry/magicui/marquee.js";
import { AnimatedList } from "../../registry/magicui/animated-list.js";
import { ClientTweetCard } from "../../components/smoothui/tweet-card/client.js";
import {
  IconChartCandle, IconNews, IconWorld,
  IconChartBar, IconClock, IconHome,
} from "@tabler/icons-react";

type WallItem = {
  source: string;
  kind: string;
  label: string;
  url?: string | null;
  publishedAt?: string | null;
  detail?: string | null;
};
type WallSource = {
  id: string;
  name: string;
  configured: boolean;
  active: boolean;
};
type WallFailure = { source: string; message: string };
type WallResult = {
  items: WallItem[];
  sources: WallSource[];
  failures: WallFailure[];
  generatedAt: string;
};
type SocialEvent = {
  source: string;
  authorHandle: string | null;
  authorName?: string | null;
  timestamp: string;
  rawText: string;
  url: string | null;
  topics?: string[];
  affectedAssets?: string[];
};
const apiBase = (document.querySelector<HTMLMetaElement>('meta[name="market-api-base"]')?.content ?? "").replace(/\/$/, "");

async function loadScope(scope: "fast" | "news" | "macro"): Promise<WallResult> {
  const response = await fetch(apiBase + "/api/wall?scope=" + scope, { headers: { Accept: "application/json" } });
  if (!response.ok) throw new Error("Provider endpoint HTTP " + response.status);
  const result = await response.json();
  if (!Array.isArray(result.items) || !Array.isArray(result.sources) || !Array.isArray(result.failures)) {
    throw new Error("Provider endpoint returned invalid data");
  }
  return result as WallResult;
}
const asTime = (value?: string | null) => {
  if (!value || !Number.isFinite(Date.parse(value))) return "Time unavailable";
  return new Date(value).toLocaleString();
};
const validHttp = (value: string | null | undefined): value is string => {
  if (!value) return false;
  try { return ["https:", "http:"].includes(new URL(value).protocol); } catch { return false; }
};
const xPostId = (url: string | null): string | null => {
  if (!validHttp(url)) return null;
  const parsed = new URL(url);
  if (!/^(x\.com|twitter\.com|www\.twitter\.com|www\.x\.com)$/i.test(parsed.hostname)) return null;
  return parsed.pathname.match(/\/status\/(\d{8,24})/i)?.[1] ?? null;
};

function NewsStream() {
  const [news, setNews] = useState<WallItem[]>([]);
  const [message, setMessage] = useState("Checking configured market-news sources…");
  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const scope = await loadScope("news");
        if (!active) return;
        setNews(scope.items.filter((item) => item.kind === "news" && validHttp(item.url) && Boolean(item.label)));
        const count = scope.items.filter((item) => item.kind === "news" && validHttp(item.url)).length;
        setMessage(count ? "News source timestamps are shown as published." : "No verified news headlines from configured sources.");
      } catch (error) {
        if (active) setMessage("News unavailable: " + (error instanceof Error ? error.message : String(error)));
      }
    };
    void load();
    const timer = setInterval(load, 5 * 60_000);
    return () => { active = false; clearInterval(timer); };
  }, []);
  if (!news.length) return <p className="source-message" role="status">{message}</p>;
  return (
    <>
      <Marquee pauseOnHover className="[--duration:40s]" repeat={4}>
        {news.map((item, i) => (
          <a key={item.url + String(i)} className="source-headline" href={item.url!} target="_blank" rel="noopener noreferrer" title={item.detail ?? ""}>
            <span className="source-headline-name">{item.source} · {asTime(item.publishedAt)}</span>
            <span>{item.label}</span>
          </a>
        ))}
      </Marquee>
      <p className="source-message" role="status">{message}</p>
    </>
  );
}

function SocialPulse() {
  const [posts, setPosts] = useState<SocialEvent[]>([]);
  const [message, setMessage] = useState("Loading recent public social posts…");

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const response = await fetch(apiBase + "/api/analyze?symbol=SPY&profile=live", {
          headers: { Accept: "application/json" },
        });
        if (!response.ok) throw new Error("Social feed HTTP " + response.status);
        const report = await response.json();
        if (!active) return;
        const events: SocialEvent[] = Array.isArray(report?.social?.events) ? report.social.events : [];
        const topicsByUrl = new Map<string, SocialEvent>(events.filter((item) => validHttp(item.url)).map((item): [string, SocialEvent] => [item.url!, item]));
        const evidence = Array.isArray(report?.snapshot?.evidence) ? report.snapshot.evidence : [];
        const rawPosts: SocialEvent[] = evidence
          .filter((item: any) => item?.category === "social-announcement" && Array.isArray(item.data))
          .flatMap((item: any) => item.data.flatMap((row: any) => {
            if (!row || typeof row !== "object") return [];
            const event = topicsByUrl.get(row.url);
            return [{
              source: item.source,
              authorHandle: typeof row.authorHandle === "string" ? row.authorHandle : null,
              authorName: typeof row.authorName === "string" ? row.authorName : null,
              timestamp: row.timestamp,
              url: row.url,
              rawText: row.text,
              topics: event?.topics ?? [],
              affectedAssets: event?.affectedAssets ?? [],
            }];
          }));
        // Only present public posts with a plausible market catalyst as market intelligence.
        const marketRelated = /\b(stock|market|dow|nasdaq|tariff|trade|fed(?:eral reserve)?|interest|rates?|inflation|bank|oil|energy|china|war|iran|military|crypto|bitcoin|jobs|employment|unemployment|treasury|dollar|economy|economic|manufactur\w*|export|sanction|tax|budget|semiconductor|chip|housing)\b/i;
        const cutoff = Date.now() - 7 * 24 * 60 * 60 * 1000;
        const verified = [...rawPosts, ...events].filter((post) =>
          post &&
          typeof post.rawText === "string" &&
          post.rawText.trim().length >= 28 &&
          marketRelated.test(post.rawText) &&
          !/^(View (video|image)|RT:\s*https?:\/\/)/i.test(post.rawText.trim()) &&
          Number.isFinite(Date.parse(post.timestamp)) &&
          Date.parse(post.timestamp) >= cutoff &&
          validHttp(post.url)
        );
        const unique = new Map<string, SocialEvent>();
        for (const post of verified) if (post.url) {
          const before = unique.get(post.url);
          // Keep any market-context tags derived from the same actual post.
          unique.set(post.url, before
            ? { ...before, topics: before.topics?.length ? before.topics : post.topics, affectedAssets: before.affectedAssets?.length ? before.affectedAssets : post.affectedAssets }
            : post);
        }
        const sorted = [...unique.values()].sort((a, b) =>
          Date.parse(b.timestamp) - Date.parse(a.timestamp)
        );
        setPosts(sorted);
        setMessage(sorted.length
          ? "Public posts · linked originals and timestamps; related markets are keyword matches, not trading signals."
          : "No recent, verifiable social posts from the currently available feeds.");
      } catch (error) {
        if (active) setMessage("Social media unavailable: " +
          (error instanceof Error ? error.message : String(error)));
      }
    };
    void load();
    const timer = setInterval(load, 2 * 60_000);
    return () => { active = false; clearInterval(timer); };
  }, []);

  return (
    <>
      <AnimatedList className="social-post-grid" delay={280}>
        {posts.slice(0, 8).reverse().map((post) => {
          const id = xPostId(post.url);
          if (id) return <ClientTweetCard key={post.url} id={id} />;
          return (
            <article className="social-post" key={post.url}>
              <div className="social-post-heading">
                <strong>{post.authorName || (post.authorHandle ? "@" + post.authorHandle : post.source)}</strong>
                <small>{post.source} · {asTime(post.timestamp)}</small>
              </div>
              <a href={post.url!} target="_blank" rel="noopener noreferrer" className="social-post-text">
                {post.rawText}
              </a>
              {post.topics?.length ? <small className="social-post-topics">Topics: {post.topics.join(" · ")}</small> : null}
              {post.affectedAssets?.length ? <small className="social-post-topics">Related markets: {post.affectedAssets.join(" · ")}</small> : null}
            </article>
          );
        })}
      </AnimatedList>
      <p className="source-message" role="status">{message}</p>
    </>
  );
}

function NativeDock() {
  const cls = "h-full w-full text-neutral-500 dark:text-neutral-300";
  const entries = [
    { title: "Home", href: "/", icon: <IconHome className={cls} /> },
    { title: "Market quotes", href: "/market-quotes.html", icon: <IconChartBar className={cls} /> },
    { title: "World clocks", href: "/world-clocks.html", icon: <IconClock className={cls} /> },
    { title: "Currencies", href: "/currencies.html", icon: <IconWorld className={cls} /> },
    { title: "Technical indicators", href: "/indicators.html", icon: <IconChartCandle className={cls} /> },
    { title: "Price charts", href: "/charts.html", icon: <IconChartBar className={cls} /> },
    { title: "News", href: "/news.html", icon: <IconNews className={cls} /> },
    { title: "Social media", href: "/social.html", icon: <IconWorld className={cls} /> },
  ];
  return <FloatingDock items={entries} />;
}
const mounts: Array<[string, React.ReactElement]> = [
  ["market-quote-slider", <MarketQuoteSlider />],
  ["daily-currency-wheel", <DailyCurrencyWheel />],
  ["news-headlines", <NewsStream />],
  ["social-feed", <SocialPulse />],
  ["floating-dock", <NativeDock />],
];
for (const [id, component] of mounts) {
  const element = document.getElementById(id);
  if (element) createRoot(element).render(component);
}
