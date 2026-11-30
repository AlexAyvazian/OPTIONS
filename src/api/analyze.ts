import {
  createTradingWorkspace,
  type TradingWorkspaceRequest,
} from "../app/trading-workspace.js";
import type {
  Environment,
  ProviderRuntimeOptions,
} from "../config/provider-runtime.js";

export type AnalyzeHandler = (request: Request) => Promise<Response>;

function jsonResponse(
  body: unknown,
  status: number,
  headers: Record<string, string> = {},
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      ...headers,
    },
  });
}

function parseMacroSeries(searchParams: URLSearchParams): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const value of searchParams.getAll("macro")) {
    for (const piece of value.split(",")) {
      const clean = piece.trim().toUpperCase();
      if (!clean || seen.has(clean)) continue;
      seen.add(clean);
      result.push(clean);
    }
  }

  return result;
}

function parseCik(value: string | null): string | undefined {
  if (value == null || !value.trim()) return undefined;

  const clean = value.trim().replace(/^CIK/i, "");
  if (!/^\d+$/.test(clean)) {
    throw new Error("cik must contain only digits");
  }

  return clean;
}

export function createAnalyzeHandler(
  env: Environment,
  options: ProviderRuntimeOptions = {},
): AnalyzeHandler {
  const workspace = createTradingWorkspace(env, options);

  return async (request) => {
    if (request.method.toUpperCase() !== "GET") {
      return jsonResponse(
        { error: "method not allowed" },
        405,
        { allow: "GET" },
      );
    }

    const url = new URL(request.url);
    const symbol = url.searchParams.get("symbol")?.trim().toUpperCase();

    if (!symbol) {
      return jsonResponse(
        { error: "symbol query parameter is required" },
        400,
      );
    }

    let cik: string | undefined;

    try {
      cik = parseCik(url.searchParams.get("cik"));
    } catch (error) {
      return jsonResponse(
        {
          error:
            error instanceof Error
              ? error.message
              : "invalid cik",
        },
        400,
      );
    }

    const expiration =
      url.searchParams.get("expiration")?.trim() || undefined;
    const macroSeries = parseMacroSeries(url.searchParams);

    const normalizedRequest: TradingWorkspaceRequest = {
      symbol,
      ...(expiration ? { expiration } : {}),
      ...(macroSeries.length > 0 ? { macroSeries } : {}),
      ...(cik ? { cik } : {}),
    };

    try {
      const result = await workspace.analyze(normalizedRequest);

      return jsonResponse(
        {
          request: normalizedRequest,
          providerStatus: workspace.providerStatus,
          snapshot: result.snapshot,
          analysis: result.analysis,
          derived: result.derived,
          options: result.options,
          ownership: result.ownership,
          aiDecision: result.aiDecision,
        },
        200,
      );
    } catch (error) {
      return jsonResponse(
        {
          error:
            error instanceof Error
              ? error.message
              : "analysis failed",
        },
        500,
      );
    }
  };
}
