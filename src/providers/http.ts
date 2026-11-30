import type { FetchLike } from "./types.js";

export class ProviderHttpError extends Error {
  readonly source: string;
  readonly status: number;
  readonly statusText: string;
  readonly body: unknown;

  constructor(args: {
    source: string;
    status: number;
    statusText: string;
    body: unknown;
  }) {
    super(`${args.source} request failed with HTTP ${args.status} ${args.statusText}`);
    this.name = "ProviderHttpError";
    this.source = args.source;
    this.status = args.status;
    this.statusText = args.statusText;
    this.body = args.body;
  }
}

async function readBody(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) return null;

  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

export async function requestJson<T>(args: {
  source: string;
  url: string | URL;
  fetchImpl: FetchLike;
  init?: RequestInit;
}): Promise<T> {
  const response = await args.fetchImpl(args.url, args.init);
  const body = await readBody(response);

  if (!response.ok) {
    throw new ProviderHttpError({
      source: args.source,
      status: response.status,
      statusText: response.statusText,
      body,
    });
  }

  return body as T;
}
