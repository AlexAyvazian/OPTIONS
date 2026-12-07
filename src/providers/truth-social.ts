import { requestJson } from "./http.js";
import type { Clock, FetchLike, ProviderEnvelope } from "./types.js";

const SOURCE = "Truth Social";
const DEFAULT_BASE_URL = "https://truthsocial.com";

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
    .replace(/<br\s*\/?\s*>/gi, "\n")
    .replace(/<\/p>\s*<p>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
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

export function createTruthSocialClient(
  options: TruthSocialClientOptions = {},
): TruthSocialClient {
  const fetchImpl = options.fetchImpl ?? fetch;
  const now = options.now ?? (() => new Date());
  const baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/$/, "");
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
        headers: { Accept: "application/json", "User-Agent": "OptionGuard/1.0" },
      },
    });
    const id = typeof raw?.id === "string" ? raw.id.trim() : "";
    if (!id) throw new Error(SOURCE + " account lookup returned no id for @" + handle);
    accountIds.set(handle.toLowerCase(), id);
    return id;
  }

  return {
    async getPublicPosts(inputHandle, requestedLimit = 20) {
      const handle = cleanHandle(inputHandle);
      const id = await accountId(handle);
      const limit = Math.max(1, Math.min(40, Math.trunc(requestedLimit)));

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
          headers: { Accept: "application/json", "User-Agent": "OptionGuard/1.0" },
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
    },
  };
}
