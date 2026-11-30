import { createAnalyzeHandler } from "../api/analyze.js";
import type {
  Environment,
  ProviderRuntimeOptions,
} from "../config/provider-runtime.js";
import { APP_CSS, APP_HTML, APP_JS } from "./assets.js";

export type AppRequestHandler = (request: Request) => Promise<Response>;

function textResponse(
  body: string,
  contentType: string,
  status = 200,
): Response {
  return new Response(body, {
    status,
    headers: {
      "content-type": contentType,
      "cache-control": "no-store",
    },
  });
}

function jsonResponse(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}

export function createAppRequestHandler(
  env: Environment,
  options: ProviderRuntimeOptions = {},
): AppRequestHandler {
  const analyzeHandler = createAnalyzeHandler(env, options);

  return async (request) => {
    const url = new URL(request.url);

    if (url.pathname === "/api/analyze") {
      return analyzeHandler(request);
    }

    if (
      request.method.toUpperCase() === "GET" &&
      (url.pathname === "/" || url.pathname === "/index.html")
    ) {
      return textResponse(APP_HTML, "text/html; charset=utf-8");
    }

    if (
      request.method.toUpperCase() === "GET" &&
      url.pathname === "/styles.css"
    ) {
      return textResponse(APP_CSS, "text/css; charset=utf-8");
    }

    if (
      request.method.toUpperCase() === "GET" &&
      url.pathname === "/app.js"
    ) {
      return textResponse(
        APP_JS,
        "text/javascript; charset=utf-8",
      );
    }

    if (
      request.method.toUpperCase() === "GET" &&
      url.pathname === "/health"
    ) {
      return jsonResponse(
        { status: "ok", service: "optionguard" },
        200,
      );
    }

    return jsonResponse({ error: "not found" }, 404);
  };
}
