import { createServer } from "node:http";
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
