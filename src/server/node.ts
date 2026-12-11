import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import process from "node:process";
import { createAppRequestHandler } from "./app.js";

const app = createAppRequestHandler(process.env);

function requestHeaders(
  headers: Record<string, string | string[] | undefined>,
): Headers {
  const result = new Headers();

  for (const [name, value] of Object.entries(headers)) {
    if (value == null) continue;
    if (Array.isArray(value)) {
      for (const item of value) result.append(name, item);
    } else {
      result.set(name, value);
    }
  }

  return result;
}

function requestOrigin(
  headers: Record<string, string | string[] | undefined>,
): string {
  const hostValue = headers.host;
  const host = Array.isArray(hostValue)
    ? hostValue[0]
    : hostValue || "localhost";

  const forwarded = headers["x-forwarded-proto"];
  const protocolValue = Array.isArray(forwarded)
    ? forwarded[0]
    : forwarded;
  const protocol =
    protocolValue?.split(",")[0]?.trim() || "http";

  return `${protocol}://${host}`;
}

const server = createServer(async (incoming, outgoing) => {
  try {
    const method = incoming.method || "GET";
    const headers = requestHeaders(incoming.headers);
    const url = new URL(
      incoming.url || "/",
      requestOrigin(incoming.headers),
    );

    // The Worker remains API-only; Render/Node serves the original browser components.
    const staticFiles: Record<string, { path: string; mime: string }> = {
      "/": { path: "index.html", mime: "text/html; charset=utf-8" },
      "/index.html": { path: "index.html", mime: "text/html; charset=utf-8" },
      "/market-quotes.html": { path: "market-quotes.html", mime: "text/html; charset=utf-8" },
      "/world-clocks.html": { path: "world-clocks.html", mime: "text/html; charset=utf-8" },
      "/currencies.html": { path: "currencies.html", mime: "text/html; charset=utf-8" },
      "/indicators.html": { path: "indicators.html", mime: "text/html; charset=utf-8" },
      "/charts.html": { path: "charts.html", mime: "text/html; charset=utf-8" },
      "/news.html": { path: "news.html", mime: "text/html; charset=utf-8" },
      "/social.html": { path: "social.html", mime: "text/html; charset=utf-8" },
      "/styles.css": { path: "styles.css", mime: "text/css; charset=utf-8" },
      "/app.js": { path: "app.js", mime: "text/javascript; charset=utf-8" },
      "/chart-examples.js": { path: "chart-examples.js", mime: "text/javascript; charset=utf-8" },
      "/live-chart.js": { path: "live-chart.js", mime: "text/javascript; charset=utf-8" },
      "/tradingview-engine.js": { path: "tradingview-engine.js", mime: "text/javascript; charset=utf-8" },
      "/globe-intro.js": { path: "globe-intro.js", mime: "text/javascript; charset=utf-8" },
      "/clock-option.js": { path: "clock-option.js", mime: "text/javascript; charset=utf-8" },
      "/world-watches.js": { path: "world-watches.js", mime: "text/javascript; charset=utf-8" },
      "/kline-indicators.js": { path: "kline-indicators.js", mime: "text/javascript; charset=utf-8" },
      "/tracker.js": { path: "tracker.js", mime: "text/javascript; charset=utf-8" },
      "/tremor.css": { path: "tremor.css", mime: "text/css; charset=utf-8" },
    };
    const staticFile = method === "GET" ? staticFiles[url.pathname] : undefined;
    if (staticFile) {
      const bytes = await readFile(new URL("../../public/" + staticFile.path, import.meta.url));
      outgoing.statusCode = 200;
      outgoing.setHeader("content-type", staticFile.mime);
      const shouldBypassCache =
        staticFile.path.endsWith(".html") || staticFile.path === "tracker.js";
      outgoing.setHeader(
        "cache-control",
        shouldBypassCache ? "no-store" : "public, max-age=300",
      );
      outgoing.end(bytes);
      return;
    }

    const chartAsset = method === "GET" ? url.pathname.match(new RegExp("^/(examples/tradingview|charts/echarts)/([a-z0-9-]+)[.]js$")) : null;
    if (chartAsset) {
      try {
        const bytes = await readFile(new URL("../../public/" + chartAsset[1] + "/" + chartAsset[2] + ".js", import.meta.url));
        outgoing.statusCode = 200;
        outgoing.setHeader("content-type", "text/javascript; charset=utf-8");
        outgoing.setHeader("cache-control", "public, max-age=300");
        outgoing.end(bytes);
        return;
      } catch {
        // Fall through to the existing 404; never return unbuilt or arbitrary files.
      }
    }

    const response = await app(
      new Request(url, {
        method,
        headers,
      }),
    );

    outgoing.statusCode = response.status;
    response.headers.forEach((value, name) => {
      outgoing.setHeader(name, value);
    });

    const body = Buffer.from(await response.arrayBuffer());
    outgoing.end(body);
  } catch (error) {
    outgoing.statusCode = 500;
    outgoing.setHeader(
      "content-type",
      "application/json; charset=utf-8",
    );
    outgoing.end(
      JSON.stringify({
        error:
          error instanceof Error
            ? error.message
            : "internal server error",
      }),
    );
  }
});

const configuredPort = Number(process.env.PORT || "3000");
const port =
  Number.isInteger(configuredPort) &&
  configuredPort > 0 &&
  configuredPort <= 65535
    ? configuredPort
    : 3000;

server.listen(port, "0.0.0.0", () => {
  console.log(`OptionGuard listening on port ${port}`);
});
