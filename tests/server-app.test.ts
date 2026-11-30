import { describe, expect, it } from "vitest";
import { createAppRequestHandler } from "../src/server/app.js";

const fixedNow = () => new Date("2026-11-30T10:00:00.000Z");

describe("createAppRequestHandler", () => {
  it("serves the OptionGuard application shell", async () => {
    const handler = createAppRequestHandler({}, { now: fixedNow });
    const response = await handler(
      new Request("https://optionguard.test/"),
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("text/html");

    const html = await response.text();
    expect(html).toContain("OptionGuard");
    expect(html).toContain("Multi-Source Trading Intelligence");
    expect(html).toContain('id="analysis-form"');
    expect(html).toContain('id="analysis-results"');
    expect(html).toContain('id="raw-evidence"');
    expect(html).toContain('id="derived-market"');
    expect(html).toContain('id="derived-reference-price"');
    expect(html).toContain('id="derived-target-upside"');
    expect(html).toContain('id="derived-rsi"');
    expect(html).toContain('id="derived-rsi-condition"');
    expect(html).toContain('id="derived-next-earnings"');
    expect(html).toContain('id="derived-earnings-risk"');
    expect(html).toContain('id="derived-guidance-date"');
    expect(html).toContain('id="options-derived"');
    expect(html).toContain('id="options-source-count"');
    expect(html).toContain('id="options-median-spread"');
    expect(html).toContain('id="options-pc-volume"');
    expect(html).toContain('id="options-pc-oi"');
    expect(html).toContain('id="options-source-list"');
    expect(html).toContain('id="ownership-derived"');
    expect(html).toContain('id="insider-purchases"');
    expect(html).toContain('id="insider-sales"');
    expect(html).toContain('id="senate-trades"');
    expect(html).toContain('id="house-trades"');
    expect(html).toContain('id="ownership-detail"');
    expect(html).toContain('id="ai-decision"');
    expect(html).toContain('id="ai-decision-status"');
    expect(html).toContain('id="ai-decision-stance"');
    expect(html).toContain('id="ai-decision-action"');
    expect(html).toContain('id="ai-decision-confidence"');
    expect(html).toContain('id="ai-decision-summary"');
    expect(html).toContain('id="ai-decision-reasons"');
    expect(html).toContain('id="ai-decision-risks"');
    expect(html).toContain('id="ai-decision-conflicts"');
    expect(html).toContain('id="ai-decision-entry"');
    expect(html).toContain('id="ai-decision-invalidation"');
  });

  it("serves browser assets with the expected content types", async () => {
    const handler = createAppRequestHandler({}, { now: fixedNow });

    const cssResponse = await handler(
      new Request("https://optionguard.test/styles.css"),
    );
    expect(cssResponse.status).toBe(200);
    expect(cssResponse.headers.get("content-type")).toContain("text/css");
    expect(await cssResponse.text()).toContain(".signal-meter");

    const jsResponse = await handler(
      new Request("https://optionguard.test/app.js"),
    );
    expect(jsResponse.status).toBe(200);
    expect(jsResponse.headers.get("content-type")).toContain(
      "text/javascript",
    );
    const script = await jsResponse.text();
    expect(script).toContain("/api/analyze");
    expect(script).toContain("renderRawEvidence");
    expect(script).toContain("renderDerivedMarket");
    expect(script).toContain("renderDerivedOptions");
    expect(script).toContain("renderOwnershipActivity");
    expect(script).toContain("renderAiDecision");
    expect(script).toContain("derived-rsi-condition");
  });

  it("exposes a health endpoint", async () => {
    const handler = createAppRequestHandler({}, { now: fixedNow });
    const response = await handler(
      new Request("https://optionguard.test/health"),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      status: "ok",
      service: "optionguard",
    });
  });

  it("delegates /api/analyze to the analysis API", async () => {
    const handler = createAppRequestHandler({}, { now: fixedNow });
    const response = await handler(
      new Request(
        "https://optionguard.test/api/analyze?symbol=SPY",
      ),
    );

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.request).toEqual({ symbol: "SPY" });
    expect(body.analysis.synthesis.bias).toBe("neutral");
  });

  it("returns JSON 404 for unknown routes", async () => {
    const handler = createAppRequestHandler({}, { now: fixedNow });
    const response = await handler(
      new Request("https://optionguard.test/not-a-route"),
    );

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({
      error: "not found",
    });
  });
});
