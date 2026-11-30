import { requestJson } from "./http.js";
import type { Clock, FetchLike, ProviderEnvelope } from "./types.js";

const SOURCE = "FRED";
const ENDPOINT = "https://api.stlouisfed.org/fred/series/observations";

export interface FredClientOptions {
  apiKey: string;
  fetchImpl?: FetchLike;
  now?: Clock;
}

export interface FredObservation {
  date: string;
  value: number | null;
}

export interface FredObservationOptions {
  limit?: number;
  sortOrder?: "asc" | "desc";
  observationStart?: string;
  observationEnd?: string;
  units?: string;
}

export interface FredClient {
  getObservations(
    seriesId: string,
    options?: FredObservationOptions,
  ): Promise<ProviderEnvelope<FredObservation[]>>;
}

function required(name: string, value: string): string {
  const clean = value.trim();
  if (!clean) throw new Error(`${name} is required`);
  return clean;
}

export function createFredClient(options: FredClientOptions): FredClient {
  const apiKey = required("FRED API key", options.apiKey);
  const fetchImpl = options.fetchImpl ?? fetch;
  const now = options.now ?? (() => new Date());

  return {
    async getObservations(seriesId, query = {}) {
      const url = new URL(ENDPOINT);
      url.searchParams.set("series_id", required("FRED series ID", seriesId));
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

      const raw = await requestJson<any>({
        source: SOURCE,
        url,
        fetchImpl,
        init: { method: "GET", headers: { Accept: "application/json" } },
      });

      const observations = Array.isArray(raw?.observations)
        ? raw.observations.map((observation: any) => {
            const numeric = Number(observation.value);
            return {
              date: String(observation.date),
              value:
                observation.value === "." || !Number.isFinite(numeric)
                  ? null
                  : numeric,
            };
          })
        : [];

      return {
        source: SOURCE,
        category: "macro",
        retrievedAt: now().toISOString(),
        data: observations,
        raw,
      };
    },
  };
}
