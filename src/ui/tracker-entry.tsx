import React, { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import { DailyCurrencyWheel, MarketQuoteSlider } from "./market-extensions.js";
import { Tracker, type Color } from "@tremor/react";
import { FloatingDock } from "../../components/ui/floating-dock.js";
import SwitchboardCard from "../../components/smoothui/switchboard-card/index.js";
import { Marquee } from "../../registry/magicui/marquee.js";
import { AnimatedBeamDemo } from "../../registry/example/animated-beam-demo.js";
import { ClientTweetCard } from "../../components/smoothui/tweet-card/client.js";
import {
  IconHome, IconChartCandle, IconNews, IconActivity, IconWorld,
  IconChartBar, IconArrowRight, IconClock,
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
  timestamp: string;
  rawText: string;
  url: string | null;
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

function GovernmentAndSocial() {
  const [macro, setMacro] = useState<WallItem[]>([]);
  const [posts, setPosts] = useState<SocialEvent[]>([]);
  const [message, setMessage] = useState("Checking government and public announcement sources…");
  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const [macroData, analyzeResponse] = await Promise.all([
          loadScope("macro"),
          fetch(apiBase + "/api/analyze?symbol=SPY&profile=live", { headers: { Accept: "application/json" } })
            .then((result) => result.ok ? result.json() : { social: { events: [] } }),
        ]);
        if (!active) return;
        // A market dashboard should not present 2007 acts or unrelated drug recalls as current catalysts.
        const recentCutoff = Date.now() - 14 * 24 * 60 * 60 * 1000;
        const marketRelated = /\\b(financial|market|trading|investor|investment|securit(?:y|ies)|stock|bank(?:s|ing)?|inflation|monetary|federal reserve|interest rate|tariff|trade|tax(?:es|ation)?|fiscal|budget|energy|oil|natural gas|crypto|digital asset|semiconductor|housing|employment|labor|treasury)\\b/i;
        const official = macroData.items.filter((item) =>
          item.kind === "government" &&
          Boolean(item.label) &&
          marketRelated.test(item.label + " " + (item.detail ?? "")) &&
          Number.isFinite(Date.parse(item.publishedAt ?? "")) &&
          Date.parse(item.publishedAt ?? "") >= recentCutoff
        );
        setMacro(official);
        const rows = Array.isArray(analyzeResponse?.social?.events) ? analyzeResponse.social.events : [];
        setPosts(rows.filter((row: SocialEvent) => row && typeof row.rawText === "string" && Boolean(row.timestamp)));
        setMessage(official.length || rows.length
          ? "Source-linked records only; availability depends on configured feeds."
          : "No public announcements returned by configured sources.");
      } catch (error) {
        if (active) setMessage("Announcements unavailable: " + (error instanceof Error ? error.message : String(error)));
      }
    };
    void load();
    const timer = setInterval(load, 10 * 60_000);
    return () => { active = false; clearInterval(timer); };
  }, []);

  const xPost = posts.find((post) => xPostId(post.url));
  const tweetId = xPost ? xPostId(xPost.url) : null;
  return (
    <>
      <div className="source-column">
        <h3>Government and regulatory announcements</h3>
        {macro.length ? <ul className="source-items">{macro.slice(0, 12).map((item, i) => (
          <li key={item.source + item.label + i}>
            {validHttp(item.url)
              ? <a href={item.url} target="_blank" rel="noopener noreferrer">{item.label}</a>
              : <span>{item.label}</span>}
            <small>{item.source} · {asTime(item.publishedAt)}</small>
          </li>
        ))}</ul> : <p className="source-message">No recent market-relevant legislative announcements verified.</p>}
      </div>
      <div className="source-column">
        <h3>Public social announcements</h3>
        {posts.length ? <ul className="source-items">{posts.slice(0, 8).map((post, i) => (
          <li key={post.url + post.timestamp + String(i)}>
            {validHttp(post.url)
              ? <a href={post.url} target="_blank" rel="noopener noreferrer">{post.rawText}</a>
              : <span>{post.rawText}</span>}
            <small>{post.source} · {post.authorHandle ? "@" + post.authorHandle + " · " : ""}{asTime(post.timestamp)}</small>
          </li>
        ))}</ul> : <p className="source-message">No confirmed public posts available from the current data providers.</p>}
      </div>
      <div className="source-column">
        <h3>X post · original SmoothUI Tweet Card</h3>
        {tweetId
          ? <ClientTweetCard id={tweetId} />
          : <p className="source-message">No verified X post IDs in connected feeds. An X embed is not substituted for a Truth Social post.</p>}
      </div>
      <p className="source-message" role="status">{message}</p>
    </>
  );
}

type SourceCheck = { name: string; color: Color; tooltip: string };
function ProviderTracker() {
  const [checks, setChecks] = useState<SourceCheck[]>([]);
  const [message, setMessage] = useState("Checking live provider responses…");
  useEffect(() => {
    let active = true;
    const load = async () => {
      const outcomes = await Promise.allSettled((["fast", "news", "macro"] as const).map(loadScope));
      if (!active) return;
      const records: SourceCheck[] = [];
      for (let i = 0; i < outcomes.length; i += 1) {
        const state = outcomes[i];
        const scope = (["fast", "news", "macro"] as const)[i];
        if (state.status === "rejected") {
          records.push({ name: scope, color: "rose", tooltip: scope + ": provider endpoint could not be reached" });
          continue;
        }
        const result = state.value;
        for (const src of result.sources) {
          const failed = result.failures.some((failure) => failure.source === src.name);
          const returned = result.items.some((item) => item.source === src.name);
          const status = failed ? "request failed" : returned ? "returned data" : src.configured ? "configured; no data verified" : "not configured";
          records.push({
            name: src.name,
            color: (failed ? "rose" : returned ? "emerald" : src.configured ? "yellow" : "gray") as Color,
            tooltip: src.name + ": " + status + " · " + asTime(result.generatedAt),
          });
        }
      }
      setChecks(records);
      setMessage(records.length ? "Latest checks — green: data returned; yellow: configured without verified data; red: failed; gray: not configured."
        : "No provider checks available.");
    };
    void load();
    const timer = setInterval(load, 2 * 60_000);
    return () => { active = false; clearInterval(timer); };
  }, []);
  return (
    <>
      {checks.length ? <Tracker data={checks} /> : <p className="source-message">{message}</p>}
      <p className="source-message" role="status">{message}</p>
    </>
  );
}
function NativeDock() {
  const cls = "h-full w-full text-neutral-500 dark:text-neutral-300";
  const entries = [
    { title: "World watches", href: "#world-watches", icon: <IconClock className={cls} /> },
    { title: "Market indicators", href: "#market-indicators", icon: <IconChartCandle className={cls} /> },
    { title: "Market news", href: "#news-stream", icon: <IconNews className={cls} /> },
    { title: "Announcements", href: "#social-announcements", icon: <IconWorld className={cls} /> },
    { title: "Provider tracker", href: "#provider-tracker", icon: <IconActivity className={cls} /> },
    { title: "Source demos", href: "#source-components", icon: <IconChartBar className={cls} /> },
  ];
  return <FloatingDock items={entries} />;
}
function SelectedAnimations() {
  return (
    <>
      <SwitchboardCard
        title="TRADERS RECEIPTS"
        subtitle="Explore the market intelligence wall"
        href="#market-indicators"
        showButton
      />
      <div className="source-message">Original Magic UI Animated Beam demonstration (not a live data-flow map).</div>
      <AnimatedBeamDemo />
    </>
  );
}
const mounts: Array<[string, React.ReactElement]> = [
  ["market-quote-slider", <MarketQuoteSlider />],
  ["daily-currency-wheel", <DailyCurrencyWheel />],
  ["news-headlines", <NewsStream />],
  ["social-feed", <GovernmentAndSocial />],
  ["tremor-tracker", <ProviderTracker />],
  ["floating-dock", <NativeDock />],
  ["selected-animations", <SelectedAnimations />],
];
for (const [id, component] of mounts) {
  const element = document.getElementById(id);
  if (element) createRoot(element).render(component);
}
