// src/providers/http.ts
var ProviderHttpError = class extends Error {
  source;
  status;
  statusText;
  body;
  constructor(args) {
    super(`${args.source} request failed with HTTP ${args.status} ${args.statusText}`);
    this.name = "ProviderHttpError";
    this.source = args.source;
    this.status = args.status;
    this.statusText = args.statusText;
    this.body = args.body;
  }
};
async function readBody(response) {
  const text2 = await response.text();
  if (!text2) return null;
  try {
    return JSON.parse(text2);
  } catch {
    return text2;
  }
}
async function requestJson(args) {
  const response = await args.fetchImpl(args.url, args.init);
  const body = await readBody(response);
  if (!response.ok) {
    throw new ProviderHttpError({
      source: args.source,
      status: response.status,
      statusText: response.statusText,
      body
    });
  }
  return body;
}

// src/providers/bargo-congress.ts
var SOURCE = "Bargo Congress";
var DEFAULT_BASE_URL = "https://www.bargo.ai/free-apis/congress/v1";
function required(name, value2) {
  const clean = value2.trim();
  if (!clean) throw new Error(name + " is required");
  return clean;
}
function stringOrNull(value2) {
  return typeof value2 === "string" && value2.trim() ? value2.trim() : null;
}
function chamber(value2) {
  const clean = stringOrNull(value2)?.toLowerCase();
  return clean === "house" || clean === "senate" ? clean : null;
}
function createBargoCongressClient(options = {}) {
  const fetchImpl = options.fetchImpl ?? fetch;
  const now = options.now ?? (() => /* @__PURE__ */ new Date());
  const baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/$/, "");
  return {
    async getTrades(symbol, requestedLimit = 100) {
      const ticker3 = required("Symbol", symbol).toUpperCase();
      const limit = Math.max(1, Math.min(100, Math.trunc(requestedLimit)));
      const url = new URL(baseUrl + "/trades/" + encodeURIComponent(ticker3));
      url.searchParams.set("limit", String(limit));
      const raw = await requestJson({
        source: SOURCE,
        url,
        fetchImpl,
        init: { method: "GET", headers: { Accept: "application/json" } }
      });
      const rows3 = Array.isArray(raw?.trades) ? raw.trades : [];
      const data = rows3.map((row) => ({
        member: stringOrNull(row?.member),
        chamber: chamber(row?.chamber),
        state: stringOrNull(row?.state),
        ticker: typeof row?.ticker === "string" && row.ticker.trim() ? row.ticker.trim().toUpperCase() : ticker3,
        asset: stringOrNull(row?.asset),
        type: stringOrNull(row?.type),
        amountRange: stringOrNull(row?.amount_range),
        transactionDate: stringOrNull(row?.transaction_date),
        disclosureDate: stringOrNull(row?.disclosure_date),
        filingUrl: stringOrNull(row?.filing_portal)
      }));
      return {
        source: SOURCE,
        category: "congress-trades",
        retrievedAt: now().toISOString(),
        data,
        raw
      };
    }
  };
}

// src/providers/currents.ts
var SOURCE2 = "Currents";
var DEFAULT_BASE_URL2 = "https://api.currentsapi.services";
function required2(name, value2) {
  const clean = value2.trim();
  if (!clean) throw new Error(name + " is required");
  return clean;
}
function iso(value2) {
  if (typeof value2 !== "string") return null;
  const parsed = Date.parse(value2);
  return Number.isFinite(parsed) ? new Date(parsed).toISOString() : null;
}
function createCurrentsClient(options) {
  const apiKey = required2("Currents API key", options.apiKey);
  const fetchImpl = options.fetchImpl ?? fetch;
  const now = options.now ?? (() => /* @__PURE__ */ new Date());
  const baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL2).replace(/\/$/, "");
  return {
    async search(symbol, startDate, endDate, requestedLimit = 20) {
      const normalized = required2("Symbol", symbol).toUpperCase();
      const limit = Math.max(1, Math.min(200, Math.trunc(requestedLimit)));
      const url = new URL(baseUrl + "/v1/search");
      url.searchParams.set("keywords", normalized);
      url.searchParams.set("language", "en");
      url.searchParams.set("page_size", String(limit));
      if (startDate) url.searchParams.set("start_date", startDate.toISOString());
      if (endDate) url.searchParams.set("end_date", endDate.toISOString());
      const raw = await requestJson({
        source: SOURCE2,
        url,
        fetchImpl,
        init: {
          method: "GET",
          headers: { Accept: "application/json", Authorization: "Bearer " + apiKey }
        }
      });
      const rows3 = Array.isArray(raw?.news) ? raw.news : [];
      const data = rows3.map((row) => {
        const title = typeof row?.title === "string" ? row.title.trim() : "";
        const articleUrl = typeof row?.url === "string" ? row.url.trim() : "";
        if (!title || !articleUrl) return null;
        return {
          id: typeof row?.id === "string" ? row.id : null,
          title,
          description: typeof row?.description === "string" ? row.description : null,
          url: articleUrl,
          publishedAt: iso(row?.published),
          source: typeof row?.author === "string" ? row.author : null
        };
      }).filter((row) => row != null);
      return { source: SOURCE2, category: "news", retrievedAt: now().toISOString(), data, raw };
    }
  };
}

// src/providers/finnhub.ts
var SOURCE3 = "Finnhub";
var DEFAULT_BASE_URL3 = "https://finnhub.io/api/v1";
function required3(name, value2) {
  const clean = value2.trim();
  if (!clean) throw new Error(`${name} is required`);
  return clean;
}
function ticker(value2) {
  return required3("Symbol", value2).toUpperCase();
}
function rows(value2) {
  return Array.isArray(value2) ? value2.filter(
    (item) => Boolean(item) && typeof item === "object" && !Array.isArray(item)
  ) : [];
}
function objectRow(value2) {
  return value2 && typeof value2 === "object" && !Array.isArray(value2) ? [value2] : [];
}
function createFinnhubClient(options) {
  const apiKey = required3("Finnhub API key", options.apiKey);
  const fetchImpl = options.fetchImpl ?? fetch;
  const now = options.now ?? (() => /* @__PURE__ */ new Date());
  const baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL3).replace(/\/$/, "");
  const headers = { Accept: "application/json" };
  const request = async (path, category, params, extract) => {
    const url = new URL(`${baseUrl}${path}`);
    url.searchParams.set("token", apiKey);
    for (const [key, value2] of Object.entries(params)) {
      url.searchParams.set(key, value2);
    }
    const raw = await requestJson({
      source: SOURCE3,
      url,
      fetchImpl,
      init: { method: "GET", headers }
    });
    return {
      source: SOURCE3,
      category,
      retrievedAt: now().toISOString(),
      data: extract(raw),
      raw
    };
  };
  return {
    getQuote(symbol) {
      const normalized = ticker(symbol);
      return request(
        "/quote",
        "live-market",
        { symbol: normalized },
        (raw) => objectRow(raw).map((item) => ({
          symbol: normalized,
          ...item
        }))
      );
    },
    getCompanyNews(symbol, from, to) {
      return request(
        "/company-news",
        "news",
        {
          symbol: ticker(symbol),
          from: required3("From date", from),
          to: required3("To date", to)
        },
        rows
      );
    },
    getRecommendationTrends(symbol) {
      return request(
        "/stock/recommendation",
        "analyst-ratings",
        { symbol: ticker(symbol) },
        rows
      );
    },
    getPriceTarget(symbol) {
      return request(
        "/stock/price-target",
        "price-targets",
        { symbol: ticker(symbol) },
        objectRow
      );
    },
    getAggregateIndicator(symbol, resolution) {
      return request(
        "/scan/technical-indicator",
        "technical-analysis",
        {
          symbol: ticker(symbol),
          resolution: required3("Resolution", resolution)
        },
        objectRow
      );
    },
    getSupportResistance(symbol, resolution) {
      return request(
        "/scan/support-resistance",
        "support-resistance",
        {
          symbol: ticker(symbol),
          resolution: required3("Resolution", resolution)
        },
        objectRow
      );
    },
    getNewsSentiment(symbol) {
      return request(
        "/news-sentiment",
        "news-sentiment",
        { symbol: ticker(symbol) },
        objectRow
      );
    }
  };
}

// src/providers/fred.ts
var SOURCE4 = "FRED";
var ENDPOINT = "https://api.stlouisfed.org/fred/series/observations";
function required4(name, value2) {
  const clean = value2.trim();
  if (!clean) throw new Error(`${name} is required`);
  return clean;
}
function createFredClient(options) {
  const apiKey = required4("FRED API key", options.apiKey);
  const fetchImpl = options.fetchImpl ?? fetch;
  const now = options.now ?? (() => /* @__PURE__ */ new Date());
  return {
    async getObservations(seriesId, query = {}) {
      const url = new URL(ENDPOINT);
      url.searchParams.set("series_id", required4("FRED series ID", seriesId));
      url.searchParams.set("api_key", apiKey);
      url.searchParams.set("file_type", "json");
      if (query.limit != null) url.searchParams.set("limit", String(query.limit));
      if (query.sortOrder) url.searchParams.set("sort_order", query.sortOrder);
      if (query.observationStart) {
        url.searchParams.set("observation_start", query.observationStart);
      }
      if (query.observationEnd) {
        url.searchParams.set("observation_end", query.observationEnd);
      }
      if (query.units) url.searchParams.set("units", query.units);
      const raw = await requestJson({
        source: SOURCE4,
        url,
        fetchImpl,
        init: { method: "GET", headers: { Accept: "application/json" } }
      });
      const observations = Array.isArray(raw?.observations) ? raw.observations.map((observation) => {
        const numeric = Number(observation.value);
        return {
          date: String(observation.date),
          value: observation.value === "." || !Number.isFinite(numeric) ? null : numeric
        };
      }) : [];
      return {
        source: SOURCE4,
        category: "macro",
        retrievedAt: now().toISOString(),
        data: observations,
        raw
      };
    }
  };
}

// src/providers/gdelt.ts
var SOURCE5 = "GDELT";
var DEFAULT_BASE_URL4 = "https://api.gdeltproject.org";
function required5(name, value2) {
  const clean = value2.trim();
  if (!clean) throw new Error(name + " is required");
  return clean;
}
function gdeltTimestamp(value2) {
  if (typeof value2 !== "string") return null;
  const clean = value2.trim();
  const match = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/.exec(clean);
  if (!match) return null;
  const parsed = Date.UTC(
    Number(match[1]),
    Number(match[2]) - 1,
    Number(match[3]),
    Number(match[4]),
    Number(match[5]),
    Number(match[6])
  );
  return Number.isFinite(parsed) ? new Date(parsed).toISOString() : null;
}
function createGdeltClient(options = {}) {
  const fetchImpl = options.fetchImpl ?? fetch;
  const now = options.now ?? (() => /* @__PURE__ */ new Date());
  const baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL4).replace(/\/$/, "");
  return {
    async search(symbol, requestedLimit = 20) {
      const normalized = required5("Symbol", symbol).toUpperCase();
      const limit = Math.max(1, Math.min(250, Math.trunc(requestedLimit)));
      const url = new URL(baseUrl + "/api/v2/doc/doc");
      url.searchParams.set("query", normalized + " (stock OR shares OR earnings OR company)");
      url.searchParams.set("mode", "artlist");
      url.searchParams.set("maxrecords", String(limit));
      url.searchParams.set("timespan", "24h");
      url.searchParams.set("sort", "datedesc");
      url.searchParams.set("format", "json");
      const raw = await requestJson({
        source: SOURCE5,
        url,
        fetchImpl,
        init: { method: "GET", headers: { Accept: "application/json" } }
      });
      const rows3 = Array.isArray(raw?.articles) ? raw.articles : [];
      const data = rows3.map((row) => {
        const title = typeof row?.title === "string" ? row.title.trim() : "";
        const articleUrl = typeof row?.url === "string" ? row.url.trim() : "";
        if (!title || !articleUrl) return null;
        return {
          id: null,
          title,
          description: null,
          url: articleUrl,
          publishedAt: gdeltTimestamp(row?.seendate),
          source: typeof row?.domain === "string" ? row.domain : null
        };
      }).filter((row) => row != null);
      return { source: SOURCE5, category: "news", retrievedAt: now().toISOString(), data, raw };
    }
  };
}

// src/providers/sec.ts
var SOURCE6 = "SEC EDGAR";
var BASE_URL = "https://data.sec.gov";
function normalizeCik(cik) {
  const digits = String(cik).trim().replace(/^CIK/i, "").replace(/^0+/, "");
  if (!/^\d+$/.test(digits)) {
    throw new Error("CIK must contain only digits");
  }
  return digits.padStart(10, "0");
}
function createSecClient(options) {
  const userAgent = options.userAgent.trim();
  if (!userAgent) {
    throw new Error("SEC user agent is required");
  }
  const fetchImpl = options.fetchImpl ?? fetch;
  const now = options.now ?? (() => /* @__PURE__ */ new Date());
  let tickerMap = null;
  const headers = {
    Accept: "application/json",
    "Accept-Encoding": "gzip, deflate",
    "User-Agent": userAgent
  };
  const fetchEdgar = async (category, path) => {
    const raw = await requestJson({
      source: SOURCE6,
      url: `${BASE_URL}${path}`,
      fetchImpl,
      init: { method: "GET", headers }
    });
    return {
      source: SOURCE6,
      category,
      retrievedAt: now().toISOString(),
      data: raw,
      raw
    };
  };
  return {
    async resolveCik(symbol) {
      const normalized = symbol.trim().toUpperCase();
      if (!normalized) return null;
      if (!tickerMap) {
        tickerMap = await requestJson({
          source: SOURCE6,
          url: "https://www.sec.gov/files/company_tickers.json",
          fetchImpl,
          init: { method: "GET", headers }
        });
      }
      for (const row of Object.values(tickerMap)) {
        if (typeof row?.ticker !== "string") continue;
        if (row.ticker.trim().toUpperCase() !== normalized) continue;
        const cik = Number(row.cik_str);
        return Number.isFinite(cik) && cik > 0 ? String(Math.trunc(cik)) : null;
      }
      return null;
    },
    getSubmissions(cik) {
      return fetchEdgar(
        "filings",
        `/submissions/CIK${normalizeCik(cik)}.json`
      );
    },
    getCompanyFacts(cik) {
      return fetchEdgar(
        "fundamentals",
        `/api/xbrl/companyfacts/CIK${normalizeCik(cik)}.json`
      );
    }
  };
}

// src/providers/the-news-api.ts
var SOURCE7 = "The News API";
var DEFAULT_BASE_URL5 = "https://api.thenewsapi.com";
function required6(name, value2) {
  const clean = value2.trim();
  if (!clean) throw new Error(name + " is required");
  return clean;
}
function iso2(value2) {
  if (typeof value2 !== "string") return null;
  const parsed = Date.parse(value2);
  return Number.isFinite(parsed) ? new Date(parsed).toISOString() : null;
}
function createTheNewsApiClient(options) {
  const apiToken = required6("The News API token", options.apiToken);
  const fetchImpl = options.fetchImpl ?? fetch;
  const now = options.now ?? (() => /* @__PURE__ */ new Date());
  const baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL5).replace(/\/$/, "");
  return {
    async search(symbol, publishedAfter, requestedLimit = 20) {
      const normalized = required6("Symbol", symbol).toUpperCase();
      const limit = Math.max(1, Math.min(100, Math.trunc(requestedLimit)));
      const url = new URL(baseUrl + "/v1/news/all");
      url.searchParams.set("api_token", apiToken);
      url.searchParams.set("search", normalized);
      url.searchParams.set("language", "en");
      url.searchParams.set("limit", String(limit));
      if (publishedAfter) url.searchParams.set("published_after", publishedAfter.toISOString());
      const raw = await requestJson({
        source: SOURCE7,
        url,
        fetchImpl,
        init: { method: "GET", headers: { Accept: "application/json" } }
      });
      const rows3 = Array.isArray(raw?.data) ? raw.data : [];
      const data = rows3.map((row) => {
        const title = typeof row?.title === "string" ? row.title.trim() : "";
        const articleUrl = typeof row?.url === "string" ? row.url.trim() : "";
        if (!title || !articleUrl) return null;
        return {
          id: typeof row?.uuid === "string" ? row.uuid : null,
          title,
          description: typeof row?.description === "string" ? row.description : null,
          url: articleUrl,
          publishedAt: iso2(row?.published_at),
          source: typeof row?.source === "string" ? row.source : null
        };
      }).filter((row) => row != null);
      return { source: SOURCE7, category: "news", retrievedAt: now().toISOString(), data, raw };
    }
  };
}

// src/providers/market-data.ts
var SOURCE8 = "MarketData.app";
var DEFAULT_BASE_URL6 = "https://api.marketdata.app/v1";
function required7(name, value2) {
  const clean = value2.trim();
  if (!clean) throw new Error(name + " is required");
  return clean;
}
function ticker2(value2) {
  return required7("Symbol", value2).toUpperCase();
}
function success(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error("MarketData.app returned an invalid payload");
  const object = raw;
  if (object.s === "error") throw new Error(typeof object.errmsg === "string" ? object.errmsg : "MarketData.app request failed");
  return object;
}
function at(raw, key, index) {
  const value2 = raw[key];
  return Array.isArray(value2) ? value2[index] : void 0;
}
function chainRows(raw) {
  const symbols = Array.isArray(raw.optionSymbol) ? raw.optionSymbol : [];
  return symbols.map((symbol, index) => ({
    symbol,
    option_type: at(raw, "side", index),
    strike: at(raw, "strike", index),
    expiration: typeof at(raw, "expiration", index) === "number" ? new Date(Number(at(raw, "expiration", index)) * 1e3).toISOString().slice(0, 10) : at(raw, "expiration", index),
    bid: at(raw, "bid", index),
    ask: at(raw, "ask", index),
    last: at(raw, "last", index),
    volume: at(raw, "volume", index),
    open_interest: at(raw, "openInterest", index),
    iv: at(raw, "iv", index),
    delta: at(raw, "delta", index),
    gamma: at(raw, "gamma", index),
    theta: at(raw, "theta", index),
    vega: at(raw, "vega", index),
    updated: at(raw, "updated", index)
  }));
}
function createMarketDataClient(options) {
  const token = required7("MarketData token", options.token);
  const fetchImpl = options.fetchImpl ?? fetch;
  const now = options.now ?? (() => /* @__PURE__ */ new Date());
  const baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL6).replace(/\/$/, "");
  const headers = { Accept: "application/json", Authorization: "Bearer " + token };
  return {
    async getOptionExpirations(symbol) {
      const normalized = ticker2(symbol);
      const url = new URL(baseUrl + "/options/expirations/" + encodeURIComponent(normalized) + "/");
      const raw = success(await requestJson({
        source: SOURCE8,
        url,
        fetchImpl,
        init: { method: "GET", headers }
      }));
      const expirations = Array.isArray(raw.expirations) ? raw.expirations.filter((value2) => typeof value2 === "string").map((date) => ({ date })) : [];
      return {
        source: SOURCE8,
        category: "options-expirations",
        retrievedAt: now().toISOString(),
        data: expirations,
        raw
      };
    },
    async getOptionChain(symbol, expiration) {
      const normalized = ticker2(symbol);
      const url = new URL(baseUrl + "/options/chain/" + encodeURIComponent(normalized) + "/");
      url.searchParams.set("expiration", required7("Expiration", expiration));
      url.searchParams.set("mode", "historical");
      const raw = success(await requestJson({
        source: SOURCE8,
        url,
        fetchImpl,
        init: { method: "GET", headers }
      }));
      return {
        source: SOURCE8,
        category: "options-chain",
        retrievedAt: now().toISOString(),
        data: chainRows(raw),
        raw
      };
    }
  };
}

// src/providers/truth-social.ts
var SOURCE9 = "Truth Social";
var ARCHIVE_SOURCE = "Trump's Truth archive";
var DEFAULT_BASE_URL7 = "https://truthsocial.com";
var DEFAULT_ARCHIVE_FEED_URL = "https://www.trumpstruth.org/feed";
function cleanHandle(value2) {
  const clean = value2.trim().replace(/^@/, "");
  if (!clean) throw new Error("Truth Social handle is required");
  return clean;
}
function decodeHtml(value2) {
  return value2.replace(/^\s*<!\[CDATA\[/i, "").replace(/\]\]>\s*$/i, "").replace(/<br\s*\/?\s*>/gi, "\n").replace(/<\/p>\s*<p>/gi, "\n").replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&#8217;|&rsquo;/g, "\u2019").replace(/&#8216;|&lsquo;/g, "\u2018").replace(/&#8220;|&ldquo;/g, "\u201C").replace(/&#8221;|&rdquo;/g, "\u201D").replace(/\u00a0/g, " ").replace(/\s+\n/g, "\n").replace(/\n\s+/g, "\n").replace(/[ \t]{2,}/g, " ").trim();
}
function iso3(value2) {
  if (typeof value2 !== "string") return null;
  const parsed = Date.parse(value2);
  return Number.isFinite(parsed) ? new Date(parsed).toISOString() : null;
}
function xmlTag(item, name) {
  const pattern = new RegExp(
    "<" + name + "(?:\\s[^>]*)?>([\\s\\S]*?)<\\/" + name + ">",
    "i"
  );
  return pattern.exec(item)?.[1]?.trim() ?? "";
}
function parseArchiveFeed(xml, limit) {
  const entries = xml.match(/<item\b[\s\S]*?<\/item>/gi) ?? [];
  return entries.slice(0, limit).flatMap((item) => {
    const url = decodeHtml(xmlTag(item, "link"));
    const timestamp2 = iso3(decodeHtml(xmlTag(item, "pubDate")));
    const description = decodeHtml(xmlTag(item, "description"));
    const title = decodeHtml(xmlTag(item, "title"));
    const text2 = description || title;
    const id = /\/statuses\/(\d+)/.exec(url)?.[1] ?? "";
    if (!url || !timestamp2 || !text2 || !id) return [];
    return [{
      id,
      authorHandle: "realDonaldTrump",
      authorName: "Donald J. Trump",
      timestamp: timestamp2,
      url,
      text: text2
    }];
  });
}
function createTruthSocialClient(options = {}) {
  const fetchImpl = options.fetchImpl ?? fetch;
  const now = options.now ?? (() => /* @__PURE__ */ new Date());
  const baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL7).replace(/\/$/, "");
  const archiveFeedUrl = options.archiveFeedUrl ?? DEFAULT_ARCHIVE_FEED_URL;
  const accountIds = /* @__PURE__ */ new Map();
  async function accountId(handle) {
    const cached = accountIds.get(handle.toLowerCase());
    if (cached) return cached;
    const url = new URL(baseUrl + "/api/v1/accounts/lookup");
    url.searchParams.set("acct", handle);
    const raw = await requestJson({
      source: SOURCE9,
      url,
      fetchImpl,
      init: {
        method: "GET",
        headers: { Accept: "application/json", "User-Agent": "TradersReceipts/1.0" }
      }
    });
    const id = typeof raw?.id === "string" ? raw.id.trim() : "";
    if (!id) throw new Error(SOURCE9 + " account lookup returned no id for @" + handle);
    accountIds.set(handle.toLowerCase(), id);
    return id;
  }
  async function directPosts(handle, limit) {
    const id = await accountId(handle);
    const url = new URL(
      baseUrl + "/api/v1/accounts/" + encodeURIComponent(id) + "/statuses"
    );
    url.searchParams.set("limit", String(limit));
    url.searchParams.set("exclude_reblogs", "true");
    url.searchParams.set("exclude_replies", "true");
    const raw = await requestJson({
      source: SOURCE9,
      url,
      fetchImpl,
      init: {
        method: "GET",
        headers: { Accept: "application/json", "User-Agent": "TradersReceipts/1.0" }
      }
    });
    const rows3 = Array.isArray(raw) ? raw : [];
    const data = rows3.map((row) => {
      if (row?.reblog) return null;
      const timestamp2 = iso3(row?.created_at);
      const postId = typeof row?.id === "string" ? row.id : "";
      const postUrl = typeof row?.url === "string" ? row.url : "";
      if (!timestamp2 || !postId || !postUrl) return null;
      const account = row?.account && typeof row.account === "object" ? row.account : {};
      return {
        id: postId,
        authorHandle: typeof account.acct === "string" && account.acct.trim() ? account.acct : handle,
        authorName: typeof account.display_name === "string" && account.display_name.trim() ? decodeHtml(account.display_name) : handle,
        timestamp: timestamp2,
        url: postUrl,
        text: decodeHtml(typeof row?.content === "string" ? row.content : "")
      };
    }).filter(
      (row) => row != null
    );
    return {
      source: SOURCE9,
      category: "social-announcement",
      retrievedAt: now().toISOString(),
      data,
      raw
    };
  }
  async function archivedTrumpPosts(limit) {
    const url = new URL(archiveFeedUrl);
    url.searchParams.set("limit", String(limit));
    const response = await fetchImpl(url, {
      method: "GET",
      headers: {
        Accept: "application/rss+xml, application/xml, text/xml, */*",
        "User-Agent": "TradersReceipts/1.0"
      }
    });
    if (!response.ok) {
      throw new Error(
        ARCHIVE_SOURCE + " request failed with HTTP " + response.status + " " + response.statusText
      );
    }
    const raw = await response.text();
    const data = parseArchiveFeed(raw, limit);
    if (data.length === 0) {
      throw new Error(ARCHIVE_SOURCE + " returned no usable posts");
    }
    return {
      source: ARCHIVE_SOURCE,
      category: "social-announcement",
      retrievedAt: now().toISOString(),
      data,
      raw
    };
  }
  return {
    async getPublicPosts(inputHandle, requestedLimit = 20) {
      const handle = cleanHandle(inputHandle);
      const limit = Math.max(1, Math.min(40, Math.trunc(requestedLimit)));
      try {
        return await directPosts(handle, limit);
      } catch (error) {
        if (handle.toLowerCase() !== "realdonaldtrump") throw error;
        return archivedTrumpPosts(limit);
      }
    }
  };
}

// src/providers/twelve-data.ts
var SOURCE10 = "Twelve Data";
var DEFAULT_BASE_URL8 = "https://api.twelvedata.com";
function required8(name, value2) {
  const clean = value2.trim();
  if (!clean) throw new Error(name + " is required");
  return clean;
}
function numberOrNull(value2) {
  const numeric = typeof value2 === "number" ? value2 : typeof value2 === "string" && value2.trim() ? Number(value2) : NaN;
  return Number.isFinite(numeric) ? numeric : null;
}
function utcTimestamp(value2) {
  if (typeof value2 !== "string" || !value2.trim()) return null;
  const clean = value2.trim();
  const normalized = /Z$|[+-]\d\d:\d\d$/.test(clean) ? clean : clean.replace(" ", "T") + "Z";
  const parsed = Date.parse(normalized);
  return Number.isFinite(parsed) ? new Date(parsed).toISOString() : null;
}
function createTwelveDataClient(options) {
  const apiKey = required8("Twelve Data API key", options.apiKey);
  const fetchImpl = options.fetchImpl ?? fetch;
  const now = options.now ?? (() => /* @__PURE__ */ new Date());
  const baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL8).replace(/\/$/, "");
  return {
    async getTimeSeries(symbol, requestOptions = {}) {
      const normalizedSymbol = required8("Symbol", symbol).toUpperCase();
      const interval = requestOptions.interval?.trim() || "5min";
      const outputsize = Math.max(
        30,
        Math.min(5e3, Math.trunc(requestOptions.outputsize ?? 100))
      );
      const url = new URL(baseUrl + "/time_series");
      url.searchParams.set("symbol", normalizedSymbol);
      url.searchParams.set("interval", interval);
      url.searchParams.set("outputsize", String(outputsize));
      url.searchParams.set("timezone", "UTC");
      url.searchParams.set("format", "JSON");
      url.searchParams.set("apikey", apiKey);
      const raw = await requestJson({
        source: SOURCE10,
        url,
        fetchImpl,
        init: { method: "GET", headers: { Accept: "application/json" } }
      });
      if (raw?.status === "error" || raw?.code) {
        const message = typeof raw?.message === "string" ? raw.message : "Twelve Data API error";
        throw new Error(SOURCE10 + " request failed: " + message);
      }
      const values = Array.isArray(raw?.values) ? raw.values : [];
      const data = values.map((row) => {
        const timestamp2 = utcTimestamp(row?.datetime);
        if (!timestamp2) return null;
        return {
          symbol: normalizedSymbol,
          timestamp: timestamp2,
          open: numberOrNull(row?.open),
          high: numberOrNull(row?.high),
          low: numberOrNull(row?.low),
          close: numberOrNull(row?.close),
          volume: numberOrNull(row?.volume)
        };
      }).filter((row) => row != null);
      return {
        source: SOURCE10,
        category: "market-bars",
        retrievedAt: now().toISOString(),
        data,
        raw
      };
    }
  };
}

// src/config/provider-runtime.ts
function value(env, key) {
  const candidate = env[key]?.trim();
  return candidate ? candidate : void 0;
}
function firstValue(env, keys) {
  for (const key of keys) {
    const candidate = value(env, key);
    if (candidate) return candidate;
  }
  return void 0;
}
function keyedStatus(id, name, envKey, configured) {
  return { id, name, configured, missing: configured ? [] : [envKey], access: "free-core" };
}
function createProviderRuntime(env, options = {}) {
  const clients = {};
  const status = [];
  const rawFetch = options.fetchImpl ?? globalThis.fetch;
  const fetchImpl = options.fetchImpl ? options.fetchImpl : (input, init) => Reflect.apply(rawFetch, globalThis, [input, init]);
  const marketData = firstValue(env, ["MARKETDATA_TOKEN", "MARKETDATA_API_KEY"]);
  status.push(keyedStatus(
    "marketData",
    "MarketData.app",
    "MARKETDATA_TOKEN",
    Boolean(marketData)
  ));
  if (marketData) {
    clients.marketData = createMarketDataClient({
      token: marketData,
      fetchImpl,
      now: options.now
    });
  }
  const twelveData = firstValue(env, ["TWELVE_DATA_API_KEY", "TWELVEDATA_API_KEY"]);
  status.push(keyedStatus(
    "twelveData",
    "Twelve Data",
    "TWELVE_DATA_API_KEY",
    Boolean(twelveData)
  ));
  if (twelveData) {
    clients.twelveData = createTwelveDataClient({
      apiKey: twelveData,
      fetchImpl,
      now: options.now
    });
  }
  const finnhub = value(env, "FINNHUB_API_KEY");
  status.push(keyedStatus("finnhub", "Finnhub", "FINNHUB_API_KEY", Boolean(finnhub)));
  if (finnhub) {
    clients.finnhub = createFinnhubClient({
      apiKey: finnhub,
      fetchImpl,
      now: options.now
    });
  }
  const newsToken = firstValue(env, ["THE_NEWS_API_TOKEN", "THENEWS_API_KEY"]);
  status.push(keyedStatus(
    "theNewsApi",
    "The News API",
    "THE_NEWS_API_TOKEN",
    Boolean(newsToken)
  ));
  if (newsToken) {
    clients.theNewsApi = createTheNewsApiClient({
      apiToken: newsToken,
      fetchImpl,
      now: options.now
    });
  }
  const currents = value(env, "CURRENTS_API_KEY");
  status.push(keyedStatus("currents", "Currents", "CURRENTS_API_KEY", Boolean(currents)));
  if (currents) {
    clients.currents = createCurrentsClient({
      apiKey: currents,
      fetchImpl,
      now: options.now
    });
  }
  const publicFeedsEnabled = (value(env, "PUBLIC_FEEDS_ENABLED") ?? "").toLowerCase() === "true";
  const publicMissing = publicFeedsEnabled ? [] : ["PUBLIC_FEEDS_ENABLED=true"];
  status.push({
    id: "gdelt",
    name: "GDELT",
    configured: publicFeedsEnabled,
    missing: publicMissing,
    access: "free-keyless"
  });
  status.push({
    id: "truthSocial",
    name: "Truth Social public feed",
    configured: publicFeedsEnabled,
    missing: publicMissing,
    access: "free-keyless"
  });
  status.push({
    id: "bargoCongress",
    name: "Bargo Congress disclosures",
    configured: publicFeedsEnabled,
    missing: publicMissing,
    access: "free-keyless"
  });
  if (publicFeedsEnabled) {
    clients.gdelt = createGdeltClient({ fetchImpl, now: options.now });
    clients.truthSocial = createTruthSocialClient({
      fetchImpl,
      now: options.now
    });
    clients.bargoCongress = createBargoCongressClient({
      fetchImpl,
      now: options.now
    });
  }
  const fred = value(env, "FRED_API_KEY");
  status.push(keyedStatus("fred", "FRED", "FRED_API_KEY", Boolean(fred)));
  if (fred) {
    clients.fred = createFredClient({
      apiKey: fred,
      fetchImpl,
      now: options.now
    });
  }
  const secUserAgent = value(env, "SEC_USER_AGENT");
  status.push(keyedStatus("sec", "SEC EDGAR", "SEC_USER_AGENT", Boolean(secUserAgent)));
  if (secUserAgent) {
    clients.sec = createSecClient({
      userAgent: secUserAgent,
      fetchImpl,
      now: options.now
    });
  }
  return { clients, status };
}

// src/core/synthesize.ts
var assertUnitInterval = (name, value2) => {
  if (!Number.isFinite(value2) || value2 < 0 || value2 > 1) {
    throw new RangeError(`${name} must be a finite number between 0 and 1`);
  }
};
var round = (value2) => Math.round(value2);
function synthesizeSignals(signals) {
  for (const signal of signals) {
    assertUnitInterval("strength", signal.strength);
    assertUnitInterval("confidence", signal.confidence);
  }
  const sources = [...new Set(signals.map((signal) => signal.source))];
  let bullishWeight = 0;
  let bearishWeight = 0;
  let confidenceWeight = 0;
  let confidenceWeightedTotal = 0;
  for (const signal of signals) {
    if (signal.direction === "neutral") continue;
    const directionalWeight = signal.strength * signal.confidence;
    if (signal.direction === "bullish") {
      bullishWeight += directionalWeight;
    } else {
      bearishWeight += directionalWeight;
    }
    confidenceWeight += signal.strength;
    confidenceWeightedTotal += signal.confidence * signal.strength;
  }
  const directionalTotal = bullishWeight + bearishWeight;
  if (directionalTotal === 0) {
    return {
      rawSignals: signals,
      sources,
      bullishScore: 0,
      bearishScore: 0,
      netBias: 0,
      confidence: 0,
      conflict: false,
      bias: "neutral"
    };
  }
  const bullishScore = round(bullishWeight / directionalTotal * 100);
  const bearishScore = 100 - bullishScore;
  const netBias = bullishScore - bearishScore;
  const conflict = bullishWeight > 0 && bearishWeight > 0;
  const averageSourceConfidence = confidenceWeight === 0 ? 0 : confidenceWeightedTotal / confidenceWeight;
  const directionalAgreement = Math.max(bullishWeight, bearishWeight) / directionalTotal;
  const confidence = round(averageSourceConfidence * directionalAgreement * 100);
  let bias;
  if (conflict && Math.abs(netBias) < 25) {
    bias = "mixed";
  } else if (netBias >= 25) {
    bias = "bullish";
  } else if (netBias <= -25) {
    bias = "bearish";
  } else {
    bias = "mixed";
  }
  return {
    rawSignals: signals,
    sources,
    bullishScore,
    bearishScore,
    netBias,
    confidence,
    conflict,
    bias
  };
}

// src/intelligence/freshness.ts
var DEFAULT_THRESHOLDS = {
  "live-market": 3e4,
  "market-bars": 6e5,
  "options-chain": 6e4,
  "options-flow": 12e4,
  "technical-indicator": 6e5
};
var REALTIME_CATEGORIES = /* @__PURE__ */ new Set([
  "live-market",
  "market-bars",
  "options-chain",
  "options-flow",
  "technical-indicator"
]);
var SOURCE_TIMESTAMP_KEYS = {
  Alpaca: /* @__PURE__ */ new Set(["t"]),
  Massive: /* @__PURE__ */ new Set([
    "updated",
    "t",
    "sip_timestamp",
    "participant_timestamp"
  ]),
  "MarketData.app": /* @__PURE__ */ new Set(["updated"]),
  Intrinio: /* @__PURE__ */ new Set(["timestamp"]),
  Benzinga: /* @__PURE__ */ new Set(["updated"]),
  Finnhub: /* @__PURE__ */ new Set(["t"]),
  "Twelve Data": /* @__PURE__ */ new Set(["timestamp"]),
  "Alpha Vantage": /* @__PURE__ */ new Set(["timestamp"]),
  "Unusual Whales": /* @__PURE__ */ new Set([
    "created_at",
    "start_time",
    "end_time",
    "tape_time"
  ])
};
function numericEpochToMs(value2) {
  if (!Number.isFinite(value2) || value2 <= 0) return null;
  const magnitude = Math.abs(value2);
  if (magnitude >= 1e17) {
    return Math.round(value2 / 1e6);
  }
  if (magnitude >= 1e14) {
    return Math.round(value2 / 1e3);
  }
  if (magnitude >= 1e11) {
    return Math.round(value2);
  }
  if (magnitude >= 1e8) {
    return Math.round(value2 * 1e3);
  }
  return null;
}
function timestampToMs(value2) {
  if (typeof value2 === "number") {
    return numericEpochToMs(value2);
  }
  if (typeof value2 !== "string") return null;
  const clean = value2.trim();
  if (!clean) return null;
  if (/^\d+(?:\.\d+)?$/.test(clean)) {
    return numericEpochToMs(Number(clean));
  }
  const parsed = Date.parse(clean);
  return Number.isFinite(parsed) ? parsed : null;
}
function collectTimestampCandidates(value2, allowedKeys, candidates, seen) {
  if (value2 == null) return;
  if (Array.isArray(value2)) {
    for (const item of value2) {
      collectTimestampCandidates(item, allowedKeys, candidates, seen);
    }
    return;
  }
  if (typeof value2 !== "object") return;
  const objectValue2 = value2;
  if (seen.has(objectValue2)) return;
  seen.add(objectValue2);
  for (const [key, child] of Object.entries(objectValue2)) {
    if (allowedKeys.has(key)) {
      const parsed = timestampToMs(child);
      if (parsed != null) candidates.push(parsed);
    }
    if (child && typeof child === "object") {
      collectTimestampCandidates(child, allowedKeys, candidates, seen);
    }
  }
}
function latestObservedTimestamp(evidence) {
  const allowedKeys = SOURCE_TIMESTAMP_KEYS[evidence.source];
  if (!allowedKeys) return null;
  const candidates = [];
  const seen = /* @__PURE__ */ new Set();
  collectTimestampCandidates(evidence.data, allowedKeys, candidates, seen);
  if (candidates.length === 0) {
    collectTimestampCandidates(evidence.raw, allowedKeys, candidates, seen);
  }
  return candidates.length === 0 ? null : Math.max(...candidates);
}
function thresholdFor(category, options) {
  if (!REALTIME_CATEGORIES.has(category)) return null;
  const thresholds = {
    ...DEFAULT_THRESHOLDS,
    ...options.thresholds
  };
  return thresholds[category];
}
function assessEvidenceFreshness(evidence, now = /* @__PURE__ */ new Date(), options = {}) {
  const maxAgeMs = thresholdFor(evidence.category, options);
  if (maxAgeMs == null) {
    return {
      source: evidence.source,
      category: evidence.category,
      status: "not-applicable",
      observedAt: null,
      ageMs: null,
      maxAgeMs: null
    };
  }
  const observedMs = latestObservedTimestamp(evidence);
  if (observedMs == null) {
    return {
      source: evidence.source,
      category: evidence.category,
      status: "unknown",
      observedAt: null,
      ageMs: null,
      maxAgeMs
    };
  }
  const nowMs = now.getTime();
  const ageMs = nowMs - observedMs;
  const maxFutureSkewMs = options.maxFutureSkewMs ?? 1e4;
  let status;
  if (ageMs < -maxFutureSkewMs) {
    status = "future";
  } else if (ageMs <= maxAgeMs) {
    status = "fresh";
  } else {
    status = "stale";
  }
  return {
    source: evidence.source,
    category: evidence.category,
    status,
    observedAt: new Date(observedMs).toISOString(),
    ageMs,
    maxAgeMs
  };
}
function partitionDecisionEvidence(evidence, now = /* @__PURE__ */ new Date(), options = {}) {
  const eligible = [];
  const rejected = [];
  const freshness = [];
  for (const item of evidence) {
    const assessment = assessEvidenceFreshness(item, now, options);
    freshness.push(assessment);
    if (assessment.status === "fresh" || assessment.status === "not-applicable") {
      eligible.push(item);
    } else {
      rejected.push({
        evidence: item,
        freshness: assessment
      });
    }
  }
  return { eligible, rejected, freshness };
}

// src/intelligence/evidence-analysis.ts
function rows2(evidence) {
  return Array.isArray(evidence.data) ? evidence.data.filter(
    (item) => Boolean(item) && typeof item === "object" && !Array.isArray(item)
  ) : [];
}
function finiteNonNegative(value2) {
  const numberValue2 = typeof value2 === "number" ? value2 : typeof value2 === "string" && value2.trim() ? Number(value2) : 0;
  return Number.isFinite(numberValue2) && numberValue2 >= 0 ? numberValue2 : 0;
}
function analystDirection(consensus) {
  if (typeof consensus !== "string") return null;
  const value2 = consensus.trim().toLowerCase();
  if (value2 === "strong buy" || value2 === "buy" || value2 === "outperform" || value2 === "overweight") {
    return "bullish";
  }
  if (value2 === "sell" || value2 === "strong sell" || value2 === "underperform" || value2 === "underweight") {
    return "bearish";
  }
  if (value2 === "hold" || value2 === "neutral" || value2 === "equal weight" || value2 === "equal-weight") {
    return "neutral";
  }
  return null;
}
function deriveFmpAnalystSignal(evidence) {
  if (evidence.source !== "Financial Modeling Prep" || evidence.category !== "analyst-ratings") {
    return null;
  }
  const first = rows2(evidence)[0];
  if (!first) return null;
  const direction = analystDirection(first.consensus);
  if (!direction) return null;
  const strongBuy = finiteNonNegative(first.strongBuy);
  const buy = finiteNonNegative(first.buy);
  const hold = finiteNonNegative(first.hold);
  const sell = finiteNonNegative(first.sell);
  const strongSell = finiteNonNegative(first.strongSell);
  const total = strongBuy + buy + hold + sell + strongSell;
  if (total <= 0) return null;
  let strength;
  if (direction === "bullish") {
    strength = (strongBuy + buy) / total;
  } else if (direction === "bearish") {
    strength = (sell + strongSell) / total;
  } else {
    strength = hold / total;
  }
  return {
    source: evidence.source,
    category: evidence.category,
    direction,
    strength,
    confidence: 1,
    timestamp: evidence.retrievedAt,
    raw: {
      method: "source-reported analyst consensus",
      evidence: evidence.data
    }
  };
}
function intrinioDirection(sentiment) {
  if (typeof sentiment !== "string") return null;
  const value2 = sentiment.trim().toLowerCase();
  if (value2 === "bullish") return "bullish";
  if (value2 === "bearish") return "bearish";
  if (value2 === "neutral") return "neutral";
  return null;
}
function timestampMs(value2) {
  if (typeof value2 === "number") {
    if (!Number.isFinite(value2) || value2 <= 0) return null;
    if (value2 >= 1e17) return Math.round(value2 / 1e6);
    if (value2 >= 1e14) return Math.round(value2 / 1e3);
    if (value2 >= 1e11) return Math.round(value2);
    if (value2 >= 1e8) return Math.round(value2 * 1e3);
    return null;
  }
  if (typeof value2 !== "string" || !value2.trim()) return null;
  const clean = value2.trim();
  if (/^\d+(?:\.\d+)?$/.test(clean)) {
    return timestampMs(Number(clean));
  }
  const parsed = Date.parse(clean);
  return Number.isFinite(parsed) ? parsed : null;
}
function deriveFinnhubAnalystSignal(evidence) {
  if (evidence.source !== "Finnhub" || evidence.category !== "analyst-ratings") {
    return null;
  }
  const first = rows2(evidence)[0];
  if (!first) return null;
  const strongBuy = finiteNonNegative(first.strongBuy);
  const buy = finiteNonNegative(first.buy);
  const hold = finiteNonNegative(first.hold);
  const sell = finiteNonNegative(first.sell);
  const strongSell = finiteNonNegative(first.strongSell);
  const bullish = strongBuy + buy;
  const bearish = sell + strongSell;
  const total = bullish + bearish + hold;
  if (total <= 0) return null;
  let direction;
  let strength;
  if (bullish >= bearish && bullish >= hold) {
    direction = "bullish";
    strength = bullish / total;
  } else if (bearish >= bullish && bearish >= hold) {
    direction = "bearish";
    strength = bearish / total;
  } else {
    direction = "neutral";
    strength = hold / total;
  }
  return {
    source: evidence.source,
    category: evidence.category,
    direction,
    strength,
    confidence: 1,
    timestamp: evidence.retrievedAt,
    raw: {
      method: "source-reported recommendation counts",
      evidence: evidence.data
    }
  };
}
function alphaVantageSentimentDirection(label) {
  if (typeof label !== "string") return null;
  const value2 = label.trim().toLowerCase().replace(/_/g, "-");
  if (value2 === "bullish" || value2 === "somewhat-bullish") {
    return "bullish";
  }
  if (value2 === "bearish" || value2 === "somewhat-bearish") {
    return "bearish";
  }
  if (value2 === "neutral") return "neutral";
  return null;
}
function deriveAlphaVantageNewsSentimentSignal(evidence) {
  if (evidence.source !== "Alpha Vantage" || evidence.category !== "news-sentiment") {
    return null;
  }
  let bullish = 0;
  let bearish = 0;
  let neutral = 0;
  for (const article of rows2(evidence)) {
    const entries = Array.isArray(article.ticker_sentiment) ? article.ticker_sentiment : [];
    for (const entry of entries) {
      if (!entry || typeof entry !== "object" || Array.isArray(entry)) continue;
      const record4 = entry;
      const direction2 = alphaVantageSentimentDirection(
        record4.ticker_sentiment_label
      );
      if (!direction2) continue;
      const relevance = finiteNonNegative(record4.relevance_score);
      if (relevance <= 0) continue;
      if (direction2 === "bullish") bullish += relevance;
      if (direction2 === "bearish") bearish += relevance;
      if (direction2 === "neutral") neutral += relevance;
    }
  }
  const directional = bullish + bearish;
  const total = directional + neutral;
  if (total <= 0 || directional <= 0) return null;
  const direction = bullish > bearish ? "bullish" : bearish > bullish ? "bearish" : "neutral";
  const strengthRaw = direction === "neutral" ? 0 : Math.abs(bullish - bearish) / directional;
  const confidenceRaw = Math.min(1, directional / total);
  const strength = Math.round(strengthRaw * 1e6) / 1e6;
  const confidence = Math.round(confidenceRaw * 1e6) / 1e6;
  return {
    source: evidence.source,
    category: evidence.category,
    direction,
    strength,
    confidence,
    timestamp: evidence.retrievedAt,
    raw: {
      method: "source-reported ticker sentiment labels weighted by relevance",
      evidence: evidence.data
    }
  };
}
function technicalDirection(signal) {
  if (typeof signal !== "string") return null;
  const value2 = signal.trim().toLowerCase();
  if (value2 === "buy" || value2 === "strong buy") return "bullish";
  if (value2 === "sell" || value2 === "strong sell") return "bearish";
  if (value2 === "neutral" || value2 === "hold") return "neutral";
  return null;
}
function deriveFinnhubTechnicalSignal(evidence) {
  if (evidence.source !== "Finnhub" || evidence.category !== "technical-analysis") {
    return null;
  }
  const first = rows2(evidence)[0];
  if (!first) return null;
  const technical = first.technicalAnalysis && typeof first.technicalAnalysis === "object" && !Array.isArray(first.technicalAnalysis) ? first.technicalAnalysis : null;
  if (!technical) return null;
  const count = technical.count && typeof technical.count === "object" && !Array.isArray(technical.count) ? technical.count : null;
  const direction = technicalDirection(technical.signal);
  if (!count || !direction) return null;
  const buy = finiteNonNegative(count.buy);
  const neutral = finiteNonNegative(count.neutral);
  const sell = finiteNonNegative(count.sell);
  const total = buy + neutral + sell;
  if (total <= 0) return null;
  const strength = direction === "bullish" ? buy / total : direction === "bearish" ? sell / total : neutral / total;
  return {
    source: evidence.source,
    category: evidence.category,
    direction,
    strength,
    confidence: 1,
    timestamp: evidence.retrievedAt,
    raw: {
      method: "source-reported aggregate technical signal",
      evidence: evidence.data
    }
  };
}
function deriveFinnhubNewsSentimentSignal(evidence) {
  if (evidence.source !== "Finnhub" || evidence.category !== "news-sentiment") {
    return null;
  }
  const first = rows2(evidence)[0];
  if (!first) return null;
  const sentiment = first.sentiment && typeof first.sentiment === "object" && !Array.isArray(first.sentiment) ? first.sentiment : null;
  if (!sentiment) return null;
  let bullish = finiteNonNegative(sentiment.bullishPercent);
  let bearish = finiteNonNegative(sentiment.bearishPercent);
  if (Math.max(bullish, bearish) > 1) {
    bullish /= 100;
    bearish /= 100;
  }
  const total = bullish + bearish;
  if (total <= 0) return null;
  const direction = bullish > bearish ? "bullish" : bearish > bullish ? "bearish" : "neutral";
  const strength = direction === "neutral" ? 0 : Math.abs(bullish - bearish) / total;
  const confidence = Math.min(1, total);
  return {
    source: evidence.source,
    category: evidence.category,
    direction,
    strength,
    confidence,
    timestamp: evidence.retrievedAt,
    raw: {
      method: "source-reported news sentiment percentages",
      evidence: evidence.data
    }
  };
}
function deriveIntrinioFlowSignal(evidence) {
  if (evidence.source !== "Intrinio" || evidence.category !== "options-flow") {
    return null;
  }
  let bullish = 0;
  let bearish = 0;
  let neutral = 0;
  let latestTimestampMs = null;
  for (const row of rows2(evidence)) {
    const direction2 = intrinioDirection(row.sentiment);
    if (!direction2) continue;
    const value2 = finiteNonNegative(row.total_value);
    if (value2 <= 0) continue;
    if (direction2 === "bullish") bullish += value2;
    if (direction2 === "bearish") bearish += value2;
    if (direction2 === "neutral") neutral += value2;
    const parsedTimestamp = timestampMs(row.timestamp);
    if (parsedTimestamp != null && (latestTimestampMs == null || parsedTimestamp > latestTimestampMs)) {
      latestTimestampMs = parsedTimestamp;
    }
  }
  const directional = bullish + bearish;
  const total = directional + neutral;
  if (total <= 0 || directional <= 0) return null;
  const direction = bullish > bearish ? "bullish" : bearish > bullish ? "bearish" : "neutral";
  const strength = direction === "neutral" ? 0 : Math.abs(bullish - bearish) / directional;
  const confidence = directional / total;
  return {
    source: evidence.source,
    category: evidence.category,
    direction,
    strength,
    confidence,
    timestamp: latestTimestampMs == null ? evidence.retrievedAt : new Date(latestTimestampMs).toISOString(),
    raw: {
      method: "source-reported sentiment weighted by total_value",
      evidence: evidence.data
    }
  };
}
function deriveBenzingaAnalystSignal(evidence) {
  if (evidence.source !== "Benzinga" || evidence.category !== "analyst-ratings") {
    return null;
  }
  const first = rows2(evidence)[0];
  if (!first) return null;
  const aggregate = first.aggregate_ratings && typeof first.aggregate_ratings === "object" && !Array.isArray(first.aggregate_ratings) ? first.aggregate_ratings : null;
  const direction = analystDirection(first.consensus_rating);
  if (!aggregate || !direction) return null;
  const strongBuy = finiteNonNegative(aggregate.strong_buy);
  const buy = finiteNonNegative(aggregate.buy);
  const hold = finiteNonNegative(aggregate.hold);
  const sell = finiteNonNegative(aggregate.sell);
  const strongSell = finiteNonNegative(aggregate.strong_sell);
  const total = strongBuy + buy + hold + sell + strongSell;
  if (total <= 0) return null;
  let strength;
  if (direction === "bullish") {
    strength = (strongBuy + buy) / total;
  } else if (direction === "bearish") {
    strength = (sell + strongSell) / total;
  } else {
    strength = hold / total;
  }
  const updatedAt = timestampMs(first.updated_at);
  return {
    source: evidence.source,
    category: evidence.category,
    direction,
    strength,
    confidence: 1,
    timestamp: updatedAt == null ? evidence.retrievedAt : new Date(updatedAt).toISOString(),
    raw: {
      method: "source-reported analyst consensus",
      evidence: evidence.data
    }
  };
}
function deriveBenzingaFlowSignal(evidence) {
  if (evidence.source !== "Benzinga" || evidence.category !== "options-flow") {
    return null;
  }
  let bullish = 0;
  let bearish = 0;
  let neutral = 0;
  let latestTimestampMs = null;
  for (const row of rows2(evidence)) {
    const direction2 = intrinioDirection(row.sentiment);
    if (!direction2) continue;
    const value2 = finiteNonNegative(row.cost_basis);
    if (value2 <= 0) continue;
    if (direction2 === "bullish") bullish += value2;
    if (direction2 === "bearish") bearish += value2;
    if (direction2 === "neutral") neutral += value2;
    const parsedTimestamp = timestampMs(row.updated);
    if (parsedTimestamp != null && (latestTimestampMs == null || parsedTimestamp > latestTimestampMs)) {
      latestTimestampMs = parsedTimestamp;
    }
  }
  const directional = bullish + bearish;
  const total = directional + neutral;
  if (total <= 0 || directional <= 0) return null;
  const direction = bullish > bearish ? "bullish" : bearish > bullish ? "bearish" : "neutral";
  const strength = direction === "neutral" ? 0 : Math.abs(bullish - bearish) / directional;
  const confidence = directional / total;
  return {
    source: evidence.source,
    category: evidence.category,
    direction,
    strength,
    confidence,
    timestamp: latestTimestampMs == null ? evidence.retrievedAt : new Date(latestTimestampMs).toISOString(),
    raw: {
      method: "source-reported sentiment weighted by cost_basis",
      evidence: evidence.data
    }
  };
}
function deriveSignalsFromEvidence(evidence) {
  const signals = [];
  for (const item of evidence) {
    const finnhubAnalyst = deriveFinnhubAnalystSignal(item);
    if (finnhubAnalyst) {
      signals.push(finnhubAnalyst);
      continue;
    }
    const alphaVantageNews = deriveAlphaVantageNewsSentimentSignal(item);
    if (alphaVantageNews) {
      signals.push(alphaVantageNews);
      continue;
    }
    const finnhubTechnical = deriveFinnhubTechnicalSignal(item);
    if (finnhubTechnical) {
      signals.push(finnhubTechnical);
      continue;
    }
    const finnhubNewsSentiment = deriveFinnhubNewsSentimentSignal(item);
    if (finnhubNewsSentiment) {
      signals.push(finnhubNewsSentiment);
      continue;
    }
    const fmpAnalyst = deriveFmpAnalystSignal(item);
    if (fmpAnalyst) {
      signals.push(fmpAnalyst);
      continue;
    }
    const benzingaAnalyst = deriveBenzingaAnalystSignal(item);
    if (benzingaAnalyst) {
      signals.push(benzingaAnalyst);
      continue;
    }
    const intrinioFlow = deriveIntrinioFlowSignal(item);
    if (intrinioFlow) {
      signals.push(intrinioFlow);
      continue;
    }
    const benzingaFlow = deriveBenzingaFlowSignal(item);
    if (benzingaFlow) {
      signals.push(benzingaFlow);
    }
  }
  return signals;
}
function analyzeEvidence(evidence, now = /* @__PURE__ */ new Date()) {
  const partition = partitionDecisionEvidence(evidence, now);
  const signals = deriveSignalsFromEvidence(partition.eligible);
  const synthesis = synthesizeSignals(signals);
  return {
    decisionEvidence: partition.eligible,
    rejectedRealtime: partition.rejected,
    freshness: partition.freshness,
    signals,
    synthesis
  };
}

// src/intelligence/derived-market-analysis.ts
function asRows(evidence) {
  if (!Array.isArray(evidence.data)) return [];
  return evidence.data.filter(
    (item) => Boolean(item) && typeof item === "object" && !Array.isArray(item)
  );
}
function finitePositive(value2) {
  const numeric = typeof value2 === "number" ? value2 : typeof value2 === "string" && value2.trim() ? Number(value2) : NaN;
  return Number.isFinite(numeric) && numeric > 0 ? numeric : null;
}
function nestedNumber(row, parent, child) {
  const container = row[parent];
  if (!container || typeof container !== "object" || Array.isArray(container)) {
    return null;
  }
  return finitePositive(container[child]);
}
function median(values) {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return sorted[middle];
  return (sorted[middle - 1] + sorted[middle]) / 2;
}
function round2(value2, places = 6) {
  const factor = 10 ** places;
  return Math.round((value2 + Number.EPSILON) * factor) / factor;
}
function livePricePoint(evidence) {
  if (evidence.category !== "live-market") return null;
  const row = asRows(evidence)[0];
  if (!row) return null;
  if (evidence.source === "Alpaca") {
    const price = nestedNumber(row, "latestTrade", "p");
    return price == null ? null : { source: evidence.source, price, field: "latestTrade.p" };
  }
  if (evidence.source === "Massive") {
    const price = nestedNumber(row, "lastTrade", "p");
    return price == null ? null : { source: evidence.source, price, field: "lastTrade.p" };
  }
  if (evidence.source === "Finnhub") {
    const price = finitePositive(row.c);
    return price == null ? null : { source: evidence.source, price, field: "c" };
  }
  return null;
}
function firstPositiveField(row, fields) {
  for (const field of fields) {
    const value2 = finitePositive(row[field]);
    if (value2 != null) return { value: value2, field };
  }
  return null;
}
function priceTargetPoint(evidence) {
  const row = asRows(evidence)[0];
  if (!row) return null;
  if (evidence.source === "Financial Modeling Prep" && evidence.category === "price-targets") {
    const target = firstPositiveField(row, [
      "targetConsensus",
      "targetMedian",
      "targetMean"
    ]);
    return target ? {
      source: evidence.source,
      target: target.value,
      field: target.field
    } : null;
  }
  if (evidence.source === "Finnhub" && evidence.category === "price-targets") {
    const target = firstPositiveField(row, ["targetMean", "targetMedian"]);
    return target ? {
      source: evidence.source,
      target: target.value,
      field: target.field
    } : null;
  }
  if (evidence.source === "Benzinga" && evidence.category === "analyst-ratings") {
    const value2 = finitePositive(row.consensus_price_target);
    return value2 == null ? null : {
      source: evidence.source,
      target: value2,
      field: "consensus_price_target"
    };
  }
  return null;
}
function latestAlphaVantageRsi(evidence, oversoldThreshold, overboughtThreshold) {
  const unavailable = {
    source: null,
    value: null,
    timestamp: null,
    condition: "unavailable",
    oversoldThreshold,
    overboughtThreshold
  };
  for (const item of evidence) {
    if (item.source !== "Alpha Vantage" || item.category !== "technical-indicator") {
      continue;
    }
    const candidates = asRows(item).map((row) => {
      const value2 = typeof row.rsi === "number" ? row.rsi : typeof row.rsi === "string" ? Number(row.rsi) : NaN;
      const timestamp2 = typeof row.timestamp === "string" ? row.timestamp : null;
      const parsed = timestamp2 == null ? NaN : Date.parse(timestamp2);
      if (!Number.isFinite(value2) || value2 < 0 || value2 > 100 || !Number.isFinite(parsed)) {
        return null;
      }
      return { value: value2, timestamp: timestamp2, parsed };
    }).filter(
      (row) => row != null
    ).sort((a, b) => b.parsed - a.parsed);
    const latest = candidates[0];
    if (!latest) continue;
    const condition = latest.value >= overboughtThreshold ? "overbought" : latest.value <= oversoldThreshold ? "oversold" : "neutral";
    return {
      source: item.source,
      value: latest.value,
      timestamp: latest.timestamp,
      condition,
      oversoldThreshold,
      overboughtThreshold
    };
  }
  return unavailable;
}
function startOfUtcDay(value2) {
  return Date.UTC(
    value2.getUTCFullYear(),
    value2.getUTCMonth(),
    value2.getUTCDate()
  );
}
function parseCalendarDate(value2) {
  if (typeof value2 !== "string") return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value2.trim());
  if (!match) return null;
  const timestamp2 = Date.UTC(
    Number(match[1]),
    Number(match[2]) - 1,
    Number(match[3])
  );
  return Number.isFinite(timestamp2) ? timestamp2 : null;
}
function confirmedValue(value2) {
  if (value2 === true || value2 === 1 || value2 === "1") return true;
  if (value2 === false || value2 === 0 || value2 === "0") return false;
  return null;
}
function deriveCatalysts(evidence, now) {
  const today = startOfUtcDay(now);
  const earningsCandidates = [];
  let guidanceSource = null;
  let latestGuidanceDate = null;
  let latestGuidanceMs = -Infinity;
  let guidanceRecordCount = 0;
  for (const item of evidence) {
    if (item.source === "Benzinga" && item.category === "earnings-catalyst") {
      for (const row of asRows(item)) {
        const dateMs = parseCalendarDate(row.date);
        if (dateMs == null || dateMs < today) continue;
        earningsCandidates.push({
          source: item.source,
          date: String(row.date),
          dateMs,
          time: typeof row.time === "string" && row.time.trim() ? row.time.trim() : null,
          confirmed: confirmedValue(row.date_confirmed)
        });
      }
    }
    if (item.source === "Benzinga" && item.category === "guidance-catalyst") {
      const guidanceRows = asRows(item);
      guidanceRecordCount += guidanceRows.length;
      for (const row of guidanceRows) {
        const dateMs = parseCalendarDate(row.date);
        if (dateMs == null || dateMs <= latestGuidanceMs) continue;
        latestGuidanceMs = dateMs;
        latestGuidanceDate = String(row.date);
        guidanceSource = item.source;
      }
    }
  }
  earningsCandidates.sort((a, b) => a.dateMs - b.dateMs);
  const nextEarnings = earningsCandidates[0];
  let earnings;
  if (!nextEarnings) {
    earnings = {
      source: null,
      date: null,
      time: null,
      daysUntil: null,
      risk: "unavailable",
      confirmed: null
    };
  } else {
    const daysUntil = Math.round(
      (nextEarnings.dateMs - today) / (24 * 60 * 60 * 1e3)
    );
    const risk = daysUntil <= 7 ? "imminent" : daysUntil <= 30 ? "near" : "clear";
    earnings = {
      source: nextEarnings.source,
      date: nextEarnings.date,
      time: nextEarnings.time,
      daysUntil,
      risk,
      confirmed: nextEarnings.confirmed
    };
  }
  return {
    earnings,
    guidance: {
      source: guidanceSource,
      latestDate: latestGuidanceDate,
      recordCount: guidanceRecordCount
    }
  };
}
function deriveMarketAnalysis(evidence, options = {}) {
  const liveAgreementThresholdPct = options.liveAgreementThresholdPct ?? 0.25;
  const priceTargetDirectionThresholdPct = options.priceTargetDirectionThresholdPct ?? 5;
  const rsiOversoldThreshold = options.rsiOversoldThreshold ?? 30;
  const rsiOverboughtThreshold = options.rsiOverboughtThreshold ?? 70;
  const now = options.now ?? /* @__PURE__ */ new Date();
  const livePoints = evidence.map(livePricePoint).filter((point) => point != null);
  const referencePrice = median(livePoints.map((point) => point.price));
  let maxDeviationPct = null;
  let agreement = "unavailable";
  if (referencePrice != null) {
    maxDeviationPct = livePoints.length === 0 ? null : round2(
      Math.max(
        ...livePoints.map(
          (point) => Math.abs(point.price - referencePrice) / referencePrice * 100
        )
      )
    );
    if (livePoints.length === 1) {
      agreement = "single-source";
    } else {
      agreement = (maxDeviationPct ?? Infinity) <= liveAgreementThresholdPct ? "aligned" : "divergent";
    }
  }
  const targetPoints = evidence.map(priceTargetPoint).filter((point) => point != null);
  const medianTarget = median(targetPoints.map((point) => point.target));
  let upsidePct = null;
  let direction = "unavailable";
  if (referencePrice != null && medianTarget != null) {
    upsidePct = round2((medianTarget / referencePrice - 1) * 100);
    if (upsidePct >= priceTargetDirectionThresholdPct) {
      direction = "bullish";
    } else if (upsidePct <= -priceTargetDirectionThresholdPct) {
      direction = "bearish";
    } else {
      direction = "neutral";
    }
  }
  const rsi3 = latestAlphaVantageRsi(
    evidence,
    rsiOversoldThreshold,
    rsiOverboughtThreshold
  );
  const catalysts = deriveCatalysts(evidence, now);
  return {
    livePrice: {
      points: livePoints,
      referencePrice,
      sourceCount: livePoints.length,
      maxDeviationPct,
      agreement,
      thresholdPct: liveAgreementThresholdPct
    },
    priceTarget: {
      points: targetPoints,
      medianTarget,
      referencePrice,
      upsidePct,
      direction,
      thresholdPct: priceTargetDirectionThresholdPct,
      sourceCount: targetPoints.length
    },
    technical: {
      rsi: rsi3
    },
    catalysts
  };
}

// src/intelligence/news-analysis.ts
function text(value2) {
  return typeof value2 === "string" && value2.trim() ? value2.trim() : null;
}
function timestamp(value2) {
  if (typeof value2 === "number" && Number.isFinite(value2) && value2 > 0) {
    const ms = value2 >= 1e12 ? value2 : value2 * 1e3;
    return new Date(ms).toISOString();
  }
  if (typeof value2 !== "string" || !value2.trim()) return null;
  if (/^\d+(?:\.\d+)?$/.test(value2.trim())) {
    return timestamp(Number(value2));
  }
  const parsed = Date.parse(value2);
  return Number.isFinite(parsed) ? new Date(parsed).toISOString() : null;
}
function normalizedTitle(value2) {
  return value2.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim().replace(/\s+/g, " ");
}
function canonicalUrl(value2) {
  if (!value2) return null;
  try {
    const url = new URL(value2);
    const tracking = [
      "utm_source",
      "utm_medium",
      "utm_campaign",
      "utm_term",
      "utm_content",
      "utm_id",
      "gclid",
      "fbclid",
      "mc_cid",
      "mc_eid"
    ];
    tracking.forEach((key) => url.searchParams.delete(key));
    url.hash = "";
    const query = url.searchParams.toString();
    return url.origin + url.pathname + (query ? "?" + query : "");
  } catch {
    return value2;
  }
}
function catalystTypes(title, description) {
  const haystack = (title + " " + (description ?? "")).toLowerCase();
  const types = [];
  const rules = [
    ["earnings-guidance", /\b(earnings|guidance|revenue|profit|eps|forecast|outlook)\b/i],
    ["merger-acquisition", /\b(merger|acquisition|acquire|buyout|takeover)\b/i],
    ["partnership", /\b(partnership|partner|alliance|collaboration|deal)\b/i],
    ["product-technology", /\b(launch|chip|gpu|product|platform|ai model|technology)\b/i],
    ["legal-regulatory", /\b(lawsuit|antitrust|investigation|regulator|regulatory|sec probe|doj|ftc|fine)\b/i],
    ["tariff-trade", /\b(tariff|trade war|export control|import restriction|sanction)\b/i],
    ["supply-chain", /\b(supply chain|shortage|factory|production|shipment|supplier)\b/i],
    ["management", /\b(ceo|cfo|executive|resign|appointed|management)\b/i],
    ["analyst", /\b(upgrade|downgrade|price target|analyst|rating)\b/i]
  ];
  for (const [name, pattern] of rules) {
    if (pattern.test(haystack)) types.push(name);
  }
  return types;
}
function candidateFrom(provider, row) {
  const title = text(row.title) ?? text(row.headline);
  if (!title) return null;
  const url = text(row.url);
  const canonical = canonicalUrl(url);
  const description = text(row.description) ?? text(row.summary);
  const publishedAt = timestamp(row.publishedAt) ?? timestamp(row.published_at) ?? timestamp(row.published) ?? timestamp(row.datetime) ?? timestamp(row.seendate);
  const originalSource = text(row.source) ?? text(row.domain) ?? text(row.author);
  const titleKey = normalizedTitle(title);
  const key = canonical ? "url:" + canonical.toLowerCase() : "title:" + titleKey;
  return {
    title,
    description,
    url,
    canonicalUrl: canonical,
    publishedAt,
    originalSource,
    providers: [provider],
    catalystTypes: catalystTypes(title, description),
    direction: null,
    key
  };
}
function analyzeNewsEvidence(evidence) {
  const merged = /* @__PURE__ */ new Map();
  let inputCount = 0;
  for (const envelope of evidence) {
    if (envelope.category !== "news" || !Array.isArray(envelope.data)) continue;
    for (const raw of envelope.data) {
      if (!raw || typeof raw !== "object" || Array.isArray(raw)) continue;
      const candidate = candidateFrom(
        envelope.source,
        raw
      );
      if (!candidate) continue;
      inputCount += 1;
      let existing = merged.get(candidate.key);
      if (!existing) {
        const titleKey = "title:" + normalizedTitle(candidate.title);
        existing = [...merged.values()].find(
          (item) => "title:" + normalizedTitle(item.title) === titleKey
        );
      }
      if (!existing) {
        merged.set(candidate.key, candidate);
        continue;
      }
      existing.providers = [
        .../* @__PURE__ */ new Set([...existing.providers, ...candidate.providers])
      ];
      existing.catalystTypes = [
        .../* @__PURE__ */ new Set([...existing.catalystTypes, ...candidate.catalystTypes])
      ];
      if (candidate.publishedAt && (!existing.publishedAt || Date.parse(candidate.publishedAt) > Date.parse(existing.publishedAt))) {
        existing.publishedAt = candidate.publishedAt;
      }
      if (!existing.description && candidate.description) {
        existing.description = candidate.description;
      }
    }
  }
  const articles = [...merged.values()].map(({ canonicalUrl: _canonical, key: _key, ...article }) => article).sort(
    (a, b) => (b.publishedAt ? Date.parse(b.publishedAt) : 0) - (a.publishedAt ? Date.parse(a.publishedAt) : 0)
  );
  const catalystCounts = {};
  for (const article of articles) {
    for (const type of article.catalystTypes) {
      catalystCounts[type] = (catalystCounts[type] ?? 0) + 1;
    }
  }
  return {
    articles,
    duplicatesRemoved: Math.max(0, inputCount - articles.length),
    catalystCounts
  };
}

// src/intelligence/derived-options-analysis.ts
function record(value2) {
  return value2 && typeof value2 === "object" && !Array.isArray(value2) ? value2 : null;
}
function numberOrNull2(value2) {
  const numeric = typeof value2 === "number" ? value2 : typeof value2 === "string" && value2.trim() ? Number(value2) : NaN;
  return Number.isFinite(numeric) ? numeric : null;
}
function nonNegative(value2) {
  const numeric = numberOrNull2(value2);
  return numeric != null && numeric >= 0 ? numeric : null;
}
function positive(value2) {
  const numeric = numberOrNull2(value2);
  return numeric != null && numeric > 0 ? numeric : null;
}
function round3(value2, places = 6) {
  const factor = 10 ** places;
  return Math.round((value2 + Number.EPSILON) * factor) / factor;
}
function median2(values) {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[middle] : round3((sorted[middle - 1] + sorted[middle]) / 2);
}
function optionType(value2) {
  if (typeof value2 !== "string") return null;
  const normalized = value2.trim().toLowerCase();
  if (normalized === "call" || normalized === "c") return "call";
  if (normalized === "put" || normalized === "p") return "put";
  return null;
}
function parseOccSymbol(value2) {
  if (typeof value2 !== "string") return null;
  const cleaned = value2.trim().toUpperCase().replace(/^O:/, "");
  const match = /^(?:[A-Z0-9.]+)(\d{2})(\d{2})(\d{2})([CP])(\d{8})$/.exec(
    cleaned
  );
  if (!match) return null;
  const year = 2e3 + Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const type = match[4] === "C" ? "call" : "put";
  const strike = Number(match[5]) / 1e3;
  if (!Number.isFinite(year) || month < 1 || month > 12 || day < 1 || day > 31 || !Number.isFinite(strike)) {
    return null;
  }
  return {
    type,
    strike,
    expiration: `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`
  };
}
function quoteMetrics(bidValue, askValue) {
  const bid = positive(bidValue);
  const ask = positive(askValue);
  if (bid == null || ask == null || ask < bid) {
    return { bid, ask, mid: null, spreadPct: null };
  }
  const mid = (bid + ask) / 2;
  const spreadPct = mid > 0 ? round3((ask - bid) / mid * 100) : null;
  return {
    bid,
    ask,
    mid: round3(mid),
    spreadPct
  };
}
function normalizeMarketData(source, row) {
  const occ = parseOccSymbol(row.symbol);
  const quote = quoteMetrics(row.bid, row.ask);
  return {
    source,
    symbol: typeof row.symbol === "string" ? row.symbol : null,
    type: optionType(row.option_type) ?? occ?.type ?? null,
    strike: positive(row.strike) ?? occ?.strike ?? null,
    expiration: typeof row.expiration === "string" ? row.expiration : occ?.expiration ?? null,
    ...quote,
    volume: nonNegative(row.volume),
    openInterest: nonNegative(row.open_interest),
    iv: numberOrNull2(row.iv),
    delta: numberOrNull2(row.delta),
    gamma: numberOrNull2(row.gamma),
    theta: numberOrNull2(row.theta),
    vega: numberOrNull2(row.vega)
  };
}
function normalizeAlpaca(source, row) {
  const quoteRow = record(row.latestQuote);
  const greeks = record(row.greeks);
  const dailyBar = record(row.dailyBar);
  const occ = parseOccSymbol(row.symbol);
  const quote = quoteMetrics(quoteRow?.bp, quoteRow?.ap);
  return {
    source,
    symbol: typeof row.symbol === "string" ? row.symbol : null,
    type: occ?.type ?? null,
    strike: occ?.strike ?? null,
    expiration: occ?.expiration ?? null,
    ...quote,
    volume: nonNegative(dailyBar?.v),
    openInterest: null,
    iv: numberOrNull2(row.impliedVolatility),
    delta: numberOrNull2(greeks?.delta),
    gamma: numberOrNull2(greeks?.gamma),
    theta: numberOrNull2(greeks?.theta),
    vega: numberOrNull2(greeks?.vega)
  };
}
function normalizeMassive(source, row) {
  const details = record(row.details);
  const quoteRow = record(row.last_quote);
  const day = record(row.day);
  const greeks = record(row.greeks);
  const symbol = typeof details?.ticker === "string" ? details.ticker : typeof row.ticker === "string" ? row.ticker : null;
  const occ = parseOccSymbol(symbol);
  const quote = quoteMetrics(
    quoteRow?.bid ?? quoteRow?.bid_price,
    quoteRow?.ask ?? quoteRow?.ask_price
  );
  return {
    source,
    symbol,
    type: optionType(details?.contract_type) ?? occ?.type ?? null,
    strike: positive(details?.strike_price) ?? occ?.strike ?? null,
    expiration: typeof details?.expiration_date === "string" ? details.expiration_date : occ?.expiration ?? null,
    ...quote,
    volume: nonNegative(day?.volume),
    openInterest: nonNegative(row.open_interest),
    iv: numberOrNull2(row.implied_volatility),
    delta: numberOrNull2(greeks?.delta),
    gamma: numberOrNull2(greeks?.gamma),
    theta: numberOrNull2(greeks?.theta),
    vega: numberOrNull2(greeks?.vega)
  };
}
function normalizeIntrinio(source, row) {
  const option = record(row.option);
  const price = record(row.price);
  const stats = record(row.stats);
  const symbol = typeof option?.code === "string" ? option.code : typeof option?.option_code === "string" ? option.option_code : null;
  const quote = quoteMetrics(price?.bid, price?.ask);
  return {
    source,
    symbol,
    type: optionType(option?.type),
    strike: positive(option?.strike),
    expiration: typeof option?.expiration === "string" ? option.expiration : null,
    ...quote,
    volume: nonNegative(price?.volume),
    openInterest: nonNegative(price?.open_interest),
    iv: numberOrNull2(stats?.implied_volatility),
    delta: numberOrNull2(stats?.delta),
    gamma: numberOrNull2(stats?.gamma),
    theta: numberOrNull2(stats?.theta),
    vega: numberOrNull2(stats?.vega)
  };
}
function normalizeContract(source, row) {
  if (source === "MarketData.app") return normalizeMarketData(source, row);
  if (source === "Alpaca") return normalizeAlpaca(source, row);
  if (source === "Massive") return normalizeMassive(source, row);
  if (source === "Intrinio") return normalizeIntrinio(source, row);
  return null;
}
function closestAtm(contracts, type, referencePrice) {
  if (referencePrice == null || referencePrice <= 0) return null;
  const candidates = contracts.filter(
    (contract) => contract.type === type && contract.strike != null && contract.strike > 0
  ).sort((a, b) => {
    const aDistance = Math.abs((a.strike ?? 0) - referencePrice);
    const bDistance = Math.abs((b.strike ?? 0) - referencePrice);
    return aDistance - bDistance || (a.strike ?? 0) - (b.strike ?? 0);
  });
  return candidates[0] ?? null;
}
function directionalContractScore(contract, referencePrice) {
  if (referencePrice == null || referencePrice <= 0 || contract.strike == null || contract.strike <= 0 || contract.bid == null || contract.ask == null || contract.mid == null || contract.spreadPct == null || contract.spreadPct > 20) {
    return null;
  }
  const absDelta = contract.delta == null ? null : Math.abs(contract.delta);
  const spreadScore = 35 * Math.max(0, 1 - Math.min(contract.spreadPct, 20) / 20);
  const deltaScore = absDelta == null ? 15 : 30 * Math.max(0, 1 - Math.abs(absDelta - 0.55) / 0.35);
  const oiScore = contract.openInterest == null ? 0 : 20 * Math.min(1, Math.log10(contract.openInterest + 1) / 4);
  const volumeScore = contract.volume == null ? 0 : 10 * Math.min(1, Math.log10(contract.volume + 1) / 3);
  const moneynessDistance = Math.abs(contract.strike - referencePrice) / referencePrice;
  const moneynessScore = 5 * Math.max(0, 1 - moneynessDistance / 0.1);
  return round3(spreadScore + deltaScore + oiScore + volumeScore + moneynessScore);
}
function bestDirectionalContract(contracts, type, referencePrice) {
  const ranked = contracts.filter((contract) => contract.type === type).map((contract) => ({
    contract,
    score: directionalContractScore(contract, referencePrice)
  })).filter(
    (item) => item.score != null
  ).sort(
    (a, b) => b.score - a.score || (a.contract.spreadPct ?? Infinity) - (b.contract.spreadPct ?? Infinity) || Math.abs((a.contract.strike ?? 0) - (referencePrice ?? 0)) - Math.abs((b.contract.strike ?? 0) - (referencePrice ?? 0))
  );
  return ranked[0] ?? { contract: null, score: null };
}
function ratio(put, call, hasPut, hasCall) {
  if (!hasPut || !hasCall || call <= 0) return null;
  return round3(put / call);
}
function summarizeSource(source, contracts, referencePrice) {
  const calls = contracts.filter((contract) => contract.type === "call");
  const puts = contracts.filter((contract) => contract.type === "put");
  const volumes = contracts.map((contract) => contract.volume).filter((value2) => value2 != null);
  const openInterests = contracts.map((contract) => contract.openInterest).filter((value2) => value2 != null);
  const callVolumes = calls.map((contract) => contract.volume).filter((value2) => value2 != null);
  const putVolumes = puts.map((contract) => contract.volume).filter((value2) => value2 != null);
  const callOi = calls.map((contract) => contract.openInterest).filter((value2) => value2 != null);
  const putOi = puts.map((contract) => contract.openInterest).filter((value2) => value2 != null);
  const totalCallVolume = callVolumes.reduce((sum, value2) => sum + value2, 0);
  const totalPutVolume = putVolumes.reduce((sum, value2) => sum + value2, 0);
  const totalCallOi = callOi.reduce((sum, value2) => sum + value2, 0);
  const totalPutOi = putOi.reduce((sum, value2) => sum + value2, 0);
  const spreadValues = contracts.map((contract) => contract.spreadPct).filter((value2) => value2 != null);
  const medianSpreadPct = median2(spreadValues);
  const liquidity = medianSpreadPct == null ? "unavailable" : medianSpreadPct <= 5 ? "tight" : medianSpreadPct <= 15 ? "moderate" : "wide";
  const bestCall = bestDirectionalContract(contracts, "call", referencePrice);
  const bestPut = bestDirectionalContract(contracts, "put", referencePrice);
  return {
    source,
    contractCount: contracts.length,
    callCount: calls.length,
    putCount: puts.length,
    totalVolume: volumes.length > 0 ? volumes.reduce((sum, value2) => sum + value2, 0) : null,
    totalOpenInterest: openInterests.length > 0 ? openInterests.reduce((sum, value2) => sum + value2, 0) : null,
    putCallVolumeRatio: ratio(
      totalPutVolume,
      totalCallVolume,
      putVolumes.length > 0,
      callVolumes.length > 0
    ),
    putCallOpenInterestRatio: ratio(
      totalPutOi,
      totalCallOi,
      putOi.length > 0,
      callOi.length > 0
    ),
    medianSpreadPct,
    liquidity,
    atmCall: closestAtm(contracts, "call", referencePrice),
    atmPut: closestAtm(contracts, "put", referencePrice),
    bestCall: bestCall.contract,
    bestPut: bestPut.contract,
    bestCallScore: bestCall.score,
    bestPutScore: bestPut.score
  };
}
function deriveOptionsAnalysis(evidence, referencePrice) {
  const grouped = /* @__PURE__ */ new Map();
  for (const item of evidence) {
    if (item.category !== "options-chain" || !Array.isArray(item.data)) {
      continue;
    }
    const contracts = [];
    for (const rawRow of item.data) {
      const row = record(rawRow);
      if (!row) continue;
      const normalized = normalizeContract(item.source, row);
      if (normalized) contracts.push(normalized);
    }
    if (contracts.length === 0) continue;
    const existing = grouped.get(item.source) ?? [];
    existing.push(...contracts);
    grouped.set(item.source, existing);
  }
  const sources = Array.from(grouped.entries()).map(
    ([source, contracts]) => summarizeSource(source, contracts, referencePrice)
  );
  return {
    sources,
    crossSource: {
      sourceCount: sources.length,
      medianPutCallVolumeRatio: median2(
        sources.map((source) => source.putCallVolumeRatio).filter((value2) => value2 != null)
      ),
      medianPutCallOpenInterestRatio: median2(
        sources.map((source) => source.putCallOpenInterestRatio).filter((value2) => value2 != null)
      ),
      medianSpreadPct: median2(
        sources.map((source) => source.medianSpreadPct).filter((value2) => value2 != null)
      )
    }
  };
}

// src/intelligence/derived-ownership-activity.ts
function record2(value2) {
  return value2 && typeof value2 === "object" && !Array.isArray(value2) ? value2 : null;
}
function dateString(value2) {
  if (typeof value2 !== "string") return null;
  const clean = value2.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(clean)) return null;
  return Number.isFinite(Date.parse(clean + "T00:00:00Z")) ? clean : null;
}
function latestDate(values) {
  const dates = values.filter((value2) => value2 != null);
  return dates.length ? [...dates].sort().at(-1) ?? null : null;
}
function transactionKind(value2) {
  if (typeof value2 !== "string") return null;
  const clean = value2.trim().toLowerCase();
  if (clean === "purchase" || clean === "buy" || clean === "bought") return "purchase";
  if (clean === "sale" || clean === "sell" || clean === "sold" || clean.startsWith("sale")) return "sale";
  return null;
}
function secForm4Summary(evidence) {
  const filing = evidence.find(
    (item) => item.source === "SEC EDGAR" && item.category === "filings"
  );
  if (!filing) {
    return {
      source: null,
      form4Count: 0,
      latestFilingDate: null,
      direction: null,
      method: "Recent SEC Form 4 / Form 4-A filing count; transaction direction is not inferred from filing metadata."
    };
  }
  const root = record2(filing.data);
  const filings = record2(root?.filings);
  const recent = record2(filings?.recent);
  const forms = Array.isArray(recent?.form) ? recent.form : [];
  const dates = Array.isArray(recent?.filingDate) ? recent.filingDate : [];
  let form4Count = 0;
  const form4Dates = [];
  for (let index = 0; index < forms.length; index += 1) {
    const form = typeof forms[index] === "string" ? forms[index].trim().toUpperCase() : "";
    if (form !== "4" && form !== "4/A") continue;
    form4Count += 1;
    const date = dateString(dates[index]);
    if (date) form4Dates.push(date);
  }
  return {
    source: "SEC EDGAR",
    form4Count,
    latestFilingDate: latestDate(form4Dates),
    direction: null,
    method: "Recent SEC Form 4 / Form 4-A filing count; transaction direction is not inferred from filing metadata."
  };
}
function congressRows(evidence) {
  const rows3 = [];
  for (const item of evidence) {
    if (item.source !== "Bargo Congress" || item.category !== "congress-trades" || !Array.isArray(item.data)) continue;
    for (const raw of item.data) {
      const row = record2(raw);
      if (row) rows3.push(row);
    }
  }
  return rows3;
}
function summarizeChamber(rows3, chamber2) {
  const selected = rows3.filter(
    (row) => typeof row.chamber === "string" && row.chamber.trim().toLowerCase() === chamber2
  );
  let purchaseCount = 0;
  let saleCount = 0;
  for (const row of selected) {
    const kind = transactionKind(row.type);
    if (kind === "purchase") purchaseCount += 1;
    if (kind === "sale") saleCount += 1;
  }
  return {
    recordCount: selected.length,
    purchaseCount,
    saleCount,
    latestTransactionDate: latestDate(selected.map((row) => dateString(row.transactionDate))),
    latestDisclosureDate: latestDate(selected.map((row) => dateString(row.disclosureDate)))
  };
}
function deriveOwnershipActivity(evidence) {
  const insider = secForm4Summary(evidence);
  const rows3 = congressRows(evidence);
  const senate = summarizeChamber(rows3, "senate");
  const house = summarizeChamber(rows3, "house");
  return {
    insider,
    government: {
      source: rows3.length ? "Bargo Congress" : null,
      attributionRequired: rows3.length > 0,
      senate,
      house,
      combined: {
        recordCount: senate.recordCount + house.recordCount,
        purchaseCount: senate.purchaseCount + house.purchaseCount,
        saleCount: senate.saleCount + house.saleCount,
        latestDisclosureDate: latestDate([
          senate.latestDisclosureDate,
          house.latestDisclosureDate
        ])
      }
    }
  };
}

// src/intelligence/evidence-snapshot.ts
function normalizeSymbol(symbol) {
  const clean = symbol.trim().toUpperCase();
  if (!clean) throw new Error("Symbol is required");
  return clean;
}
function normalizeMacroSeries(series) {
  const input = series && series.length > 0 ? series : ["DGS10", "VIXCLS", "FEDFUNDS"];
  const seen = /* @__PURE__ */ new Set();
  const result = [];
  for (const value2 of input) {
    const clean = value2.trim().toUpperCase();
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    result.push(clean);
  }
  return result;
}
function normalizeSocialHandles(handles) {
  const input = handles && handles.length > 0 ? handles : ["realDonaldTrump"];
  const seen = /* @__PURE__ */ new Set();
  const result = [];
  for (const value2 of input) {
    const clean = value2.trim().replace(/^@/, "");
    const key = clean.toLowerCase();
    if (!clean || seen.has(key)) continue;
    seen.add(key);
    result.push(clean);
  }
  return result.slice(0, 10);
}
function safeFailureMessage(reason) {
  const raw = reason instanceof Error ? reason.message : String(reason);
  return raw.replace(/([?&](?:api_?key|apikey|api_token|token)=)[^&\s]+/gi, "$1[redacted]").replace(/(Bearer\s+)[A-Za-z0-9._~+\/=-]+/gi, "$1[redacted]");
}
function failureFor(task, reason) {
  const failure2 = {
    source: reason instanceof ProviderHttpError ? reason.source : task.source,
    operation: task.operation,
    message: safeFailureMessage(reason)
  };
  if (reason instanceof ProviderHttpError) failure2.status = reason.status;
  return failure2;
}
async function settleTasks(tasks, evidence, failures) {
  const settled = await Promise.allSettled(tasks.map((task) => task.run()));
  settled.forEach((result, index) => {
    const task = tasks[index];
    if (result.status === "fulfilled") evidence.push(result.value);
    else failures.push(failureFor(task, result.reason));
  });
}
function expirationDates(envelope) {
  if (!Array.isArray(envelope.data)) return [];
  const values = [];
  for (const row of envelope.data) {
    if (typeof row === "string") {
      values.push(row);
      continue;
    }
    if (!row || typeof row !== "object" || Array.isArray(row)) continue;
    const record4 = row;
    const value2 = typeof record4.date === "string" ? record4.date : typeof record4.expiration_date === "string" ? record4.expiration_date : typeof record4.expiration === "string" ? record4.expiration : null;
    if (value2) values.push(value2);
  }
  return [...new Set(values)].filter((value2) => /^\d{4}-\d{2}-\d{2}$/.test(value2));
}
function autoSelectExpiration(envelope, now) {
  const dayMs = 864e5;
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const candidates = expirationDates(envelope).map((date) => ({ date, time: Date.parse(date + "T00:00:00Z") })).filter((item) => Number.isFinite(item.time) && item.time >= today).map((item) => ({ ...item, dte: Math.round((item.time - today) / dayMs) })).sort((a, b) => a.time - b.time);
  const preferred = candidates.filter((item) => item.dte >= 14 && item.dte <= 60).sort((a, b) => Math.abs(a.dte - 30) - Math.abs(b.dte - 30) || a.time - b.time)[0];
  return preferred?.date ?? candidates[0]?.date ?? null;
}
async function buildEvidenceSnapshot(request) {
  const symbol = normalizeSymbol(request.symbol);
  const now = request.now ?? (() => /* @__PURE__ */ new Date());
  const generatedAt = now();
  const evidence = [];
  const failures = [];
  let selectedExpiration = request.expiration?.trim() || null;
  const liveProfile = request.profile === "live";
  if (request.clients.marketData) {
    const marketData = request.clients.marketData;
    const expirationsTask = {
      source: "MarketData.app",
      operation: "option-expirations",
      run: () => marketData.getOptionExpirations(symbol)
    };
    try {
      const expirations = await expirationsTask.run();
      evidence.push(expirations);
      if (!selectedExpiration) {
        selectedExpiration = autoSelectExpiration(expirations, generatedAt);
      }
    } catch (reason) {
      failures.push(failureFor(expirationsTask, reason));
    }
    if (selectedExpiration) {
      const chainTask = {
        source: "MarketData.app",
        operation: "option-chain",
        run: () => marketData.getOptionChain(symbol, selectedExpiration)
      };
      try {
        evidence.push(await chainTask.run());
      } catch (reason) {
        failures.push(failureFor(chainTask, reason));
      }
    }
  }
  const tasks = [];
  if (request.clients.twelveData) {
    const client = request.clients.twelveData;
    tasks.push({
      source: "Twelve Data",
      operation: "5-minute-bars",
      run: () => client.getTimeSeries(symbol, { interval: "5min", outputsize: 100 })
    });
  }
  if (request.clients.finnhub) {
    const client = request.clients.finnhub;
    const to = generatedAt.toISOString().slice(0, 10);
    const fromDate = new Date(generatedAt.getTime() - 3 * 864e5);
    const from = fromDate.toISOString().slice(0, 10);
    tasks.push({ source: "Finnhub", operation: "quote", run: () => client.getQuote(symbol) });
    tasks.push({ source: "Finnhub", operation: "company-news", run: () => client.getCompanyNews(symbol, from, to) });
    tasks.push({ source: "Finnhub", operation: "recommendation-trends", run: () => client.getRecommendationTrends(symbol) });
  }
  const newsSince = new Date(generatedAt.getTime() - 6 * 60 * 60 * 1e3);
  if (request.clients.theNewsApi) {
    const client = request.clients.theNewsApi;
    tasks.push({ source: "The News API", operation: "search", run: () => client.search(symbol, newsSince, 20) });
  }
  if (request.clients.currents) {
    const client = request.clients.currents;
    tasks.push({ source: "Currents", operation: "search", run: () => client.search(symbol, newsSince, generatedAt, 20) });
  }
  if (request.clients.gdelt) {
    const client = request.clients.gdelt;
    tasks.push({ source: "GDELT", operation: "search", run: () => client.search(symbol, 20) });
  }
  if (request.clients.truthSocial) {
    const client = request.clients.truthSocial;
    for (const handle of normalizeSocialHandles(request.socialHandles)) {
      tasks.push({
        source: "Truth Social",
        operation: "posts:@" + handle,
        run: () => client.getPublicPosts(handle, 20)
      });
    }
  }
  if (!liveProfile && request.clients.bargoCongress) {
    const client = request.clients.bargoCongress;
    tasks.push({
      source: "Bargo Congress",
      operation: "congress-trades",
      run: () => client.getTrades(symbol, 100)
    });
  }
  if (!liveProfile && request.clients.fred) {
    const client = request.clients.fred;
    for (const seriesId of normalizeMacroSeries(request.macroSeries)) {
      tasks.push({
        source: "FRED",
        operation: "macro:" + seriesId,
        run: () => client.getObservations(seriesId, { limit: 20, sortOrder: "desc" })
      });
    }
  }
  if (!liveProfile && request.clients.sec) {
    const client = request.clients.sec;
    let resolvedCik = request.cik != null && String(request.cik).trim() ? request.cik : null;
    if (resolvedCik == null) {
      try {
        resolvedCik = await client.resolveCik(symbol);
      } catch (reason) {
        failures.push(failureFor({
          source: "SEC EDGAR",
          operation: "ticker-to-cik",
          run: () => Promise.reject(reason)
        }, reason));
      }
    }
    if (resolvedCik != null) {
      const cik = resolvedCik;
      tasks.push({ source: "SEC EDGAR", operation: "submissions", run: () => client.getSubmissions(cik) });
      tasks.push({ source: "SEC EDGAR", operation: "company-facts", run: () => client.getCompanyFacts(cik) });
    }
  }
  await settleTasks(tasks, evidence, failures);
  return {
    symbol,
    generatedAt: generatedAt.toISOString(),
    selectedExpiration,
    evidence,
    failures
  };
}

// src/intelligence/social-catalysts.ts
var TOPICS = [
  { topic: "tariffs", pattern: /\b(tariff|tariffs|duty|duties)\b/i },
  {
    topic: "semiconductors",
    pattern: /\b(semiconductor|semiconductors|chip|chips|gpu|gpus)\b/i
  },
  { topic: "china", pattern: /\b(china|chinese|beijing)\b/i },
  { topic: "oil-energy", pattern: /\b(oil|crude|opec|energy|drilling)\b/i },
  {
    topic: "autos",
    pattern: /\b(auto|autos|automaker|automakers|vehicle|vehicles|car|cars)\b/i
  },
  {
    topic: "pharma-health",
    pattern: /\b(pharma|drug|drugs|medicare|medicaid|fda|healthcare)\b/i
  },
  { topic: "defense", pattern: /\b(defense|military|war|missile|weapons|nato)\b/i },
  { topic: "crypto", pattern: /\b(bitcoin|crypto|cryptocurrency|ethereum)\b/i },
  {
    topic: "fed-rates",
    pattern: /\b(federal reserve|fed|interest rate|rates|powell)\b/i
  }
];
var ASSETS = {
  tariffs: ["SPY", "QQQ", "DIA", "IWM"],
  semiconductors: ["NVDA", "AMD", "INTC", "TSM", "ASML", "SMH", "SOXX"],
  china: ["FXI", "KWEB", "BABA", "JD", "PDD"],
  "oil-energy": ["XLE", "USO", "XOM", "CVX"],
  autos: ["TSLA", "F", "GM", "CARZ"],
  "pharma-health": ["XLV", "XBI", "IBB"],
  defense: ["ITA", "XAR", "LMT", "RTX", "NOC"],
  crypto: ["BTC", "ETH", "COIN", "MSTR"],
  "fed-rates": ["SPY", "QQQ", "TLT", "IWM", "KRE"]
};
var severityRank = {
  none: 0,
  low: 1,
  medium: 2,
  high: 3
};
function severity(text2, topics) {
  if (/\b(tariff|ban|sanction|war|attack|emergency|export control|import restriction)\b/i.test(
    text2
  ) || topics.includes("semiconductors") && topics.includes("china")) {
    return "high";
  }
  if (topics.length >= 2) return "medium";
  return "low";
}
function unique(values) {
  return [...new Set(values)];
}
function escapedSymbol(symbol) {
  const escaped = symbol.replace(/[.*+?^$()|[\]\\{}]/g, "\\$&");
  return new RegExp("\\b" + escaped + "\\b", "i");
}
function deriveSocialCatalysts(evidence, symbol, now = /* @__PURE__ */ new Date()) {
  const normalizedSymbol = symbol.trim().toUpperCase();
  const symbolPattern = escapedSymbol(normalizedSymbol);
  const events = [];
  for (const item of evidence) {
    if (item.category !== "social-announcement" || !Array.isArray(item.data)) {
      continue;
    }
    for (const raw of item.data) {
      if (!raw || typeof raw !== "object" || Array.isArray(raw)) continue;
      const row = raw;
      const rawText = typeof row.text === "string" ? row.text.trim() : "";
      const timestamp2 = typeof row.timestamp === "string" ? row.timestamp : "";
      const timestampMs3 = Date.parse(timestamp2);
      if (!rawText || !Number.isFinite(timestampMs3)) continue;
      const ageMinutes = Math.max(
        0,
        Math.round((now.getTime() - timestampMs3) / 6e4)
      );
      if (ageMinutes > 24 * 60) continue;
      const topics = TOPICS.filter(
        ({ pattern }) => pattern.test(rawText)
      ).map(({ topic }) => topic);
      const assets = unique(
        topics.flatMap((topic) => ASSETS[topic] ?? [])
      );
      if (normalizedSymbol && symbolPattern.test(rawText)) {
        assets.unshift(normalizedSymbol);
      }
      events.push({
        source: item.source,
        authorHandle: typeof row.authorHandle === "string" ? row.authorHandle : null,
        authorName: typeof row.authorName === "string" ? row.authorName : null,
        timestamp: new Date(timestampMs3).toISOString(),
        ageMinutes,
        url: typeof row.url === "string" ? row.url : null,
        rawText,
        topics,
        affectedAssets: unique(assets),
        severity: severity(rawText, topics),
        mappingMethod: "OptionGuard keyword/topic exposure map; raw post retained separately"
      });
    }
  }
  events.sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp));
  let highestSeverity = "none";
  for (const event of events) {
    if (severityRank[event.severity] > severityRank[highestSeverity]) {
      highestSeverity = event.severity;
    }
  }
  return {
    events,
    highestSeverity,
    newestAgeMinutes: events[0]?.ageMinutes ?? null
  };
}

// src/intelligence/technical-analysis.ts
function num(value2) {
  return typeof value2 === "number" && Number.isFinite(value2) ? value2 : null;
}
function round4(value2, places = 4) {
  const factor = 10 ** places;
  return Math.round((value2 + Number.EPSILON) * factor) / factor;
}
function emaSeries(values, period) {
  if (values.length === 0) return [];
  const alpha = 2 / (period + 1);
  const result = [values[0]];
  for (let i = 1; i < values.length; i += 1) {
    result.push(values[i] * alpha + result[i - 1] * (1 - alpha));
  }
  return result;
}
function rsi(values, period = 14) {
  if (values.length <= period) return null;
  let gains = 0;
  let losses = 0;
  for (let i = values.length - period; i < values.length; i += 1) {
    const change = values[i] - values[i - 1];
    if (change > 0) gains += change;
    if (change < 0) losses -= change;
  }
  const averageGain = gains / period;
  const averageLoss = losses / period;
  if (averageLoss === 0) return averageGain > 0 ? 100 : 50;
  const rs = averageGain / averageLoss;
  return 100 - 100 / (1 + rs);
}
function empty() {
  return {
    source: null,
    barCount: 0,
    latestTimestamp: null,
    latestPrice: null,
    ema9: null,
    ema21: null,
    rsi14: null,
    macd: null,
    macdSignal: null,
    macdHistogram: null,
    vwap: null,
    support: null,
    resistance: null,
    trend: "unavailable",
    method: "OptionGuard-derived from 5-minute OHLCV bars"
  };
}
function deriveTechnicalAnalysis(evidence) {
  const item = evidence.find(
    (candidate) => candidate.source === "Twelve Data" && candidate.category === "market-bars" && Array.isArray(candidate.data)
  );
  if (!item || !Array.isArray(item.data)) return empty();
  const bars = item.data.map((raw) => {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
    const row = raw;
    const timestamp2 = typeof row.timestamp === "string" ? row.timestamp : "";
    const parsed = Date.parse(timestamp2);
    const close = num(row.close);
    if (!Number.isFinite(parsed) || close == null) return null;
    return {
      timestamp: new Date(parsed).toISOString(),
      open: num(row.open),
      high: num(row.high),
      low: num(row.low),
      close,
      volume: num(row.volume)
    };
  }).filter((bar) => bar != null).sort((a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp));
  if (bars.length === 0) return empty();
  const closes = bars.map((bar) => bar.close);
  const ema9Series = emaSeries(closes, 9);
  const ema21Series = emaSeries(closes, 21);
  const ema12Series = emaSeries(closes, 12);
  const ema26Series = emaSeries(closes, 26);
  const macdSeries = closes.map(
    (_, index) => ema12Series[index] - ema26Series[index]
  );
  const signalSeries = emaSeries(macdSeries, 9);
  const latest = bars[bars.length - 1];
  const latestPrice = latest.close;
  const ema9 = ema9Series.at(-1) ?? null;
  const ema21 = ema21Series.at(-1) ?? null;
  const macd = macdSeries.at(-1) ?? null;
  const macdSignal = signalSeries.at(-1) ?? null;
  const vwapBars = bars.slice(-78);
  let priceVolume = 0;
  let totalVolume = 0;
  for (const bar of vwapBars) {
    if (bar.volume == null || bar.volume <= 0) continue;
    const typical = bar.high != null && bar.low != null ? (bar.high + bar.low + bar.close) / 3 : bar.close;
    priceVolume += typical * bar.volume;
    totalVolume += bar.volume;
  }
  const vwap = totalVolume > 0 ? priceVolume / totalVolume : null;
  const recent = bars.slice(-20);
  const lows = recent.map((bar) => bar.low).filter((value2) => value2 != null);
  const highs = recent.map((bar) => bar.high).filter((value2) => value2 != null);
  const support = lows.length > 0 ? Math.min(...lows) : null;
  const resistance = highs.length > 0 ? Math.max(...highs) : null;
  let trend = "mixed";
  if (ema9 != null && ema21 != null && vwap != null && latestPrice > ema9 && ema9 > ema21 && latestPrice >= vwap) {
    trend = "bullish";
  } else if (ema9 != null && ema21 != null && vwap != null && latestPrice < ema9 && ema9 < ema21 && latestPrice <= vwap) {
    trend = "bearish";
  }
  const rsi14 = rsi(closes, 14);
  return {
    source: item.source,
    barCount: bars.length,
    latestTimestamp: latest.timestamp,
    latestPrice: round4(latestPrice),
    ema9: ema9 == null ? null : round4(ema9),
    ema21: ema21 == null ? null : round4(ema21),
    rsi14: rsi14 == null ? null : round4(rsi14, 2),
    macd: macd == null ? null : round4(macd),
    macdSignal: macdSignal == null ? null : round4(macdSignal),
    macdHistogram: macd == null || macdSignal == null ? null : round4(macd - macdSignal),
    vwap: vwap == null ? null : round4(vwap),
    support: support == null ? null : round4(support),
    resistance: resistance == null ? null : round4(resistance),
    trend,
    method: "OptionGuard-derived from 5-minute OHLCV bars; EMA(9/21), RSI(14), MACD(12/26/9), rolling 78-bar VWAP, 20-bar support/resistance"
  };
}

// src/intelligence/trade-plan.ts
function round5(value2, places = 2) {
  const factor = 10 ** places;
  return Math.round((value2 + Number.EPSILON) * factor) / factor;
}
function normalCdf(value2) {
  const sign = value2 < 0 ? -1 : 1;
  const x = Math.abs(value2) / Math.sqrt(2);
  const t = 1 / (1 + 0.3275911 * x);
  const erf = sign * (1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x));
  return 0.5 * (1 + erf);
}
function buildTradePlan(input) {
  const reasons = [];
  const warnings = [];
  const missing = [];
  const direction = input.synthesis.bias === "bullish" ? "bullish" : input.synthesis.bias === "bearish" ? "bearish" : "neutral";
  let action = "enter";
  if (input.referencePrice == null || input.referencePrice <= 0) {
    missing.push("fresh live reference price");
    action = "wait";
  }
  if (direction === "neutral" || input.synthesis.confidence < 45) {
    warnings.push("Directional evidence is not strong enough for a new entry.");
    action = "wait";
  } else {
    reasons.push(
      "Source synthesis is " + direction + " with " + round5(input.synthesis.confidence, 0) + "% confidence."
    );
  }
  if (input.synthesis.conflict) {
    warnings.push("Source disagreement is present.");
    if (action === "enter") action = "wait";
  }
  if (input.social.highestSeverity === "high" && input.social.newestAgeMinutes != null && input.social.newestAgeMinutes <= 60) {
    warnings.push(
      "Fresh high-severity social catalyst detected; do not chase the first move."
    );
    action = "wait";
  }
  if (input.technicals.trend !== "unavailable" && input.technicals.trend !== "mixed" && direction !== "neutral") {
    if (input.technicals.trend === direction) {
      reasons.push(
        "5-minute technical trend confirms the " + direction + " setup."
      );
    } else {
      warnings.push("Technical trend conflicts with the source synthesis.");
      action = "wait";
    }
  }
  if (input.technicals.rsi14 != null) {
    if (direction === "bullish" && input.technicals.rsi14 >= 70) {
      warnings.push("RSI is overbought; late-entry/chasing risk is elevated.");
      action = "wait";
    }
    if (direction === "bearish" && input.technicals.rsi14 <= 30) {
      warnings.push("RSI is oversold; late-entry/chasing risk is elevated.");
      action = "wait";
    }
  }
  const optionSource = input.optionSource;
  if (!optionSource) {
    missing.push("fresh options chain");
    action = "wait";
  } else if (optionSource.liquidity === "wide") {
    warnings.push("Options bid/ask spreads are wide.");
    action = "reject";
  }
  const selected = direction === "bullish" ? optionSource?.bestCall ?? optionSource?.atmCall ?? null : direction === "bearish" ? optionSource?.bestPut ?? optionSource?.atmPut ?? null : null;
  const selectedScore = direction === "bullish" ? optionSource?.bestCallScore ?? null : direction === "bearish" ? optionSource?.bestPutScore ?? null : null;
  let contract = null;
  let positionSize = null;
  let expectedMove = null;
  let breakevenProbability = null;
  if (selected) {
    if (selected.strike == null || selected.strike <= 0 || selected.ask == null || selected.ask <= 0 || selected.type == null) {
      missing.push("executable option ask/strike");
      action = "wait";
    } else {
      const maxLossPerContract = round5(selected.ask * 100);
      const breakeven = selected.type === "call" ? selected.strike + selected.ask : selected.strike - selected.ask;
      contract = {
        source: selected.source,
        symbol: selected.symbol,
        type: selected.type,
        strike: selected.strike,
        expiration: selected.expiration,
        bid: selected.bid,
        ask: selected.ask,
        mid: selected.mid,
        spreadPct: selected.spreadPct,
        delta: selected.delta,
        iv: selected.iv,
        theta: selected.theta,
        maxLossPerContract,
        breakeven: round5(breakeven),
        selectionMethod: selectedScore == null ? "nearest-to-money fallback from the fresh primary options chain" : "ranked directional contract using spread, delta, volume, open interest and moneyness",
        selectionScore: selectedScore
      };
      if (selected.spreadPct != null && selected.spreadPct > 15) {
        warnings.push("Selected contract spread exceeds 15%; execution quality is too poor.");
        action = "reject";
      }
      if (selectedScore != null && selectedScore < 45) {
        warnings.push("Best available directional contract has a low liquidity/fit score.");
        action = "reject";
      }
      if (input.referencePrice != null && input.referencePrice > 0 && selected.iv != null && selected.iv > 0 && selected.expiration) {
        const asOf = input.asOf ?? /* @__PURE__ */ new Date();
        const startUtc = Date.UTC(
          asOf.getUTCFullYear(),
          asOf.getUTCMonth(),
          asOf.getUTCDate()
        );
        const expirationUtc = Date.parse(selected.expiration + "T00:00:00Z");
        const dte = Number.isFinite(expirationUtc) ? Math.max(0, Math.round((expirationUtc - startUtc) / 864e5)) : 0;
        if (dte > 0) {
          const move = input.referencePrice * selected.iv * Math.sqrt(dte / 365);
          expectedMove = {
            dte,
            iv: selected.iv,
            move: round5(move),
            movePct: round5(move / input.referencePrice * 100),
            lower: round5(input.referencePrice - move),
            upper: round5(input.referencePrice + move),
            method: "OptionGuard one-standard-deviation approximation: underlying \xD7 IV \xD7 sqrt(DTE / 365)"
          };
          const timeYears = dte / 365;
          const sigmaRootT = selected.iv * Math.sqrt(timeYears);
          if (sigmaRootT > 0 && breakeven > 0) {
            const z = (Math.log(breakeven / input.referencePrice) + 0.5 * selected.iv * selected.iv * timeYears) / sigmaRootT;
            const probability = selected.type === "call" ? 1 - normalCdf(z) : normalCdf(z);
            breakevenProbability = {
              probabilityPct: round5(Math.max(0, Math.min(1, probability)) * 100),
              threshold: round5(breakeven),
              dte,
              iv: selected.iv,
              method: "OptionGuard rough zero-drift lognormal estimate using current IV and DTE; not a broker probability-of-profit model"
            };
          }
        }
      }
      if (input.accountSize != null && input.accountSize > 0 && input.riskPct != null && input.riskPct > 0) {
        const riskBudget = input.accountSize * (input.riskPct / 100);
        const contracts = Math.max(
          0,
          Math.floor(riskBudget / maxLossPerContract)
        );
        positionSize = {
          accountSize: input.accountSize,
          riskPct: input.riskPct,
          riskBudget: round5(riskBudget),
          contracts,
          plannedMaxLoss: round5(contracts * maxLossPerContract)
        };
        if (contracts < 1) {
          warnings.push("The contract exceeds the configured risk budget.");
          action = "reject";
        }
      }
    }
  } else if (direction !== "neutral" && optionSource) {
    missing.push("ATM " + (direction === "bullish" ? "call" : "put"));
    action = "wait";
  }
  const stopUnderlying = direction === "bullish" ? input.technicals.support : direction === "bearish" ? input.technicals.resistance : null;
  const targetUnderlying = direction === "bullish" ? input.technicals.resistance : direction === "bearish" ? input.technicals.support : null;
  if (stopUnderlying == null) missing.push("technical invalidation level");
  if (targetUnderlying == null) missing.push("technical target level");
  return {
    symbol: input.symbol.trim().toUpperCase(),
    action,
    direction,
    confidence: round5(input.synthesis.confidence, 0),
    contract,
    positionSize,
    expectedMove,
    breakevenProbability,
    entryUnderlying: input.referencePrice == null ? null : round5(input.referencePrice),
    stopUnderlying: stopUnderlying == null ? null : round5(stopUnderlying),
    targetUnderlying: targetUnderlying == null ? null : round5(targetUnderlying),
    reasons,
    warnings,
    missing: [...new Set(missing)]
  };
}

// src/app/trading-workspace.ts
function createTradingWorkspace(env, options = {}) {
  const clock = options.now ?? (() => /* @__PURE__ */ new Date());
  const runtime = createProviderRuntime(env, { ...options, now: clock });
  return {
    providerStatus: runtime.status,
    async analyze(request) {
      const snapshot = await buildEvidenceSnapshot({
        symbol: request.symbol,
        expiration: request.expiration,
        macroSeries: request.macroSeries,
        cik: request.cik,
        socialHandles: request.socialHandles,
        profile: request.profile,
        clients: runtime.clients,
        now: clock
      });
      const analysisNow = clock();
      const analysis = analyzeEvidence(snapshot.evidence, analysisNow);
      const derived = deriveMarketAnalysis(analysis.decisionEvidence, { now: analysisNow });
      const optionsAnalysis = deriveOptionsAnalysis(
        snapshot.evidence,
        derived.livePrice.referencePrice
      );
      const decisionOptionsAnalysis = deriveOptionsAnalysis(
        analysis.decisionEvidence,
        derived.livePrice.referencePrice
      );
      const ownership = deriveOwnershipActivity(analysis.decisionEvidence);
      const technicals = deriveTechnicalAnalysis(analysis.decisionEvidence);
      const social = deriveSocialCatalysts(
        analysis.decisionEvidence,
        snapshot.symbol,
        analysisNow
      );
      const news = analyzeNewsEvidence(analysis.decisionEvidence);
      const primaryOptions = decisionOptionsAnalysis.sources.find((source) => source.source === "MarketData.app") ?? null;
      const tradePlan = buildTradePlan({
        symbol: snapshot.symbol,
        referencePrice: derived.livePrice.referencePrice,
        synthesis: analysis.synthesis,
        technicals,
        optionSource: primaryOptions,
        social,
        accountSize: request.accountSize,
        riskPct: request.riskPct,
        asOf: analysisNow
      });
      return {
        snapshot,
        analysis,
        derived,
        options: optionsAnalysis,
        ownership,
        technicals,
        social,
        news,
        tradePlan
      };
    }
  };
}

// src/api/analyze.ts
function jsonResponse(body, status, headers = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", ...headers }
  });
}
function parseMacroSeries(searchParams) {
  const seen = /* @__PURE__ */ new Set();
  const result = [];
  for (const value2 of searchParams.getAll("macro")) {
    for (const piece of value2.split(",")) {
      const clean = piece.trim().toUpperCase();
      if (!clean || seen.has(clean)) continue;
      seen.add(clean);
      result.push(clean);
    }
  }
  return result;
}
function parseSocialHandles(searchParams) {
  const seen = /* @__PURE__ */ new Set();
  const result = [];
  for (const value2 of searchParams.getAll("social")) {
    for (const piece of value2.split(",")) {
      const clean = piece.trim().replace(/^@/, "");
      const key = clean.toLowerCase();
      if (!clean || seen.has(key)) continue;
      seen.add(key);
      result.push(clean);
    }
  }
  return result.slice(0, 10);
}
function parseCik(value2) {
  if (value2 == null || !value2.trim()) return void 0;
  const clean = value2.trim().replace(/^CIK/i, "");
  if (!/^\d+$/.test(clean)) throw new Error("cik must contain only digits");
  return clean;
}
function parsePositiveNumber(value2, label, maximum) {
  if (value2 == null || !value2.trim()) return void 0;
  const parsed = Number(value2);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    throw new Error(label + " must be a positive number");
  }
  if (maximum != null && parsed > maximum) {
    throw new Error(label + " must be no more than " + maximum);
  }
  return parsed;
}
function publicSnapshot(snapshot) {
  return {
    ...snapshot,
    evidence: snapshot.evidence.filter((item) => item.source !== "MarketData.app")
  };
}
function publicAnalysis(analysis) {
  return {
    freshness: analysis.freshness,
    signals: analysis.signals,
    synthesis: analysis.synthesis
  };
}
function publicOptions(options) {
  return {
    crossSource: options.crossSource,
    sources: options.sources.map((source) => ({
      source: source.source,
      contractCount: source.contractCount,
      callCount: source.callCount,
      putCount: source.putCount,
      totalVolume: source.totalVolume,
      totalOpenInterest: source.totalOpenInterest,
      putCallVolumeRatio: source.putCallVolumeRatio,
      putCallOpenInterestRatio: source.putCallOpenInterestRatio,
      medianSpreadPct: source.medianSpreadPct,
      liquidity: source.liquidity,
      bestCallScore: source.bestCallScore,
      bestPutScore: source.bestPutScore
    }))
  };
}
function createAnalyzeHandler(env, options = {}) {
  const workspace = createTradingWorkspace(env, options);
  return async (request) => {
    if (request.method.toUpperCase() !== "GET") {
      return jsonResponse({ error: "method not allowed" }, 405, { allow: "GET" });
    }
    const url = new URL(request.url);
    const symbol = url.searchParams.get("symbol")?.trim().toUpperCase();
    if (!symbol) {
      return jsonResponse({ error: "symbol query parameter is required" }, 400);
    }
    let cik;
    let accountSize;
    let riskPct;
    try {
      cik = parseCik(url.searchParams.get("cik"));
      accountSize = parsePositiveNumber(
        url.searchParams.get("accountSize"),
        "accountSize"
      );
      riskPct = parsePositiveNumber(
        url.searchParams.get("riskPct"),
        "riskPct",
        10
      );
    } catch (error) {
      return jsonResponse({
        error: error instanceof Error ? error.message : "invalid analysis parameter"
      }, 400);
    }
    const expiration = url.searchParams.get("expiration")?.trim() || void 0;
    const profile = url.searchParams.get("profile") === "live" ? "live" : void 0;
    const macroSeries = parseMacroSeries(url.searchParams);
    const socialHandles = parseSocialHandles(url.searchParams);
    const normalizedRequest = {
      symbol,
      ...expiration ? { expiration } : {},
      ...macroSeries.length > 0 ? { macroSeries } : {},
      ...socialHandles.length > 0 ? { socialHandles } : {},
      ...cik ? { cik } : {},
      ...accountSize != null ? { accountSize } : {},
      ...riskPct != null ? { riskPct } : {},
      ...profile ? { profile } : {}
    };
    try {
      const result = await workspace.analyze(normalizedRequest);
      return jsonResponse({
        request: normalizedRequest,
        providerStatus: workspace.providerStatus,
        snapshot: publicSnapshot(result.snapshot),
        analysis: publicAnalysis(result.analysis),
        derived: result.derived,
        options: publicOptions(result.options),
        ownership: result.ownership,
        technicals: result.technicals,
        social: result.social,
        news: result.news,
        tradePlan: result.tradePlan
      }, 200);
    } catch (error) {
      return jsonResponse({
        error: error instanceof Error ? error.message : "analysis failed"
      }, 500);
    }
  };
}

// src/api/monitor.ts
function json(body, status) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store"
    }
  });
}
function numberOrNull3(value2) {
  const numeric = typeof value2 === "number" ? value2 : typeof value2 === "string" && value2.trim() ? Number(value2) : NaN;
  return Number.isFinite(numeric) ? numeric : null;
}
function timestampMs2(value2) {
  const numeric = numberOrNull3(value2);
  if (numeric != null && numeric > 0) return numeric >= 1e12 ? numeric : numeric * 1e3;
  return null;
}
function finnhubQuote(rows3, symbol, now) {
  const row = rows3.find((value2) => value2 && typeof value2 === "object" && !Array.isArray(value2));
  if (!row) return null;
  const tradeMs = timestampMs2(row.t);
  const ageMs = tradeMs == null ? null : Math.max(0, now.getTime() - tradeMs);
  return {
    symbol: symbol.trim().toUpperCase(),
    last: numberOrNull3(row.c),
    bid: null,
    ask: null,
    volume: null,
    tradeTimestamp: tradeMs == null ? null : new Date(tradeMs).toISOString(),
    ageMs,
    fresh: ageMs != null && ageMs <= 3e4
  };
}
function createMonitorHandler(env, options = {}) {
  const runtime = createProviderRuntime(env, options);
  const now = options.now ?? (() => /* @__PURE__ */ new Date());
  return async (request) => {
    if (request.method.toUpperCase() !== "GET") {
      return json({ error: "method not allowed" }, 405);
    }
    const url = new URL(request.url);
    const symbol = url.searchParams.get("symbol")?.trim().toUpperCase();
    if (!symbol) return json({ error: "symbol query parameter is required" }, 400);
    const finnhub = runtime.clients.finnhub;
    if (!finnhub) return json({ error: "Finnhub is not configured" }, 503);
    try {
      const envelope = await finnhub.getQuote(symbol);
      const rows3 = Array.isArray(envelope.data) ? envelope.data : [];
      const observedAt = now();
      return json({
        generatedAt: observedAt.toISOString(),
        underlying: finnhubQuote(rows3, symbol, observedAt),
        option: null,
        optionQuoteAvailable: false,
        note: "Read-only free stack monitors the underlying only; no brokerage or order API is connected."
      }, 200);
    } catch (error) {
      return json({
        error: error instanceof Error ? error.message : "monitor request failed"
      }, 502);
    }
  };
}

// src/intelligence/market-scanner.ts
function numberOrNull4(value2) {
  const n = typeof value2 === "number" ? value2 : typeof value2 === "string" && value2.trim() ? Number(value2) : NaN;
  return Number.isFinite(n) ? n : null;
}
function normalizeSymbols(values) {
  const seen = /* @__PURE__ */ new Set();
  const result = [];
  for (const value2 of values) {
    const symbol = value2.trim().toUpperCase();
    if (!symbol || seen.has(symbol)) continue;
    seen.add(symbol);
    result.push(symbol);
  }
  return result;
}
function barsFrom(data) {
  if (!Array.isArray(data)) return [];
  return data.map((row) => {
    if (!row || typeof row !== "object" || Array.isArray(row)) return null;
    const item = row;
    if (typeof item.timestamp !== "string" || !item.timestamp.trim()) return null;
    const parsed = Date.parse(item.timestamp);
    if (!Number.isFinite(parsed)) return null;
    return {
      timestamp: new Date(parsed).toISOString(),
      open: numberOrNull4(item.open),
      high: numberOrNull4(item.high),
      low: numberOrNull4(item.low),
      close: numberOrNull4(item.close),
      volume: numberOrNull4(item.volume)
    };
  }).filter((row) => row != null).sort((a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp));
}
function emaSeries2(values, period) {
  if (values.length === 0) return [];
  const multiplier = 2 / (period + 1);
  const result = [values[0]];
  for (let i = 1; i < values.length; i += 1) {
    result.push(values[i] * multiplier + result[i - 1] * (1 - multiplier));
  }
  return result;
}
function lastEma(values, period) {
  if (values.length < period) return null;
  const series = emaSeries2(values, period);
  return series[series.length - 1] ?? null;
}
function rsi2(values, period = 14) {
  if (values.length <= period) return null;
  let gains = 0;
  let losses = 0;
  for (let i = values.length - period; i < values.length; i += 1) {
    const change = values[i] - values[i - 1];
    if (change >= 0) gains += change;
    else losses -= change;
  }
  const averageGain = gains / period;
  const averageLoss = losses / period;
  if (averageLoss === 0) return averageGain === 0 ? 50 : 100;
  const rs = averageGain / averageLoss;
  return 100 - 100 / (1 + rs);
}
function macdHistogram(values) {
  if (values.length < 35) return null;
  const fast = emaSeries2(values, 12);
  const slow = emaSeries2(values, 26);
  const macd = values.map((_, index) => fast[index] - slow[index]);
  const signal = emaSeries2(macd, 9);
  const last = macd[macd.length - 1];
  const lastSignal = signal[signal.length - 1];
  return last == null || lastSignal == null ? null : last - lastSignal;
}
function round6(value2, digits = 2) {
  if (value2 == null || !Number.isFinite(value2)) return null;
  const scale = 10 ** digits;
  return Math.round(value2 * scale) / scale;
}
function average(values) {
  if (values.length === 0) return null;
  return values.reduce((sum, value2) => sum + value2, 0) / values.length;
}
function classify(symbol, assetType, rawBars) {
  const usable = rawBars.filter((bar) => bar.close != null);
  const closes = usable.map((bar) => bar.close);
  const latest = usable[usable.length - 1] ?? null;
  const first = usable[0] ?? null;
  const price = latest?.close ?? null;
  const ema9 = lastEma(closes, 9);
  const ema21 = lastEma(closes, 21);
  const rsi14 = rsi2(closes, 14);
  const macdHist = macdHistogram(closes);
  let pv = 0;
  let volume = 0;
  for (const bar of usable) {
    if (bar.volume == null || bar.volume <= 0 || bar.close == null) continue;
    const typical = bar.high != null && bar.low != null ? (bar.high + bar.low + bar.close) / 3 : bar.close;
    pv += typical * bar.volume;
    volume += bar.volume;
  }
  const vwap = volume > 0 ? pv / volume : null;
  const start = first?.close ?? null;
  const changePct = price != null && start != null && start !== 0 ? (price - start) / start * 100 : null;
  const volumes = usable.map((bar) => bar.volume).filter((value2) => value2 != null && value2 >= 0);
  const latestVolume = volumes[volumes.length - 1] ?? null;
  const baseline = average(volumes.slice(Math.max(0, volumes.length - 21), -1));
  const relativeVolume = latestVolume != null && baseline != null && baseline > 0 ? latestVolume / baseline : null;
  let score = 0;
  const reasons = [];
  if (price != null && ema9 != null && ema21 != null) {
    if (price > ema9 && ema9 > ema21) {
      score += 25;
      reasons.push("Price is above EMA 9 with EMA 9 above EMA 21.");
    } else if (price < ema9 && ema9 < ema21) {
      score -= 25;
      reasons.push("Price is below EMA 9 with EMA 9 below EMA 21.");
    }
  }
  if (price != null && vwap != null) {
    if (price > vwap) {
      score += 15;
      reasons.push("Price is trading above intraday VWAP.");
    } else if (price < vwap) {
      score -= 15;
      reasons.push("Price is trading below intraday VWAP.");
    }
  }
  if (macdHist != null) {
    if (macdHist > 0) {
      score += 15;
      reasons.push("MACD histogram is positive.");
    } else if (macdHist < 0) {
      score -= 15;
      reasons.push("MACD histogram is negative.");
    }
  }
  if (rsi14 != null) {
    if (rsi14 >= 55 && rsi14 <= 72) {
      score += 15;
      reasons.push("RSI 14 shows constructive bullish momentum.");
    } else if (rsi14 >= 28 && rsi14 <= 45) {
      score -= 15;
      reasons.push("RSI 14 shows bearish momentum.");
    } else if (rsi14 > 72) {
      score += 5;
      reasons.push("RSI 14 is strong but extended/overbought.");
    } else if (rsi14 < 28) {
      score -= 5;
      reasons.push("RSI 14 is weak but extended/oversold.");
    }
  }
  if (changePct != null) {
    if (changePct >= 0.25) {
      score += 15;
      reasons.push("The 5-minute lookback move is positive.");
    } else if (changePct <= -0.25) {
      score -= 15;
      reasons.push("The 5-minute lookback move is negative.");
    } else if (changePct > 0) {
      score += 5;
    } else if (changePct < 0) {
      score -= 5;
    }
  }
  if (relativeVolume != null && relativeVolume >= 1.25 && changePct != null) {
    if (changePct > 0) {
      score += 10;
      reasons.push("Latest volume is elevated while price is advancing.");
    } else if (changePct < 0) {
      score -= 10;
      reasons.push("Latest volume is elevated while price is declining.");
    }
  }
  score = Math.max(-100, Math.min(100, Math.round(score)));
  const direction = score >= 25 ? "bullish" : score <= -25 ? "bearish" : "neutral";
  if (reasons.length === 0) reasons.push("No decisive intraday technical alignment was detected.");
  return {
    symbol,
    assetType,
    direction,
    score,
    strength: Math.abs(score),
    price: round6(price),
    changePct: round6(changePct),
    rsi14: round6(rsi14),
    ema9: round6(ema9),
    ema21: round6(ema21),
    vwap: round6(vwap),
    macdHistogram: round6(macdHist, 4),
    relativeVolume: round6(relativeVolume),
    latestTimestamp: latest?.timestamp ?? null,
    reasons
  };
}
function scanDailyStocks(rows3) {
  return rows3.map((row) => {
    const open = row.open;
    const close = row.close;
    const high = row.high;
    const low = row.low;
    const vwap = row.vwap;
    const changePct = open != null && close != null && open !== 0 ? (close - open) / open * 100 : null;
    const rangePosition = close != null && high != null && low != null && high > low ? (close - low) / (high - low) : null;
    let score = 0;
    const reasons = [];
    if (open != null && close != null) {
      if (close > open) {
        score += 25;
        reasons.push("Closed above the session open.");
      } else if (close < open) {
        score -= 25;
        reasons.push("Closed below the session open.");
      }
    }
    if (close != null && vwap != null) {
      if (close > vwap) {
        score += 20;
        reasons.push("Closed above session VWAP.");
      } else if (close < vwap) {
        score -= 20;
        reasons.push("Closed below session VWAP.");
      }
    }
    if (rangePosition != null) {
      if (rangePosition >= 0.7) {
        score += 20;
        reasons.push("Closed in the upper part of the session range.");
      } else if (rangePosition <= 0.3) {
        score -= 20;
        reasons.push("Closed in the lower part of the session range.");
      }
    }
    if (changePct != null) {
      if (changePct >= 1.5) score += 20;
      else if (changePct >= 0.5) score += 10;
      else if (changePct <= -1.5) score -= 20;
      else if (changePct <= -0.5) score -= 10;
      if (Math.abs(changePct) >= 0.5) {
        reasons.push(
          "Session move was " + (changePct > 0 ? "positive " : "negative ") + Math.abs(changePct).toFixed(2) + "%."
        );
      }
    }
    score = Math.max(-100, Math.min(100, Math.round(score)));
    const direction = score >= 25 ? "bullish" : score <= -25 ? "bearish" : "neutral";
    if (reasons.length === 0) {
      reasons.push("Latest available session did not show a decisive directional setup.");
    }
    return {
      symbol: row.symbol,
      assetType: "stock",
      direction,
      score,
      strength: Math.abs(score),
      price: round6(close),
      changePct: round6(changePct),
      rsi14: null,
      ema9: null,
      ema21: null,
      vwap: round6(vwap),
      macdHistogram: null,
      relativeVolume: null,
      latestTimestamp: row.timestamp,
      reasons
    };
  }).sort((a, b) => b.strength - a.strength || a.symbol.localeCompare(b.symbol));
}
async function inBatches(values, size, task) {
  const results2 = [];
  for (let index = 0; index < values.length; index += size) {
    const batch = values.slice(index, index + size);
    results2.push(...await Promise.allSettled(batch.map(task)));
  }
  return results2;
}
async function scanMarket(request) {
  const now = request.now ?? (() => /* @__PURE__ */ new Date());
  const assets = [
    ...normalizeSymbols(request.stocks).map((symbol) => ({ symbol, assetType: "stock" })),
    ...normalizeSymbols(request.futures).map((symbol) => ({ symbol, assetType: "future" }))
  ];
  const settled = await inBatches(assets, 4, async (asset) => {
    const envelope = await request.barsClient.getTimeSeries(asset.symbol, {
      interval: "5m",
      outputsize: 100,
      assetType: asset.assetType
    });
    const bars = barsFrom(envelope.data);
    if (bars.length < 2) throw new Error("insufficient 5-minute bar data");
    return classify(asset.symbol, asset.assetType, bars);
  });
  const items = [];
  const failures = [];
  settled.forEach((result, index) => {
    const asset = assets[index];
    if (result.status === "fulfilled") items.push(result.value);
    else failures.push({
      symbol: asset.symbol,
      assetType: asset.assetType,
      message: result.reason instanceof Error ? result.reason.message : String(result.reason)
    });
  });
  items.sort((a, b) => b.strength - a.strength || a.symbol.localeCompare(b.symbol));
  const bullish = items.filter((item) => item.direction === "bullish");
  const bearish = items.filter((item) => item.direction === "bearish");
  const neutral = items.filter((item) => item.direction === "neutral");
  return {
    generatedAt: now().toISOString(),
    source: request.sourceName,
    interval: "5min",
    methodology: "Directional score derived from 5-minute EMA 9/21 alignment, VWAP, MACD histogram, RSI 14, lookback price change and relative volume. Score is a signal-strength index, not a probability or trade instruction.",
    items,
    bullish,
    bearish,
    neutral,
    failures
  };
}

// src/providers/yahoo-chart.ts
var SOURCE11 = "Yahoo Finance chart (unofficial)";
var BASE_URLS = [
  "https://query1.finance.yahoo.com",
  "https://query2.finance.yahoo.com"
];
var FUTURES_SYMBOLS = {
  ES: "ES=F",
  NQ: "NQ=F",
  YM: "YM=F",
  RTY: "RTY=F",
  CL: "CL=F",
  GC: "GC=F",
  SI: "SI=F",
  ZN: "ZN=F"
};
function required9(name, value2) {
  const clean = value2.trim();
  if (!clean) throw new Error(name + " is required");
  return clean;
}
function numberOrNull5(value2) {
  const numeric = typeof value2 === "number" ? value2 : typeof value2 === "string" && value2.trim() ? Number(value2) : NaN;
  return Number.isFinite(numeric) ? numeric : null;
}
function providerSymbol(symbol, assetType) {
  if (assetType !== "future") return symbol;
  if (symbol.includes("=")) return symbol;
  return FUTURES_SYMBOLS[symbol] ?? symbol + "=F";
}
function rowsFrom(raw, requestedSymbol, mappedSymbol, outputsize) {
  const result = Array.isArray(raw?.chart?.result) ? raw.chart.result[0] : null;
  if (!result || typeof result !== "object") return [];
  const timestamps = Array.isArray(result.timestamp) ? result.timestamp : [];
  const quote = Array.isArray(result?.indicators?.quote) ? result.indicators.quote[0] : null;
  if (!quote || typeof quote !== "object") return [];
  const opens = Array.isArray(quote.open) ? quote.open : [];
  const highs = Array.isArray(quote.high) ? quote.high : [];
  const lows = Array.isArray(quote.low) ? quote.low : [];
  const closes = Array.isArray(quote.close) ? quote.close : [];
  const volumes = Array.isArray(quote.volume) ? quote.volume : [];
  const rows3 = [];
  for (let index = 0; index < timestamps.length; index += 1) {
    const seconds = numberOrNull5(timestamps[index]);
    const close = numberOrNull5(closes[index]);
    if (seconds == null || seconds <= 0 || close == null) continue;
    rows3.push({
      symbol: requestedSymbol,
      providerSymbol: mappedSymbol,
      timestamp: new Date(seconds * 1e3).toISOString(),
      open: numberOrNull5(opens[index]),
      high: numberOrNull5(highs[index]),
      low: numberOrNull5(lows[index]),
      close,
      volume: numberOrNull5(volumes[index])
    });
  }
  rows3.sort((a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp));
  return rows3.slice(Math.max(0, rows3.length - outputsize));
}
function createYahooChartClient(options = {}) {
  const rawFetch = options.fetchImpl ?? fetch;
  const fetchImpl = (input, init) => Reflect.apply(rawFetch, globalThis, [input, init]);
  const now = options.now ?? (() => /* @__PURE__ */ new Date());
  const bases = (options.baseUrls ?? BASE_URLS).map((value2) => value2.replace(/\/$/, ""));
  return {
    async getTimeSeries(inputSymbol, requestOptions = {}) {
      const symbol = required9("Symbol", inputSymbol).toUpperCase();
      const assetType = requestOptions.assetType ?? "stock";
      const mapped = providerSymbol(symbol, assetType);
      const interval = requestOptions.interval?.trim() || "5m";
      const outputsize = Math.max(
        30,
        Math.min(500, Math.trunc(requestOptions.outputsize ?? 100))
      );
      let lastError = null;
      for (const baseUrl of bases) {
        const url = new URL(
          baseUrl + "/v8/finance/chart/" + encodeURIComponent(mapped)
        );
        url.searchParams.set("range", "1d");
        url.searchParams.set("interval", interval);
        url.searchParams.set("includePrePost", "true");
        url.searchParams.set("events", "history");
        try {
          const raw = await requestJson({
            source: SOURCE11,
            url,
            fetchImpl,
            init: { method: "GET", headers: { Accept: "application/json" } }
          });
          const chartError = raw?.chart?.error;
          if (chartError) {
            const description = typeof chartError.description === "string" ? chartError.description : "Yahoo Finance chart error";
            throw new Error(SOURCE11 + ": " + description);
          }
          const data = rowsFrom(raw, symbol, mapped, outputsize);
          if (data.length === 0) {
            throw new Error(SOURCE11 + ": no usable 5-minute bars for " + symbol);
          }
          return {
            source: SOURCE11,
            category: "market-bars",
            retrievedAt: now().toISOString(),
            data,
            raw
          };
        } catch (error) {
          lastError = error;
        }
      }
      throw lastError instanceof Error ? lastError : new Error(SOURCE11 + " request failed");
    }
  };
}

// src/providers/massive-scanner.ts
var SOURCE12 = "Massive";
var DEFAULT_BASE_URL9 = "https://api.massive.com";
function cleanKeys(values) {
  return Array.from(new Set(values.map((value2) => value2.trim()).filter(Boolean)));
}
function required10(name, value2) {
  const clean = value2.trim();
  if (!clean) throw new Error(name + " is required");
  return clean;
}
function numberOrNull6(value2) {
  const n = typeof value2 === "number" ? value2 : typeof value2 === "string" && value2.trim() ? Number(value2) : NaN;
  return Number.isFinite(n) ? n : null;
}
function isoFromMillis(value2) {
  const n = numberOrNull6(value2);
  if (n == null || n <= 0) return null;
  const date = new Date(n);
  return Number.isFinite(date.getTime()) ? date.toISOString() : null;
}
function isoFromNanos(value2) {
  const n = numberOrNull6(value2);
  if (n == null || n <= 0) return null;
  return isoFromMillis(n / 1e6);
}
function ymd(date) {
  return date.toISOString().slice(0, 10);
}
function minusDays(date, days) {
  return new Date(date.getTime() - days * 864e5);
}
function ymdFromParts(year, month, day) {
  return [
    String(year).padStart(4, "0"),
    String(month).padStart(2, "0"),
    String(day).padStart(2, "0")
  ].join("-");
}
function previousWeekday(dateString2) {
  const date = /* @__PURE__ */ new Date(dateString2 + "T12:00:00.000Z");
  do {
    date.setUTCDate(date.getUTCDate() - 1);
  } while (date.getUTCDay() === 0 || date.getUTCDay() === 6);
  return ymd(date);
}
function latestBasicStockDate(current) {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23"
  });
  const parts = Object.fromEntries(
    formatter.formatToParts(current).filter((part) => part.type !== "literal").map((part) => [part.type, part.value])
  );
  const dateString2 = ymdFromParts(
    Number(parts.year),
    Number(parts.month),
    Number(parts.day)
  );
  const weekday = parts.weekday;
  const minutes = Number(parts.hour) * 60 + Number(parts.minute);
  if (weekday === "Sat" || weekday === "Sun") return previousWeekday(dateString2);
  if (minutes >= 20 * 60 + 15) return dateString2;
  return previousWeekday(dateString2);
}
function thirdFriday(year, month) {
  const first = new Date(Date.UTC(year, month - 1, 1, 12));
  const offset = (5 - first.getUTCDay() + 7) % 7;
  return new Date(Date.UTC(year, month - 1, 1 + offset + 14, 12));
}
function quarterlyIndexContract(productCode, current) {
  if (!["ES", "NQ", "YM", "RTY"].includes(productCode)) return null;
  const quarters = [
    { month: 3, code: "H" },
    { month: 6, code: "M" },
    { month: 9, code: "U" },
    { month: 12, code: "Z" }
  ];
  const currentMs = current.getTime();
  const startYear = current.getUTCFullYear();
  for (let year = startYear; year <= startYear + 1; year += 1) {
    for (const quarter of quarters) {
      const expiration = thirdFriday(year, quarter.month);
      const rollAt = expiration.getTime() - 8 * 864e5;
      if (currentMs < rollAt) {
        return productCode + quarter.code + String(year % 10);
      }
    }
  }
  return productCode + "H" + String((startYear + 2) % 10);
}
function results(value2) {
  return Array.isArray(value2) ? value2.filter((item) => Boolean(item) && typeof item === "object" && !Array.isArray(item)) : [];
}
function normalizeStockBars(symbol, raw, outputsize) {
  const bars = results(raw?.results).map((row) => {
    const timestamp2 = isoFromMillis(row.t);
    const close = numberOrNull6(row.c);
    if (!timestamp2 || close == null) return null;
    return {
      symbol,
      providerSymbol: symbol,
      timestamp: timestamp2,
      open: numberOrNull6(row.o),
      high: numberOrNull6(row.h),
      low: numberOrNull6(row.l),
      close,
      volume: numberOrNull6(row.v)
    };
  }).filter((row) => row != null);
  bars.sort((a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp));
  return bars.slice(Math.max(0, bars.length - outputsize));
}
function normalizeGroupedStockBars(requested, raw) {
  return results(raw?.results).map((row) => {
    const symbol = typeof row.T === "string" ? row.T.trim().toUpperCase() : "";
    if (!symbol || !requested.has(symbol)) return null;
    const timestamp2 = isoFromMillis(row.t);
    const close = numberOrNull6(row.c);
    if (!timestamp2 || close == null) return null;
    return {
      symbol,
      timestamp: timestamp2,
      open: numberOrNull6(row.o),
      high: numberOrNull6(row.h),
      low: numberOrNull6(row.l),
      close,
      volume: numberOrNull6(row.v),
      vwap: numberOrNull6(row.vw)
    };
  }).filter((row) => row != null);
}
function normalizeFutureBars(symbol, providerSymbol2, raw, outputsize) {
  const bars = results(raw?.results).map((row) => {
    const timestamp2 = isoFromNanos(row.window_start);
    const close = numberOrNull6(row.close);
    if (!timestamp2 || close == null) return null;
    return {
      symbol,
      providerSymbol: providerSymbol2,
      timestamp: timestamp2,
      open: numberOrNull6(row.open),
      high: numberOrNull6(row.high),
      low: numberOrNull6(row.low),
      close,
      volume: numberOrNull6(row.volume)
    };
  }).filter((row) => row != null);
  bars.sort((a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp));
  return bars.slice(Math.max(0, bars.length - outputsize));
}
function createMassiveScannerClient(options) {
  const keys = cleanKeys(options.apiKeys);
  if (keys.length === 0) throw new Error("At least one Massive API key is required");
  const rawFetch = options.fetchImpl ?? fetch;
  const fetchImpl = (input, init) => Reflect.apply(rawFetch, globalThis, [input, init]);
  const now = options.now ?? (() => /* @__PURE__ */ new Date());
  const baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL9).replace(/\/$/, "");
  let keyCursor = 0;
  const contractCache = /* @__PURE__ */ new Map();
  function nextKey() {
    const key = keys[keyCursor % keys.length];
    keyCursor = (keyCursor + 1) % keys.length;
    return key;
  }
  async function getJson(url) {
    let lastError = null;
    const attempted = /* @__PURE__ */ new Set();
    while (attempted.size < keys.length) {
      const key = nextKey();
      if (attempted.has(key)) continue;
      attempted.add(key);
      try {
        return await requestJson({
          source: SOURCE12,
          url,
          fetchImpl,
          init: {
            method: "GET",
            headers: {
              Accept: "application/json",
              Authorization: "Bearer " + key
            }
          }
        });
      } catch (error) {
        lastError = error;
        const retryable = error instanceof ProviderHttpError && error.status === 401;
        if (!retryable) throw error;
      }
    }
    throw lastError instanceof Error ? lastError : new Error("Massive request failed");
  }
  async function resolveFutureContract(productCode) {
    const today = ymd(now());
    const cacheKey = today + ":" + productCode;
    const cached = contractCache.get(cacheKey);
    if (cached) return cached;
    const url = new URL(baseUrl + "/futures/v1/contracts");
    url.searchParams.set("product_code", productCode);
    url.searchParams.set("date", today);
    url.searchParams.set("active", "true");
    url.searchParams.set("type", "single");
    url.searchParams.set("limit", "100");
    url.searchParams.set("sort", "last_trade_date.asc");
    url.searchParams.set("fields", "ticker,days_to_maturity,last_trade_date,type");
    const raw = await getJson(url);
    const candidates = results(raw?.results).map((row) => ({
      ticker: typeof row.ticker === "string" ? row.ticker.trim().toUpperCase() : "",
      days: numberOrNull6(row.days_to_maturity)
    })).filter(
      (item) => item.ticker.startsWith(productCode) && !item.ticker.includes("-") && item.days != null && item.days >= 0
    ).sort((a, b) => (a.days ?? Number.MAX_SAFE_INTEGER) - (b.days ?? Number.MAX_SAFE_INTEGER));
    const preferred = candidates.find((item) => (item.days ?? 0) > 2) ?? candidates[0];
    if (!preferred?.ticker) {
      throw new Error("Massive returned no active single contract for " + productCode);
    }
    contractCache.set(cacheKey, preferred.ticker);
    return preferred.ticker;
  }
  return {
    async getGroupedStockDaily(inputSymbols) {
      const requested = new Set(
        inputSymbols.map((symbol) => symbol.trim().toUpperCase()).filter(Boolean)
      );
      if (requested.size === 0) {
        return {
          source: SOURCE12,
          category: "market-bars",
          retrievedAt: now().toISOString(),
          data: [],
          raw: { status: "OK", results: [] }
        };
      }
      let date = latestBasicStockDate(now());
      let lastError = null;
      for (let attempt = 0; attempt < 4; attempt += 1) {
        const url = new URL(
          baseUrl + "/v2/aggs/grouped/locale/us/market/stocks/" + date
        );
        url.searchParams.set("adjusted", "true");
        try {
          const raw = await getJson(url);
          const data = normalizeGroupedStockBars(requested, raw);
          if (data.length > 0) {
            return {
              source: SOURCE12,
              category: "market-bars",
              retrievedAt: now().toISOString(),
              data,
              raw
            };
          }
        } catch (error) {
          lastError = error;
          if (!(error instanceof ProviderHttpError) || error.status !== 403) {
            throw error;
          }
        }
        date = previousWeekday(date);
      }
      throw lastError instanceof Error ? lastError : new Error("Massive returned no grouped daily stock data");
    },
    async getTimeSeries(inputSymbol, requestOptions = {}) {
      const symbol = required10("Symbol", inputSymbol).toUpperCase();
      const assetType = requestOptions.assetType ?? "stock";
      const outputsize = Math.max(2, Math.min(500, Math.trunc(requestOptions.outputsize ?? 100)));
      if (assetType === "future") {
        const contract = quarterlyIndexContract(symbol, now()) ?? await resolveFutureContract(symbol);
        const url2 = new URL(baseUrl + "/futures/v1/aggs/" + encodeURIComponent(contract));
        url2.searchParams.set("resolution", "5min");
        url2.searchParams.set("limit", String(outputsize));
        url2.searchParams.set("sort", "window_start.desc");
        const raw2 = await getJson(url2);
        const data2 = normalizeFutureBars(symbol, contract, raw2, outputsize);
        if (data2.length < 2) throw new Error("Massive returned insufficient futures bars for " + symbol);
        return {
          source: SOURCE12,
          category: "market-bars",
          retrievedAt: now().toISOString(),
          data: data2,
          raw: raw2
        };
      }
      const end = now();
      const start = minusDays(end, 4);
      const url = new URL(
        baseUrl + "/v2/aggs/ticker/" + encodeURIComponent(symbol) + "/range/5/minute/" + ymd(start) + "/" + ymd(end)
      );
      url.searchParams.set("adjusted", "true");
      url.searchParams.set("sort", "desc");
      url.searchParams.set("limit", String(outputsize));
      const raw = await getJson(url);
      const data = normalizeStockBars(symbol, raw, outputsize);
      if (data.length < 2) throw new Error("Massive returned insufficient stock bars for " + symbol);
      return {
        source: SOURCE12,
        category: "market-bars",
        retrievedAt: now().toISOString(),
        data,
        raw
      };
    }
  };
}

// src/api/scan.ts
var DEFAULT_STOCKS = [
  "SPY",
  "QQQ",
  "NVDA",
  "TSLA",
  "AMD",
  "AAPL",
  "AMZN",
  "META",
  "MSFT",
  "PLTR"
];
var DEFAULT_FUTURES = ["ES", "NQ", "YM", "RTY"];
function json2(body, status) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store"
    }
  });
}
function csv(value2, fallback) {
  const input = value2 == null || !value2.trim() ? fallback : value2.split(",");
  const seen = /* @__PURE__ */ new Set();
  const result = [];
  for (const raw of input) {
    const symbol = raw.trim().toUpperCase();
    if (!symbol || seen.has(symbol)) continue;
    if (!/^[A-Z0-9.=_-]{1,15}$/.test(symbol)) continue;
    seen.add(symbol);
    result.push(symbol);
  }
  return result;
}
function createScanHandler(env, options = {}) {
  const runtime = createProviderRuntime(env, options);
  const now = options.now ?? (() => /* @__PURE__ */ new Date());
  const massiveKeys = Object.entries(env).filter(([name, value2]) => /^MASSIVE_API_KEY(?:_\d+)?$/.test(name) && Boolean(value2?.trim())).sort(([a], [b]) => {
    if (a === "MASSIVE_API_KEY") return -1;
    if (b === "MASSIVE_API_KEY") return 1;
    const ai = Number(a.match(/_(\d+)$/)?.[1] ?? 0);
    const bi = Number(b.match(/_(\d+)$/)?.[1] ?? 0);
    return ai - bi;
  }).map(([, value2]) => value2.trim());
  const massiveScanner = massiveKeys.length ? createMassiveScannerClient({
    apiKeys: massiveKeys,
    fetchImpl: options.fetchImpl,
    now
  }) : null;
  return async (request) => {
    if (request.method.toUpperCase() !== "GET") {
      return json2({ error: "method not allowed" }, 405);
    }
    const twelveData = runtime.clients.twelveData;
    const yahooChart = createYahooChartClient({
      fetchImpl: options.fetchImpl,
      now
    });
    const fallbackBarsClient = {
      async getTimeSeries(symbol, query) {
        const failures = [];
        if (twelveData) {
          try {
            return await twelveData.getTimeSeries(symbol, {
              interval: query?.interval === "5m" ? "5min" : query?.interval,
              outputsize: query?.outputsize
            });
          } catch (error) {
            failures.push("Twelve Data: " + (error instanceof Error ? error.message : String(error)));
          }
        }
        try {
          return await yahooChart.getTimeSeries(symbol, query);
        } catch (error) {
          failures.push("Yahoo Finance: " + (error instanceof Error ? error.message : String(error)));
          throw new Error(failures.join(" | "));
        }
      }
    };
    const barsClient = {
      async getTimeSeries(symbol, query) {
        const failures = [];
        if (massiveScanner) {
          try {
            return await massiveScanner.getTimeSeries(symbol, query);
          } catch (error) {
            failures.push("Massive: " + (error instanceof Error ? error.message : String(error)));
          }
        }
        try {
          return await fallbackBarsClient.getTimeSeries(symbol, query);
        } catch (error) {
          failures.push(error instanceof Error ? error.message : String(error));
          throw new Error(failures.join(" | "));
        }
      }
    };
    const sourceName = massiveScanner ? "Massive primary; Twelve Data/Yahoo fallback" : twelveData ? "Twelve Data primary; Yahoo fallback" : "Yahoo Finance chart (unofficial)";
    const url = new URL(request.url);
    const scope = (url.searchParams.get("scope") || "all").trim().toLowerCase();
    if (!["all", "stocks", "futures"].includes(scope)) {
      return json2({ error: "scope must be all, stocks, or futures" }, 400);
    }
    const configuredStocks = csv(env.OPTIONGUARD_SCAN_STOCKS, DEFAULT_STOCKS);
    const configuredFutures = csv(env.OPTIONGUARD_SCAN_FUTURES, DEFAULT_FUTURES);
    const stocks = scope === "futures" ? [] : csv(url.searchParams.get("stocks"), configuredStocks).slice(0, 16);
    const futures = scope === "stocks" ? [] : csv(url.searchParams.get("futures"), configuredFutures).slice(0, massiveScanner ? 4 : 10);
    if (stocks.length + futures.length === 0) {
      return json2({ error: "scanner universe is empty" }, 400);
    }
    if (stocks.length + futures.length > 24) {
      return json2({ error: "scanner supports at most 24 symbols per request" }, 400);
    }
    try {
      const stockItems = [];
      const stockFailures = [];
      let usedMassiveStockBulk = false;
      if (stocks.length > 0) {
        if (massiveScanner) {
          try {
            const envelope = await massiveScanner.getGroupedStockDaily(stocks);
            const scored = scanDailyStocks(envelope.data);
            stockItems.push(...scored);
            usedMassiveStockBulk = true;
            const seen = new Set(scored.map((item) => item.symbol));
            for (const symbol of stocks) {
              if (!seen.has(symbol)) {
                stockFailures.push({
                  symbol,
                  assetType: "stock",
                  message: "Massive grouped daily response did not include this symbol."
                });
              }
            }
          } catch (error) {
            const fallback = await scanMarket({
              stocks,
              futures: [],
              barsClient: fallbackBarsClient,
              sourceName: twelveData ? "Twelve Data primary; Yahoo fallback" : "Yahoo Finance chart (unofficial)",
              now
            });
            stockItems.push(...fallback.items);
            stockFailures.push(...fallback.failures);
          }
        } else {
          const fallback = await scanMarket({
            stocks,
            futures: [],
            barsClient: fallbackBarsClient,
            sourceName,
            now
          });
          stockItems.push(...fallback.items);
          stockFailures.push(...fallback.failures);
        }
      }
      const futureResult = futures.length > 0 ? await scanMarket({
        stocks: [],
        futures,
        barsClient,
        sourceName,
        now
      }) : null;
      const items = [
        ...stockItems,
        ...futureResult?.items ?? []
      ].sort((a, b) => b.strength - a.strength || a.symbol.localeCompare(b.symbol));
      const failures = [
        ...stockFailures,
        ...futureResult?.failures ?? []
      ];
      const result = {
        generatedAt: now().toISOString(),
        source: massiveScanner ? "Massive latest-available data with fallback providers" : sourceName,
        interval: stocks.length > 0 && futures.length > 0 ? "mixed" : usedMassiveStockBulk ? "session" : "5min",
        methodology: usedMassiveStockBulk ? "Stocks use Massive's latest available completed session and are scored from session open/close, VWAP, range position and daily move. " + (futures.length ? "Futures use 5-minute aggregate bars at the recency included by the connected plan. " : "") + "Scores are directional strength indexes, not probabilities or trade instructions." : futureResult?.methodology ?? "No scanner methodology was available.",
        items,
        bullish: items.filter((item) => item.direction === "bullish"),
        bearish: items.filter((item) => item.direction === "bearish"),
        neutral: items.filter((item) => item.direction === "neutral"),
        failures
      };
      const providerStatus = [
        {
          id: "massive",
          name: "Massive",
          configured: Boolean(massiveScanner),
          missing: massiveScanner ? [] : ["MASSIVE_API_KEY"],
          access: "scanner-primary",
          detail: massiveScanner ? massiveKeys.length + " key" + (massiveKeys.length === 1 ? "" : "s") + " configured \xB7 account limits are shared" : "Not configured"
        },
        ...runtime.status,
        {
          id: "yahooChart",
          name: "Yahoo Finance chart",
          configured: true,
          missing: [],
          access: "free-keyless",
          detail: "Automatic market-data fallback"
        }
      ];
      return json2({
        request: { scope, stocks, futures },
        providerStatus,
        result
      }, 200);
    } catch (error) {
      return json2({
        error: error instanceof Error ? error.message : "market scan failed"
      }, 500);
    }
  };
}

// src/providers/government-feeds.ts
var FEEDS = [
  {
    source: "Federal Reserve",
    url: "https://www.federalreserve.gov/feeds/press_all.xml",
    kind: "rss"
  },
  {
    source: "SEC",
    url: "https://www.sec.gov/news/pressreleases.rss",
    kind: "rss"
  },
  {
    source: "U.S. Treasury",
    url: "https://home.treasury.gov/news/press-releases",
    kind: "treasury"
  }
];
function decode(value2) {
  return value2.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}
function iso4(value2) {
  const parsed = Date.parse(decode(value2));
  return Number.isFinite(parsed) ? new Date(parsed).toISOString() : null;
}
function tag(item, name) {
  const pattern = new RegExp("<" + name + "(?:\\s[^>]*)?>([\\s\\S]*?)<\\/" + name + ">", "i");
  return pattern.exec(item)?.[1]?.trim() ?? "";
}
function parseRss(source, xml) {
  const entries = xml.match(/<item\b[\s\S]*?<\/item>/gi) ?? [];
  return entries.map((item) => {
    const title = decode(tag(item, "title"));
    const url = decode(tag(item, "link"));
    if (!title || !url) return null;
    return {
      source,
      title,
      url,
      publishedAt: iso4(tag(item, "pubDate") || tag(item, "date")),
      summary: decode(tag(item, "description")) || null
    };
  }).filter((item) => item != null);
}
function parseTreasury(html) {
  const items = [];
  const linkPattern = /<a\b[^>]*href=["']([^"']*\/news\/press-releases\/[^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  let match;
  while ((match = linkPattern.exec(html)) && items.length < 25) {
    const relative = match[1] ?? "";
    const title = decode(match[2] ?? "");
    if (!relative || !title || items.some((item) => item.url.endsWith(relative))) continue;
    const context = html.slice(Math.max(0, match.index - 800), match.index + 200);
    const timeMatch = /<time\b[^>]*datetime=["']([^"']+)["'][^>]*>/i.exec(context);
    items.push({
      source: "U.S. Treasury",
      title,
      url: new URL(relative, "https://home.treasury.gov").toString(),
      publishedAt: timeMatch ? iso4(timeMatch[1] ?? "") : null,
      summary: null
    });
  }
  return items;
}
function createGovernmentFeedsClient(options = {}) {
  const rawFetch = options.fetchImpl ?? fetch;
  const fetchImpl = (input, init) => Reflect.apply(rawFetch, globalThis, [input, init]);
  return {
    async getAnnouncements() {
      const settled = await Promise.all(FEEDS.map(async (feed) => {
        try {
          const response = await fetchImpl(feed.url, {
            method: "GET",
            headers: {
              Accept: feed.kind === "rss" ? "application/rss+xml, application/xml, text/xml, */*" : "text/html, */*",
              "User-Agent": "OptionGuard/1.0"
            }
          });
          if (!response.ok) {
            throw new Error("HTTP " + response.status + " " + response.statusText);
          }
          const body = await response.text();
          const items2 = feed.kind === "rss" ? parseRss(feed.source, body) : parseTreasury(body);
          return {
            source: feed.source,
            items: items2,
            error: null
          };
        } catch (error) {
          return {
            source: feed.source,
            items: [],
            error: error instanceof Error ? error.message : String(error)
          };
        }
      }));
      const items = settled.flatMap((feed) => feed.items).sort(
        (a, b) => (b.publishedAt ? Date.parse(b.publishedAt) : 0) - (a.publishedAt ? Date.parse(a.publishedAt) : 0)
      ).slice(0, 40);
      return { items, feeds: settled };
    }
  };
}

// src/api/pulse.ts
var GOV_TOPICS = [
  {
    topic: "monetary-policy",
    pattern: /\b(federal reserve|fomc|monetary|interest rate|interest rates|rate decision|inflation|liquidity)\b/i,
    assets: ["SPY", "QQQ", "TLT", "IWM", "KRE"]
  },
  {
    topic: "trade-sanctions",
    pattern: /\b(tariff|tariffs|sanction|sanctions|ofac|trade|export control|import restriction)\b/i,
    assets: ["SPY", "QQQ", "XLE", "USO", "GLD"]
  },
  {
    topic: "market-regulation",
    pattern: /\b(sec|securities|market structure|exchange|broker|clearing|listing|investor|capital market)\b/i,
    assets: ["SPY", "QQQ", "XLF", "COIN"]
  },
  {
    topic: "banking-liquidity",
    pattern: /\b(bank|banking|capital requirement|liquidity|credit|lending|treasury market)\b/i,
    assets: ["XLF", "KRE", "TLT", "SPY"]
  },
  {
    topic: "crypto-regulation",
    pattern: /\b(crypto|bitcoin|ethereum|digital asset|stablecoin)\b/i,
    assets: ["BTC", "ETH", "COIN", "MSTR"]
  },
  {
    topic: "energy-policy",
    pattern: /\b(oil|crude|energy|petroleum|natural gas|drilling)\b/i,
    assets: ["XLE", "USO", "XOM", "CVX"]
  }
];
function json3(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store"
    }
  });
}
function slug(value2) {
  return value2.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}
function addNode(nodes, node) {
  if (!nodes.has(node.id)) nodes.set(node.id, node);
}
function governmentLinks(items) {
  const nodes = /* @__PURE__ */ new Map();
  const edges = [];
  const events = items.map((item, index) => {
    const haystack = item.title + " " + (item.summary ?? "");
    const matched = GOV_TOPICS.filter((rule) => rule.pattern.test(haystack));
    const topics = [...new Set(matched.map((rule) => rule.topic))];
    const affectedAssets = [...new Set(matched.flatMap((rule) => rule.assets))];
    const sourceId = "gov-source:" + slug(item.source);
    const eventId = "gov-event:" + index + ":" + slug(item.title).slice(0, 42);
    addNode(nodes, { id: sourceId, label: item.source, type: "source", group: "government" });
    addNode(nodes, { id: eventId, label: item.title, type: "event", group: "government" });
    edges.push({ source: sourceId, target: eventId, kind: "published" });
    for (const topic of topics) {
      const topicId = "gov-topic:" + topic;
      addNode(nodes, { id: topicId, label: topic, type: "topic", group: "government" });
      edges.push({ source: eventId, target: topicId, kind: "topic" });
      for (const asset of affectedAssets) {
        const assetId = "gov-asset:" + asset;
        addNode(nodes, { id: assetId, label: asset, type: "asset", group: "government" });
        edges.push({ source: topicId, target: assetId, kind: "asset" });
      }
    }
    return { ...item, topics, affectedAssets };
  });
  return { events, nodes: [...nodes.values()], edges };
}
function socialNetwork(analysis) {
  const nodes = /* @__PURE__ */ new Map();
  const edges = [];
  analysis.events.slice(0, 20).forEach((event, index) => {
    const sourceLabel = event.authorHandle ? "@" + event.authorHandle : event.source;
    const sourceId = "social-source:" + slug(sourceLabel);
    const eventId = "social-event:" + index + ":" + slug(event.rawText).slice(0, 42);
    addNode(nodes, { id: sourceId, label: sourceLabel, type: "source", group: "social" });
    addNode(nodes, {
      id: eventId,
      label: event.rawText.length > 72 ? event.rawText.slice(0, 69) + "\u2026" : event.rawText,
      type: "event",
      group: "social"
    });
    edges.push({ source: sourceId, target: eventId, kind: "published" });
    for (const topic of event.topics) {
      const topicId = "social-topic:" + topic;
      addNode(nodes, { id: topicId, label: topic, type: "topic", group: "social" });
      edges.push({ source: eventId, target: topicId, kind: "topic" });
      const assets = event.affectedAssets;
      for (const asset of assets) {
        const assetId = "social-asset:" + asset;
        addNode(nodes, { id: assetId, label: asset, type: "asset", group: "social" });
        edges.push({ source: topicId, target: assetId, kind: "asset" });
      }
    }
  });
  return { nodes: [...nodes.values()], edges };
}
function createPulseHandler(env, options = {}) {
  const now = options.now ?? (() => /* @__PURE__ */ new Date());
  const runtime = createProviderRuntime(env, options);
  const government = createGovernmentFeedsClient({
    fetchImpl: options.fetchImpl,
    now
  });
  return async (request) => {
    if (request.method.toUpperCase() !== "GET") {
      return json3({ error: "method not allowed" }, 405);
    }
    const failures = [];
    let socialEnvelope = null;
    if (runtime.clients.truthSocial) {
      try {
        socialEnvelope = await runtime.clients.truthSocial.getPublicPosts(
          "realDonaldTrump",
          20
        );
      } catch (error) {
        failures.push({
          source: "Truth Social",
          message: error instanceof Error ? error.message : String(error)
        });
      }
    }
    const socialEvidence = socialEnvelope ? [socialEnvelope] : [];
    const socialAnalysis = deriveSocialCatalysts(
      socialEvidence,
      "__DASHBOARD__",
      now()
    );
    const socialGraph = socialNetwork(socialAnalysis);
    const gov = await government.getAnnouncements();
    for (const feed of gov.feeds) {
      if (feed.error) {
        failures.push({ source: feed.source, message: feed.error });
      }
    }
    const govLinks = governmentLinks(gov.items);
    return json3({
      generatedAt: now().toISOString(),
      social: {
        posts: socialEnvelope?.data ?? [],
        events: socialAnalysis.events,
        highestSeverity: socialAnalysis.highestSeverity
      },
      government: {
        items: govLinks.events,
        feeds: gov.feeds.map((feed) => ({
          source: feed.source,
          ok: feed.error == null,
          count: feed.items.length,
          error: feed.error
        }))
      },
      network: {
        nodes: [...socialGraph.nodes, ...govLinks.nodes],
        edges: [...socialGraph.edges, ...govLinks.edges]
      },
      failures
    });
  };
}

// src/providers/extended-wall.ts
function envValue(env, key) {
  const candidate = env[key]?.trim();
  return candidate || void 0;
}
function firstEnv(env, keys) {
  for (const key of keys) {
    const candidate = envValue(env, key);
    if (candidate) return candidate;
  }
  return void 0;
}
function numberValue(value2) {
  if (typeof value2 === "number" && Number.isFinite(value2)) return value2;
  if (typeof value2 === "string" && value2.trim()) {
    const parsed = Number(value2.replaceAll(",", ""));
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}
function textValue(value2) {
  return typeof value2 === "string" && value2.trim() ? value2.trim() : null;
}
function objectValue(value2) {
  return value2 != null && typeof value2 === "object" && !Array.isArray(value2) ? value2 : null;
}
async function jsonRequest(source, fetchImpl, input, init) {
  const response = await fetchImpl(input, init);
  const text2 = await response.text();
  let body = null;
  if (text2) {
    try {
      body = JSON.parse(text2);
    } catch {
      body = text2;
    }
  }
  if (!response.ok) {
    const record4 = objectValue(body);
    const problem = objectValue(record4?.error);
    const detail = (textValue(problem?.message) ?? textValue(problem?.detail) ?? textValue(record4?.message) ?? textValue(record4?.error) ?? textValue(record4?.detail) ?? (typeof body === "string" ? body.slice(0, 180) : null) ?? response.statusText)?.slice(0, 180);
    throw new Error(source + " HTTP " + response.status + (detail ? ": " + detail : ""));
  }
  return body;
}
function latestSeriesPoint(series) {
  const row = objectValue(series);
  const data = Array.isArray(row?.data) ? row.data : [];
  return data.map(objectValue).find(Boolean) ?? null;
}
async function alpaca(key, fetchImpl, _now, env) {
  const secret = firstEnv(env, ["ALPACA_API_SECRET", "ALPACA_SECRET_KEY"]);
  if (!secret) throw new Error("ALPACA_API_SECRET is not configured");
  const url = new URL("https://data.alpaca.markets/v2/stocks/quotes/latest");
  url.searchParams.set("symbols", "SPY,QQQ,DIA,IWM,NVDA,AAPL,MSFT");
  url.searchParams.set("feed", "iex");
  const raw = objectValue(await jsonRequest("Alpaca", fetchImpl, url, {
    headers: {
      Accept: "application/json",
      "APCA-API-KEY-ID": key,
      "APCA-API-SECRET-KEY": secret
    }
  }));
  const quotes = objectValue(raw?.quotes) ?? {};
  return Object.entries(quotes).flatMap(([symbol, value2]) => {
    const quote = objectValue(value2);
    if (!quote) return [];
    const bid = numberValue(quote.bp);
    const ask = numberValue(quote.ap);
    const price = bid != null && ask != null ? (bid + ask) / 2 : ask ?? bid;
    const item = {
      source: "Alpaca IEX",
      kind: "market",
      label: symbol + " top of book",
      symbol,
      value: price,
      unit: "USD",
      detail: bid != null && ask != null ? "Bid " + bid + " \xB7 Ask " + ask : null,
      publishedAt: textValue(quote.t)
    };
    return [item];
  });
}
async function coinMarketCap(key, fetchImpl) {
  const url = new URL("https://pro-api.coinmarketcap.com/v3/cryptocurrency/quotes/latest");
  url.searchParams.set("id", "1,1027,5426");
  url.searchParams.set("convert", "USD");
  const raw = objectValue(await jsonRequest("CoinMarketCap", fetchImpl, url, {
    headers: { Accept: "application/json", "X-CMC_PRO_API_KEY": key }
  }));
  const rows3 = Array.isArray(raw?.data) ? raw.data : [];
  const items = rows3.map(objectValue).filter(Boolean).flatMap((row) => {
    if (numberValue(row?.is_active) === 0) return [];
    const symbol = textValue(row?.symbol);
    const quotes = Array.isArray(row?.quote) ? row.quote : [];
    const usd = quotes.map(objectValue).find((quote) => textValue(quote?.symbol) === "USD") ?? null;
    const price = numberValue(usd?.price);
    if (!symbol || price == null) return [];
    const item = {
      source: "CoinMarketCap",
      kind: "crypto",
      label: textValue(row?.name) ?? symbol,
      symbol,
      value: price,
      unit: "USD",
      changePct: numberValue(usd?.percent_change_24h),
      publishedAt: textValue(usd?.last_updated) ?? textValue(row?.last_updated)
    };
    return [item];
  });
  if (items.length === 0) throw new Error("CoinMarketCap returned no usable USD quotes");
  return items;
}
async function fmp(key, fetchImpl) {
  const url = new URL("https://financialmodelingprep.com/stable/quote");
  url.searchParams.set("symbol", "SPY");
  url.searchParams.set("apikey", key);
  const raw = await jsonRequest("FMP", fetchImpl, url);
  const rows3 = Array.isArray(raw) ? raw : [];
  const items = rows3.map(objectValue).filter(Boolean).flatMap((row) => {
    const symbol = textValue(row?.symbol);
    const price = numberValue(row?.price);
    if (!symbol || price == null) return [];
    const timestamp2 = numberValue(row?.timestamp);
    const item = {
      source: "Financial Modeling Prep",
      kind: "market",
      label: textValue(row?.name) ?? symbol,
      symbol,
      value: price,
      unit: "USD",
      changePct: numberValue(row?.changePercentage),
      detail: textValue(row?.exchange),
      publishedAt: timestamp2 != null ? new Date(timestamp2 * 1e3).toISOString() : null
    };
    return [item];
  });
  if (items.length === 0) throw new Error("FMP returned no usable quote");
  return items;
}
async function gnews(key, fetchImpl) {
  const url = new URL("https://gnews.io/api/v4/search");
  url.searchParams.set("q", "(stock market OR Federal Reserve OR tariffs OR earnings)");
  url.searchParams.set("lang", "en");
  url.searchParams.set("max", "10");
  url.searchParams.set("apikey", key);
  const raw = objectValue(await jsonRequest("GNews", fetchImpl, url));
  const rows3 = Array.isArray(raw?.articles) ? raw.articles : [];
  return rows3.map(objectValue).filter(Boolean).map((row) => ({
    source: "GNews",
    kind: "news",
    label: textValue(row?.title) ?? "Market headline",
    detail: textValue(row?.description),
    publishedAt: textValue(row?.publishedAt),
    url: textValue(row?.url)
  }));
}
async function newsData(key, fetchImpl) {
  const url = new URL("https://newsdata.io/api/2/news");
  url.searchParams.set("apikey", key);
  url.searchParams.set("q", "stock market OR Federal Reserve OR tariffs OR earnings");
  url.searchParams.set("language", "en");
  url.searchParams.set("size", "10");
  const raw = objectValue(await jsonRequest("NewsData.io", fetchImpl, url));
  const rows3 = Array.isArray(raw?.results) ? raw.results : [];
  return rows3.map(objectValue).filter(Boolean).map((row) => ({
    source: "NewsData.io",
    kind: "news",
    label: textValue(row?.title) ?? "Market headline",
    detail: textValue(row?.description),
    publishedAt: textValue(row?.pubDate) ?? textValue(row?.pubdate),
    url: textValue(row?.link)
  }));
}
async function tiingo(key, fetchImpl, now) {
  const url = new URL("https://api.tiingo.com/tiingo/daily/SPY/prices");
  const start = new Date(now.getTime() - 12 * 24 * 60 * 60 * 1e3).toISOString().slice(0, 10);
  url.searchParams.set("startDate", start);
  const raw = await jsonRequest("Tiingo", fetchImpl, url, {
    headers: { Accept: "application/json", Authorization: "Token " + key }
  });
  const rows3 = Array.isArray(raw) ? raw.map(objectValue).filter(Boolean) : [];
  const ordered = rows3.filter((row) => textValue(row?.date) && numberValue(row?.close) != null).sort((a, b) => Date.parse(textValue(a?.date) ?? "") - Date.parse(textValue(b?.date) ?? ""));
  const last = ordered.at(-1);
  const previous = ordered.at(-2);
  const close = numberValue(last?.close);
  const previousClose = numberValue(previous?.close);
  if (close == null || !last) throw new Error("Tiingo returned no usable end-of-day prices; check account access");
  const changePct = previousClose != null && previousClose !== 0 ? (close - previousClose) / previousClose * 100 : null;
  return [{
    source: "Tiingo",
    kind: "market",
    symbol: "SPY",
    label: "SPY end-of-day close",
    value: close,
    unit: "USD",
    changePct,
    detail: "Tiingo end-of-day (not a live quote)",
    publishedAt: textValue(last?.date)
  }];
}
async function bls(key, fetchImpl, now) {
  const endYear = now.getUTCFullYear();
  const raw = objectValue(await jsonRequest(
    "BLS",
    fetchImpl,
    "https://api.bls.gov/publicAPI/v2/timeseries/data/",
    {
      method: "POST",
      headers: { Accept: "application/json", "Content-Type": "application/json" },
      body: JSON.stringify({
        seriesid: ["CUUR0000SA0", "LNS14000000", "CES0000000001"],
        startyear: String(endYear - 1),
        endyear: String(endYear),
        registrationkey: key
      })
    }
  ));
  if (raw?.status === "REQUEST_FAILED") {
    const problems = Array.isArray(raw.message) ? raw.message.filter((value2) => typeof value2 === "string").join("; ") : "request rejected";
    throw new Error("BLS: " + problems.slice(0, 160));
  }
  const results2 = objectValue(raw?.Results);
  const series = Array.isArray(results2?.series) ? results2.series : [];
  const labels = {
    CUUR0000SA0: { label: "Consumer Price Index", unit: "index" },
    LNS14000000: { label: "Unemployment Rate", unit: "%" },
    CES0000000001: { label: "Nonfarm Payroll Employment", unit: "thousands" }
  };
  return series.map(objectValue).filter(Boolean).flatMap((row) => {
    const id = textValue(row?.seriesID);
    const point = latestSeriesPoint(row);
    if (!id || !point) return [];
    const meta = labels[id] ?? { label: id, unit: "" };
    const item = {
      source: "U.S. Bureau of Labor Statistics",
      kind: "macro",
      label: meta.label,
      value: numberValue(point.value),
      unit: meta.unit,
      detail: [textValue(point.periodName), textValue(point.year)].filter(Boolean).join(" ")
    };
    return [item];
  });
}
var blsCache = /* @__PURE__ */ new WeakMap();
async function fredBlsFallback(key, fetchImpl, now) {
  const client = createFredClient({ apiKey: key, fetchImpl, now: () => now });
  const series = [
    { id: "UNRATE", label: "Unemployment Rate (seasonally adjusted)", unit: "%" },
    { id: "CPIAUCSL", label: "Consumer Price Index (seasonally adjusted)", unit: "index 1982-84=100" },
    { id: "PAYEMS", label: "Nonfarm Payroll Employment (seasonally adjusted)", unit: "thousands" }
  ];
  const rows3 = await Promise.all(series.map(async (spec) => {
    const envelope = await client.getObservations(spec.id, { sortOrder: "desc", limit: 6 });
    const latest = envelope.data.filter((row) => row.value != null && Number.isFinite(Date.parse(row.date))).sort((a, b) => Date.parse(b.date) - Date.parse(a.date))[0];
    if (!latest || latest.value == null) throw new Error("FRED: no usable " + spec.id + " observations");
    return {
      source: "FRED (BLS series)",
      kind: "macro",
      label: spec.label,
      symbol: spec.id,
      value: latest.value,
      unit: spec.unit,
      detail: "BLS observation " + latest.date + " \xB7 served by FRED after BLS API rate limit",
      publishedAt: latest.date + "T00:00:00.000Z",
      metadata: { fallbackFrom: "BLS", seriesId: spec.id }
    };
  }));
  return rows3;
}
async function blsCautious(key, fetchImpl, now, env) {
  let byKey = blsCache.get(fetchImpl);
  if (!byKey) {
    byKey = /* @__PURE__ */ new Map();
    blsCache.set(fetchImpl, byKey);
  }
  let state = byKey.get(key);
  if (!state) {
    state = { until: 0, retryAfter: 0, items: [] };
    byKey.set(key, state);
  }
  if (state.until > now.getTime()) return state.items;
  if (state.pending) return state.pending;
  if (state.retryAfter > now.getTime()) {
    throw new Error("BLS HTTP 429; temporarily paused requests after provider rate limit");
  }
  const local = state;
  const pending = (async () => {
    let items;
    try {
      items = await bls(key, fetchImpl, now);
    } catch (error) {
      if (!(error instanceof Error) || !/\b429\b/.test(error.message)) throw error;
      local.retryAfter = now.getTime() + 10 * 60 * 1e3;
      const fredKey = firstEnv(env, ["FRED_API_KEY"]);
      if (!fredKey) throw error;
      try {
        items = await fredBlsFallback(fredKey, fetchImpl, now);
      } catch (fredError) {
        const status = fredError instanceof ProviderHttpError ? fredError.status : Number(/HTTP\s+(\d+)/.exec(fredError instanceof Error ? fredError.message : "")?.[1] ?? NaN);
        const code = Number.isFinite(status) ? "FRED HTTP " + status : "FRED unavailable";
        const safeReason = (fredError instanceof Error ? fredError.message : "request failed").replaceAll(fredKey, "[redacted]").replaceAll(encodeURIComponent(fredKey), "[redacted]").slice(0, 140);
        throw new Error((error instanceof Error ? error.message : "BLS HTTP 429") + "; " + code + " fallback unavailable: " + safeReason);
      }
    }
    if (items.length === 0) throw new Error("BLS/FRED returned no usable series");
    local.items = items;
    local.until = now.getTime() + 2 * 60 * 60 * 1e3;
    return items;
  })().finally(() => {
    local.pending = void 0;
  });
  local.pending = pending;
  return pending;
}
async function bea(key, fetchImpl, now) {
  const url = new URL("https://apps.bea.gov/api/data/");
  url.searchParams.set("UserID", key);
  url.searchParams.set("method", "GetData");
  url.searchParams.set("datasetname", "NIPA");
  url.searchParams.set("TableName", "T10101");
  url.searchParams.set("Frequency", "Q");
  url.searchParams.set("Year", String(now.getUTCFullYear()));
  url.searchParams.set("ResultFormat", "JSON");
  const raw = objectValue(await jsonRequest("BEA", fetchImpl, url));
  const beaApi = objectValue(raw?.BEAAPI);
  const results2 = objectValue(beaApi?.Results);
  const data = Array.isArray(results2?.Data) ? results2.Data : [];
  const rows3 = data.map(objectValue).filter(Boolean);
  const preferred = rows3.find((row) => textValue(row?.LineNumber) === "1") ?? rows3[0];
  if (!preferred) return [];
  return [{
    source: "U.S. Bureau of Economic Analysis",
    kind: "macro",
    label: textValue(preferred?.LineDescription) ?? "Gross Domestic Product",
    value: numberValue(preferred?.DataValue),
    unit: textValue(preferred?.UNIT_MULT) === "6" ? "millions USD" : null,
    detail: [textValue(preferred?.TimePeriod), textValue(preferred?.CL_UNIT)].filter(Boolean).join(" \xB7 ")
  }];
}
async function census(key, fetchImpl, now) {
  const url = new URL("https://api.census.gov/data/timeseries/eits/resconst");
  url.searchParams.set("get", "cell_value,data_type_code,time_slot_id,category_code,seasonally_adj");
  url.searchParams.set("time", "from " + now.getUTCFullYear());
  url.searchParams.set("key", key);
  const raw = await jsonRequest("Census", fetchImpl, url);
  if (!Array.isArray(raw) || raw.length < 2 || !Array.isArray(raw[0])) return [];
  const headers = raw[0];
  const valueIndex = headers.findIndex((value2) => value2 === "cell_value");
  const typeIndex = headers.findIndex((value2) => value2 === "data_type_code");
  const timeIndex = headers.findIndex((value2) => value2 === "time");
  return raw.slice(1, 7).filter(Array.isArray).map((row) => {
    const array = row;
    return {
      source: "U.S. Census Bureau",
      kind: "macro",
      label: "Residential construction " + String(array[typeIndex] ?? "indicator"),
      value: numberValue(array[valueIndex]),
      unit: null,
      detail: String(array[timeIndex] ?? "")
    };
  });
}
async function eia(key, fetchImpl) {
  const url = new URL("https://api.eia.gov/v2/seriesid/PET.RWTC.D");
  url.searchParams.set("api_key", key);
  const raw = objectValue(await jsonRequest("EIA", fetchImpl, url));
  const response = objectValue(raw?.response);
  const data = Array.isArray(response?.data) ? response.data : [];
  const row = data.map(objectValue).filter(Boolean)[0];
  if (!row) return [];
  return [{
    source: "U.S. Energy Information Administration",
    kind: "commodity",
    label: "WTI crude oil spot",
    symbol: "WTI",
    value: numberValue(row.value) ?? numberValue(row.price),
    unit: "USD/bbl",
    detail: textValue(row.period)
  }];
}
async function congress(key, fetchImpl, now) {
  const cutoff = now.getTime() - 14 * 24 * 60 * 60 * 1e3;
  const url = new URL("https://api.congress.gov/v3/bill");
  url.searchParams.set("format", "json");
  url.searchParams.set("limit", "30");
  url.searchParams.set("fromDateTime", new Date(cutoff).toISOString().replace(/\.\d{3}Z$/, "Z"));
  url.searchParams.set("api_key", key);
  const raw = objectValue(await jsonRequest("Congress.gov", fetchImpl, url));
  const rows3 = Array.isArray(raw?.bills) ? raw.bills : [];
  const marketRelated = /\b(financial|market|trading|investor|investment|securit(?:y|ies)|stock|bank(?:s|ing)?|inflation|monetary|federal reserve|interest rate|tariff|trade|tax(?:es|ation)?|fiscal|budget|energy|oil|natural gas|crypto|digital asset|semiconductor|housing|employment|labor|treasury)\b/i;
  return rows3.map(objectValue).filter(Boolean).filter((row) => {
    const action = objectValue(row?.latestAction);
    const timestamp2 = Date.parse(textValue(action?.actionDate) ?? "");
    const description = [textValue(row?.title), textValue(action?.text)].filter(Boolean).join(" ");
    return Number.isFinite(timestamp2) && timestamp2 >= cutoff && timestamp2 <= now.getTime() + 24 * 60 * 60 * 1e3 && marketRelated.test(description);
  }).map((row) => ({
    source: "Congress.gov",
    kind: "government",
    label: textValue(row?.title) ?? "Congressional bill",
    detail: [
      textValue(row?.type),
      numberValue(row?.number)?.toString() ?? null,
      textValue(objectValue(row?.latestAction)?.text)
    ].filter(Boolean).join(" \xB7 "),
    publishedAt: textValue(objectValue(row?.latestAction)?.actionDate),
    url: textValue(row?.url)
  }));
}
async function openFda(key, fetchImpl) {
  const url = new URL("https://api.fda.gov/drug/enforcement.json");
  url.searchParams.set("api_key", key);
  url.searchParams.set("limit", "10");
  url.searchParams.set("sort", "report_date:desc");
  const raw = objectValue(await jsonRequest("openFDA", fetchImpl, url));
  const rows3 = Array.isArray(raw?.results) ? raw.results : [];
  return rows3.map(objectValue).filter(Boolean).map((row) => ({
    source: "openFDA",
    kind: "regulatory",
    label: textValue(row?.product_description) ?? "FDA drug enforcement event",
    detail: textValue(row?.reason_for_recall),
    publishedAt: textValue(row?.report_date),
    metadata: {
      classification: textValue(row?.classification),
      status: textValue(row?.status),
      recallingFirm: textValue(row?.recalling_firm)
    }
  }));
}
async function alphaVantage(key, fetchImpl) {
  const url = new URL("https://www.alphavantage.co/query");
  url.searchParams.set("function", "TIME_SERIES_DAILY");
  url.searchParams.set("symbol", "SPY");
  url.searchParams.set("outputsize", "compact");
  url.searchParams.set("apikey", key);
  const raw = objectValue(await jsonRequest("Alpha Vantage", fetchImpl, url));
  const message = textValue(raw?.["Information"]) ?? textValue(raw?.["Note"]) ?? textValue(raw?.["Error Message"]);
  if (message) throw new Error("Alpha Vantage: " + message.slice(0, 190));
  const series = objectValue(raw?.["Time Series (Daily)"]);
  if (!series) throw new Error("Alpha Vantage returned no daily time series");
  const latestDate2 = Object.keys(series).sort().at(-1);
  const row = latestDate2 ? objectValue(series[latestDate2]) : null;
  const close = numberValue(row?.["4. close"]);
  if (!latestDate2 || close == null) throw new Error("Alpha Vantage returned no usable daily close");
  const dates = Object.keys(series).sort();
  const previousDate = dates.length > 1 ? dates.at(-2) : null;
  const previousRow = previousDate ? objectValue(series[previousDate]) : null;
  const previousClose = numberValue(previousRow?.["4. close"]);
  const changePct = previousClose != null && previousClose !== 0 ? (close - previousClose) / previousClose * 100 : null;
  return [{
    source: "Alpha Vantage",
    kind: "market",
    label: "SPY daily reference",
    symbol: "SPY",
    value: close,
    unit: "USD",
    changePct,
    detail: latestDate2 + " daily close",
    publishedAt: latestDate2 + "T00:00:00.000Z"
  }];
}
var alphaCache = /* @__PURE__ */ new WeakMap();
async function alphaCautious(key, fetchImpl, now) {
  let entries = alphaCache.get(fetchImpl);
  if (!entries) {
    entries = /* @__PURE__ */ new Map();
    alphaCache.set(fetchImpl, entries);
  }
  let state = entries.get(key);
  if (!state) {
    state = { until: 0, items: [], failure: null };
    entries.set(key, state);
  }
  if (state.until > now.getTime()) {
    if (state.failure) throw new Error(state.failure);
    return state.items;
  }
  if (state.pending) return state.pending;
  const local = state;
  const pending = alphaVantage(key, fetchImpl).then((items) => {
    local.items = items;
    local.failure = null;
    local.until = now.getTime() + 6 * 60 * 60 * 1e3;
    return items;
  }).catch((error) => {
    const message = error instanceof Error ? error.message : String(error);
    local.failure = message.replaceAll(key, "[redacted]");
    const dailyLimit = /rate limit|requests per day|frequency has been exceeded/i.test(message);
    const shortCooldown = 10 * 60 * 1e3;
    local.until = dailyLimit ? Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1, 0, 5) : now.getTime() + shortCooldown;
    throw error;
  }).finally(() => {
    local.pending = void 0;
  });
  local.pending = pending;
  return pending;
}
async function metals(key, fetchImpl) {
  const url = new URL("https://api.metals.dev/v1/latest");
  url.searchParams.set("api_key", key);
  url.searchParams.set("currency", "USD");
  url.searchParams.set("unit", "toz");
  const raw = objectValue(await jsonRequest("Metals.dev", fetchImpl, url));
  const metalsObject = objectValue(raw?.metals) ?? objectValue(raw?.rates) ?? {};
  const names = {
    gold: "Gold",
    silver: "Silver",
    platinum: "Platinum",
    palladium: "Palladium",
    copper: "Copper"
  };
  return Object.entries(metalsObject).flatMap(([symbol, value2]) => {
    const clean = symbol.toLowerCase();
    if (!(clean in names)) return [];
    const numeric = numberValue(value2);
    if (numeric == null) return [];
    const item = {
      source: "Metals.dev",
      kind: "commodity",
      label: names[clean],
      symbol: clean.toUpperCase(),
      value: numeric,
      unit: "USD/toz",
      publishedAt: textValue(raw?.timestamp) ?? textValue(raw?.date)
    };
    return [item];
  });
}
async function mediaStack(key, fetchImpl) {
  const url = new URL("https://api.mediastack.com/v1/news");
  url.searchParams.set("access_key", key);
  url.searchParams.set("countries", "us");
  url.searchParams.set("languages", "en");
  url.searchParams.set("categories", "business");
  url.searchParams.set("limit", "10");
  const raw = objectValue(await jsonRequest("Mediastack", fetchImpl, url));
  const problem = objectValue(raw?.error);
  if (problem) {
    const info = textValue(problem.info) ?? textValue(problem.message) ?? textValue(problem.code) ?? "provider refused request";
    throw new Error("Mediastack: " + info.slice(0, 180));
  }
  const rows3 = Array.isArray(raw?.data) ? raw.data : [];
  const items = rows3.map(objectValue).filter(Boolean).map((row) => ({
    source: "Mediastack",
    kind: "news",
    label: textValue(row?.title) ?? "Market headline",
    detail: textValue(row?.description),
    publishedAt: textValue(row?.published_at),
    url: textValue(row?.url)
  }));
  if (items.length === 0) throw new Error("Mediastack returned no usable articles");
  return items;
}
var SOURCES = [
  {
    id: "alpaca",
    name: "Alpaca IEX",
    scope: "fast",
    keys: ["ALPACA_API_KEY", "ALPACA_API_KEY_ID"],
    note: "IEX top-of-book quotes for liquid equity references.",
    run: alpaca
  },
  {
    id: "coinMarketCap",
    name: "CoinMarketCap",
    scope: "fast",
    keys: ["COINMARKETCAP_API_KEY"],
    note: "BTC, ETH and SOL market quotes.",
    run: (key, fetchImpl) => coinMarketCap(key, fetchImpl)
  },
  {
    id: "fmp",
    name: "Financial Modeling Prep",
    scope: "news",
    keys: ["FMP_API_KEY"],
    note: "Major-index snapshots, conservatively polled for the free quota.",
    run: (key, fetchImpl) => fmp(key, fetchImpl)
  },
  {
    id: "gnews",
    name: "GNews",
    scope: "news",
    keys: ["GNEWS_API_KEY"],
    note: "Independent market-news redundancy.",
    run: (key, fetchImpl) => gnews(key, fetchImpl)
  },
  {
    id: "newsData",
    name: "NewsData.io",
    scope: "news",
    keys: ["NEWSDATA_API_KEY"],
    note: "Delayed free-plan market/news redundancy.",
    run: (key, fetchImpl) => newsData(key, fetchImpl)
  },
  {
    id: "tiingo",
    name: "Tiingo",
    scope: "daily",
    keys: ["TIINGO_API_KEY"],
    note: "SPY end-of-day reference; news endpoint returned 403 for this account.",
    run: (key, fetchImpl, now) => tiingo(key, fetchImpl, now)
  },
  {
    id: "bls",
    name: "BLS",
    scope: "macro",
    keys: ["BLS_API_KEY", "BLS_API-KEY"],
    note: "CPI, unemployment and payroll reference series.",
    run: (key, fetchImpl, now, env) => blsCautious(key, fetchImpl, now, env)
  },
  {
    id: "bea",
    name: "BEA",
    scope: "macro",
    keys: ["BEA_API_KEY"],
    note: "Official NIPA/GDP data.",
    run: bea
  },
  {
    id: "census",
    name: "Census",
    scope: "macro",
    keys: ["CENSUS_API_KEY"],
    note: "Official Census economic-indicator context.",
    run: census
  },
  {
    id: "eia",
    name: "EIA",
    scope: "macro",
    keys: ["EIA_API_KEY"],
    note: "Official energy data, beginning with WTI spot.",
    run: (key, fetchImpl) => eia(key, fetchImpl)
  },
  {
    id: "congress",
    name: "Congress.gov",
    scope: "macro",
    keys: ["CONGRESS_API_KEY", "DATA_API_KEY"],
    note: "Latest federal legislation from Congress.gov.",
    run: (key, fetchImpl, now) => congress(key, fetchImpl, now)
  },
  {
    id: "openFda",
    name: "openFDA",
    scope: "macro",
    keys: ["OPENFDA_API_KEY"],
    note: "FDA drug-enforcement events for biotech/pharma catalysts.",
    run: (key, fetchImpl) => openFda(key, fetchImpl)
  },
  {
    id: "alphaVantage",
    name: "Alpha Vantage",
    scope: "daily",
    keys: ["ALPHAVANTAGE_API_KEY", "ALPHA_VANTAGE_API_KEY"],
    note: "Low-frequency SPY daily reference on the free quota.",
    run: (key, fetchImpl, now) => alphaCautious(key, fetchImpl, now)
  },
  {
    id: "metals",
    name: "Metals.dev",
    scope: "daily",
    keys: ["METALD_API_KEY", "METALS_API_KEY"],
    note: "Low-frequency precious and industrial metals snapshot.",
    run: (key, fetchImpl) => metals(key, fetchImpl)
  },
  {
    id: "mediastack",
    name: "Mediastack",
    scope: "daily",
    keys: ["MEDIASTACK_API_KEY"],
    note: "Low-frequency news redundancy for the 100-request monthly quota.",
    run: (key, fetchImpl) => mediaStack(key, fetchImpl)
  }
];
function extendedSourceStatus(env) {
  return SOURCES.map((source) => {
    const configured = Boolean(firstEnv(env, source.keys));
    return {
      id: source.id,
      name: source.name,
      scope: source.scope,
      configured,
      active: configured,
      note: source.note
    };
  });
}
async function collectExtendedWall(env, scope, options = {}) {
  const fetchImpl = options.fetchImpl ?? fetch;
  const now = (options.now ?? (() => /* @__PURE__ */ new Date()))();
  const selected = SOURCES.filter((source) => source.scope === scope);
  const items = [];
  const failures = [];
  await Promise.all(selected.map(async (source) => {
    const key = firstEnv(env, source.keys);
    if (!key) return;
    try {
      items.push(...await source.run(key, fetchImpl, now, env));
    } catch (error) {
      failures.push({
        source: source.name,
        message: error instanceof Error ? error.message.replaceAll(key, "[redacted]").replaceAll(encodeURIComponent(key), "[redacted]") : "provider request failed"
      });
    }
  }));
  return {
    generatedAt: now.toISOString(),
    scope,
    items,
    sources: extendedSourceStatus(env).filter((source) => source.scope === scope),
    failures
  };
}

// src/api/extended-wall.ts
var SCOPES = /* @__PURE__ */ new Set(["fast", "news", "macro", "daily"]);
function json4(body, status = 200, cacheControl = "no-store") {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": cacheControl
    }
  });
}
function createExtendedWallHandler(env, options = {}) {
  return async (request) => {
    if (request.method.toUpperCase() !== "GET") {
      return json4({ error: "method not allowed" }, 405);
    }
    const url = new URL(request.url);
    const rawScope = (url.searchParams.get("scope") ?? "fast").toLowerCase();
    if (!SCOPES.has(rawScope)) {
      return json4({ error: "scope must be fast, news, macro, or daily" }, 400);
    }
    const scope = rawScope;
    const result = await collectExtendedWall(env, scope, options);
    const maxAge = scope === "fast" ? 120 : scope === "news" ? 900 : scope === "macro" ? 3600 : 21600;
    return json4(result, 200, "public, max-age=" + maxAge + ", stale-while-revalidate=" + maxAge);
  };
}

// src/api/market.ts
function json5(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "public, max-age=60, stale-while-revalidate=120"
    }
  });
}
function numberOrNull7(value2) {
  const numeric = typeof value2 === "number" ? value2 : typeof value2 === "string" && value2.trim() ? Number(value2) : NaN;
  return Number.isFinite(numeric) ? numeric : null;
}
function textOrNull(value2) {
  return typeof value2 === "string" && value2.trim() ? value2.trim() : null;
}
function record3(value2) {
  return value2 != null && typeof value2 === "object" && !Array.isArray(value2) ? value2 : null;
}
function barsFrom2(value2) {
  if (!Array.isArray(value2)) return [];
  return value2.flatMap((item) => {
    const row = record3(item);
    if (!row) return [];
    const timestamp2 = textOrNull(row.timestamp);
    const open = numberOrNull7(row.open);
    const high = numberOrNull7(row.high);
    const low = numberOrNull7(row.low);
    const close = numberOrNull7(row.close);
    if (!timestamp2 || open == null || high == null || low == null || close == null) return [];
    return [{
      timestamp: timestamp2,
      open,
      high,
      low,
      close,
      volume: numberOrNull7(row.volume)
    }];
  }).sort((a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp));
}
function quoteFrom(value2) {
  if (!Array.isArray(value2)) return null;
  const row = record3(value2[0]);
  if (!row) return null;
  const price = numberOrNull7(row.c);
  if (price == null) return null;
  const unix = numberOrNull7(row.t);
  return {
    price,
    change: numberOrNull7(row.d),
    changePct: numberOrNull7(row.dp),
    open: numberOrNull7(row.o),
    high: numberOrNull7(row.h),
    low: numberOrNull7(row.l),
    previousClose: numberOrNull7(row.pc),
    timestamp: unix != null ? new Date(unix * 1e3).toISOString() : null
  };
}
function failure(source, operation, error) {
  const result = {
    source: error instanceof ProviderHttpError ? error.source : source,
    operation,
    message: error instanceof Error ? error.message : String(error)
  };
  if (error instanceof ProviderHttpError) result.status = error.status;
  return result;
}
function createMarketHandler(env, options = {}) {
  const runtime = createProviderRuntime(env, options);
  const now = options.now ?? (() => /* @__PURE__ */ new Date());
  const massiveKeys = Object.entries(env).filter(([name, value2]) => /^MASSIVE_API_KEY(?:_\d+)?$/.test(name) && Boolean(value2?.trim())).sort(([a], [b]) => {
    if (a === "MASSIVE_API_KEY") return -1;
    if (b === "MASSIVE_API_KEY") return 1;
    return Number(a.match(/_(\d+)$/)?.[1] ?? 0) - Number(b.match(/_(\d+)$/)?.[1] ?? 0);
  }).map(([, value2]) => value2.trim());
  const massiveScanner = massiveKeys.length ? createMassiveScannerClient({ apiKeys: massiveKeys, fetchImpl: options.fetchImpl, now }) : null;
  return async (request) => {
    if (request.method.toUpperCase() !== "GET") {
      return json5({ error: "method not allowed" }, 405);
    }
    const url = new URL(request.url);
    const symbol = url.searchParams.get("symbol")?.trim().toUpperCase();
    if (!symbol) {
      return json5({ error: "symbol query parameter is required" }, 400);
    }
    let bars = [];
    let barSource = null;
    let quote = null;
    const failures = [];
    const tasks = [];
    if (runtime.clients.twelveData) {
      tasks.push((async () => {
        try {
          const envelope = await runtime.clients.twelveData.getTimeSeries(symbol, {
            interval: "5min",
            outputsize: 100
          });
          bars = barsFrom2(envelope.data);
          if (bars.length > 0) barSource = "Twelve Data";
        } catch (error) {
          failures.push(failure("Twelve Data", "5-minute-bars", error));
        }
      })());
    }
    if (runtime.clients.finnhub) {
      tasks.push((async () => {
        try {
          const envelope = await runtime.clients.finnhub.getQuote(symbol);
          quote = quoteFrom(envelope.data);
        } catch (error) {
          failures.push(failure("Finnhub", "quote", error));
        }
      })());
    }
    await Promise.all(tasks);
    if (bars.length === 0 && massiveScanner) {
      try {
        const envelope = await massiveScanner.getTimeSeries(symbol, {
          assetType: "stock",
          interval: "5min",
          outputsize: 100
        });
        bars = barsFrom2(envelope.data);
        if (bars.length === 0) throw new Error("Massive returned no usable stock candlesticks");
        barSource = "Massive";
      } catch (error) {
        failures.push(failure("Massive", "5-minute-bars", error));
      }
    }
    return json5({
      generatedAt: now().toISOString(),
      symbol,
      bars,
      barSource,
      quote,
      providerStatus: [
        ...runtime.status.filter(
          (provider) => provider.id === "twelveData" || provider.id === "finnhub"
        ),
        {
          id: "massive",
          name: "Massive",
          configured: Boolean(massiveScanner),
          missing: massiveScanner ? [] : ["MASSIVE_API_KEY"],
          access: "scanner-and-chart-fallback"
        }
      ],
      failures
    });
  };
}

// src/cloudflare/worker.ts
function json6(body, status, headers = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      ...headers
    }
  });
}
function allowedOrigin(request, env) {
  const configured = env.OPTIONGUARD_ALLOWED_ORIGIN?.trim();
  const origin = request.headers.get("origin")?.trim();
  return configured && origin === configured ? origin : null;
}
function corsHeaders(origin) {
  return {
    "access-control-allow-origin": origin,
    "access-control-allow-methods": "GET, OPTIONS",
    "access-control-allow-headers": "Accept, Content-Type",
    "access-control-max-age": "86400",
    "vary": "Origin"
  };
}
function withCors(response, origin) {
  if (!origin) return response;
  const headers = new Headers(response.headers);
  for (const [name, value2] of Object.entries(corsHeaders(origin))) {
    headers.set(name, String(value2));
  }
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}
var worker = {
  async fetch(request, env) {
    const url = new URL(request.url);
    const browserOrigin = allowedOrigin(request, env);
    if (request.method.toUpperCase() === "OPTIONS") {
      if (!browserOrigin) return json6({ error: "origin not allowed" }, 403);
      return new Response(null, { status: 204, headers: corsHeaders(browserOrigin) });
    }
    if (url.pathname === "/health") {
      return withCors(json6({ status: "ok", service: "optionguard-gateway" }, 200), browserOrigin);
    }
    if (url.pathname !== "/api/analyze" && url.pathname !== "/api/monitor" && url.pathname !== "/api/scan" && url.pathname !== "/api/pulse" && url.pathname !== "/api/wall" && url.pathname !== "/api/market") {
      return withCors(json6({ error: "not found" }, 404), browserOrigin);
    }
    if (!browserOrigin) {
      const expected = env.OPTIONGUARD_GATEWAY_SECRET?.trim();
      if (!expected) {
        return json6({ error: "gateway secret is not configured" }, 503);
      }
      const supplied = request.headers.get("x-optionguard-gateway-secret") || "";
      if (supplied !== expected) {
        return json6({ error: "unauthorized" }, 401);
      }
    }
    const handler = url.pathname === "/api/monitor" ? createMonitorHandler(env) : url.pathname === "/api/scan" ? createScanHandler(env) : url.pathname === "/api/pulse" ? createPulseHandler(env) : url.pathname === "/api/wall" ? createExtendedWallHandler(env) : url.pathname === "/api/market" ? createMarketHandler(env) : createAnalyzeHandler(env);
    return withCors(await handler(request), browserOrigin);
  }
};
var worker_default = worker;
export {
  worker_default as default
};
