import type { ProviderEnvelope } from "../providers/types.js";

export type SocialCatalystSeverity = "none" | "low" | "medium" | "high";

export interface SocialCatalystEvent {
  source: string;
  authorHandle: string | null;
  authorName: string | null;
  timestamp: string;
  ageMinutes: number;
  url: string | null;
  rawText: string;
  topics: string[];
  affectedAssets: string[];
  severity: Exclude<SocialCatalystSeverity, "none">;
  mappingMethod: string;
}

export interface SocialCatalystAnalysis {
  events: SocialCatalystEvent[];
  highestSeverity: SocialCatalystSeverity;
  newestAgeMinutes: number | null;
}

const TOPICS: Array<{ topic: string; pattern: RegExp }> = [
  { topic: "tariffs", pattern: /\b(tariff|tariffs|duty|duties)\b/i },
  {
    topic: "semiconductors",
    pattern: /\b(semiconductor|semiconductors|chip|chips|gpu|gpus)\b/i,
  },
  { topic: "china", pattern: /\b(china|chinese|beijing)\b/i },
  { topic: "oil-energy", pattern: /\b(oil|crude|opec|energy|drilling)\b/i },
  {
    topic: "autos",
    pattern: /\b(auto|autos|automaker|automakers|vehicle|vehicles|car|cars)\b/i,
  },
  {
    topic: "pharma-health",
    pattern: /\b(pharma|drug|drugs|medicare|medicaid|fda|healthcare)\b/i,
  },
  { topic: "defense", pattern: /\b(defense|military|war|missile|weapons|nato)\b/i },
  { topic: "crypto", pattern: /\b(bitcoin|crypto|cryptocurrency|ethereum)\b/i },
  {
    topic: "fed-rates",
    pattern: /\b(federal reserve|fed|interest rate|rates|powell)\b/i,
  },
];

const ASSETS: Record<string, string[]> = {
  tariffs: ["SPY", "QQQ", "DIA", "IWM"],
  semiconductors: ["NVDA", "AMD", "INTC", "TSM", "ASML", "SMH", "SOXX"],
  china: ["FXI", "KWEB", "BABA", "JD", "PDD"],
  "oil-energy": ["XLE", "USO", "XOM", "CVX"],
  autos: ["TSLA", "F", "GM", "CARZ"],
  "pharma-health": ["XLV", "XBI", "IBB"],
  defense: ["ITA", "XAR", "LMT", "RTX", "NOC"],
  crypto: ["BTC", "ETH", "COIN", "MSTR"],
  "fed-rates": ["SPY", "QQQ", "TLT", "IWM", "KRE"],
};

const severityRank: Record<SocialCatalystSeverity, number> = {
  none: 0,
  low: 1,
  medium: 2,
  high: 3,
};

function severity(
  text: string,
  topics: string[],
): Exclude<SocialCatalystSeverity, "none"> {
  if (
    /\b(tariff|ban|sanction|war|attack|emergency|export control|import restriction)\b/i.test(
      text,
    ) ||
    (topics.includes("semiconductors") && topics.includes("china"))
  ) {
    return "high";
  }

  if (topics.length >= 2) return "medium";
  return "low";
}

function unique(values: string[]): string[] {
  return [...new Set(values)];
}

function escapedSymbol(symbol: string): RegExp {
  const escaped = symbol.replace(/[.*+?^$()|[\]\\{}]/g, "\\$&");
  return new RegExp("\\b" + escaped + "\\b", "i");
}

export function deriveSocialCatalysts(
  evidence: ProviderEnvelope<unknown>[],
  symbol: string,
  now: Date = new Date(),
): SocialCatalystAnalysis {
  const normalizedSymbol = symbol.trim().toUpperCase();
  const symbolPattern = escapedSymbol(normalizedSymbol);
  const events: SocialCatalystEvent[] = [];

  for (const item of evidence) {
    if (
      item.category !== "social-announcement" ||
      !Array.isArray(item.data)
    ) {
      continue;
    }

    for (const raw of item.data) {
      if (!raw || typeof raw !== "object" || Array.isArray(raw)) continue;

      const row = raw as Record<string, unknown>;
      const rawText = typeof row.text === "string" ? row.text.trim() : "";
      const timestamp =
        typeof row.timestamp === "string" ? row.timestamp : "";
      const timestampMs = Date.parse(timestamp);

      if (!rawText || !Number.isFinite(timestampMs)) continue;

      const ageMinutes = Math.max(
        0,
        Math.round((now.getTime() - timestampMs) / 60_000),
      );
      if (ageMinutes > 24 * 60) continue;

      const topics = TOPICS.filter(({ pattern }) =>
        pattern.test(rawText),
      ).map(({ topic }) => topic);
      const assets = unique(
        topics.flatMap((topic) => ASSETS[topic] ?? []),
      );

      if (normalizedSymbol && symbolPattern.test(rawText)) {
        assets.unshift(normalizedSymbol);
      }

      events.push({
        source: item.source,
        authorHandle:
          typeof row.authorHandle === "string" ? row.authorHandle : null,
        authorName:
          typeof row.authorName === "string" ? row.authorName : null,
        timestamp: new Date(timestampMs).toISOString(),
        ageMinutes,
        url: typeof row.url === "string" ? row.url : null,
        rawText,
        topics,
        affectedAssets: unique(assets),
        severity: severity(rawText, topics),
        mappingMethod:
          "OptionGuard keyword/topic exposure map; raw post retained separately",
      });
    }
  }

  events.sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp));

  let highestSeverity: SocialCatalystSeverity = "none";
  for (const event of events) {
    if (severityRank[event.severity] > severityRank[highestSeverity]) {
      highestSeverity = event.severity;
    }
  }

  return {
    events,
    highestSeverity,
    newestAgeMinutes: events[0]?.ageMinutes ?? null,
  };
}
