import { describe, expect, it, vi } from "vitest";
import {
  createOpenAiDecisionClient,
  type AiDecisionContext,
} from "../src/ai/openai-decision.js";

const context: AiDecisionContext = {
  symbol: "NVDA",
  generatedAt: "2026-11-30T10:30:00.000Z",
  synthesis: {
    bullishScore: 72,
    bearishScore: 28,
    netBias: 44,
    confidence: 81,
    conflict: true,
    bias: "bullish",
    sources: ["Finnhub", "Benzinga", "Intrinio"],
  },
  signals: [
    {
      source: "Finnhub",
      category: "analyst-ratings",
      direction: "bullish",
      strength: 0.7,
      confidence: 1,
      timestamp: "2026-11-30T10:29:00.000Z",
    },
  ],
  derived: {
    livePrice: { referencePrice: 190.12, agreement: "aligned" },
    priceTarget: { medianTarget: 225, upsidePct: 18.35, direction: "bullish" },
    technical: { rsi: { value: 72.5, condition: "overbought" } },
    catalysts: { earnings: { daysUntil: 4, risk: "imminent" } },
  },
  options: {
    crossSource: {
      sourceCount: 3,
      medianPutCallVolumeRatio: 0.82,
      medianPutCallOpenInterestRatio: 1.05,
      medianSpreadPct: 4.2,
    },
    sources: [],
  },
  ownership: {
    insider: { purchaseCount: 1, saleCount: 3 },
    government: { combined: { recordCount: 2, purchaseCount: 1, saleCount: 1 } },
  },
  rejectedRealtime: [
    { source: "Massive", category: "live-market", status: "stale" },
  ],
  failures: [],
  evidence: [
    {
      source: "Benzinga",
      category: "news",
      retrievedAt: "2026-11-30T10:29:00.000Z",
      data: [{ title: "Example headline" }],
    },
  ],
};

describe("createOpenAiDecisionClient", () => {
  it("calls the Responses API with bearer auth and a bounded decision context", async () => {
    const decision = {
      summary: "Bullish evidence exists, but earnings risk and overbought RSI argue for patience.",
      stance: "wait",
      confidence: 78,
      action: "wait",
      timeHorizon: "short-term",
      keyReasons: ["Analyst consensus is bullish", "Price targets imply upside"],
      risks: ["Earnings in 4 days", "RSI is overbought"],
      conflicts: ["Bullish targets versus near-term event risk"],
      entryConditions: ["Wait for post-earnings confirmation or a lower-risk entry"],
      invalidationConditions: ["Fresh source signals turn materially bearish"],
      evidenceUsed: [
        { source: "Finnhub", category: "analyst-ratings" },
        { source: "Benzinga", category: "news" },
      ],
    };
    const apiResponse = {
      id: "resp_123",
      model: "gpt-6.2-sol",
      output: [
        {
          type: "message",
          content: [
            {
              type: "output_text",
              text: JSON.stringify(decision),
            },
          ],
        },
      ],
    };
    const fetchImpl = vi.fn(
      async (_input: string | URL | Request, _init?: RequestInit) =>
        new Response(JSON.stringify(apiResponse), { status: 200 }),
    );

    const client = createOpenAiDecisionClient({
      apiKey: "openai-secret",
      model: "gpt-6.2-sol",
      fetchImpl,
    });
    const result = await client.analyze(context);

    expect(fetchImpl).toHaveBeenCalledTimes(1);
    const [url, init] = fetchImpl.mock.calls[0];
    expect(String(url)).toBe("https://api.openai.com/v1/responses");
    const headers = new Headers(init?.headers);
    expect(headers.get("Authorization")).toBe("Bearer openai-secret");
    expect(headers.get("Content-Type")).toBe("application/json");

    const body = JSON.parse(String(init?.body));
    expect(body.model).toBe("gpt-6.2-sol");
    expect(body.instructions).toContain("Do not invent");
    expect(body.instructions).toContain("Return only JSON");
    expect(body.max_output_tokens).toBe(1400);
    expect(JSON.stringify(body.input)).not.toContain("openai-secret");
    expect(body.input).toContain('"symbol":"NVDA"');

    expect(result).toEqual({
      responseId: "resp_123",
      model: "gpt-6.2-sol",
      decision,
    });
  });

  it("rejects malformed model output instead of silently accepting prose", async () => {
    const fetchImpl = vi.fn(
      async (_input: string | URL | Request, _init?: RequestInit) =>
        new Response(
          JSON.stringify({
            id: "resp_bad",
            model: "gpt-6.2-sol",
            output: [
              {
                type: "message",
                content: [{ type: "output_text", text: "I think NVDA looks good." }],
              },
            ],
          }),
          { status: 200 },
        ),
    );

    const client = createOpenAiDecisionClient({
      apiKey: "openai-secret",
      fetchImpl,
    });

    await expect(client.analyze(context)).rejects.toThrow(/valid JSON/i);
  });

  it("rejects JSON that does not satisfy the decision contract", async () => {
    const fetchImpl = vi.fn(
      async (_input: string | URL | Request, _init?: RequestInit) =>
        new Response(
          JSON.stringify({
            id: "resp_bad_schema",
            model: "gpt-6.2-sol",
            output: [
              {
                type: "message",
                content: [
                  {
                    type: "output_text",
                    text: JSON.stringify({ summary: "missing fields" }),
                  },
                ],
              },
            ],
          }),
          { status: 200 },
        ),
    );

    const client = createOpenAiDecisionClient({
      apiKey: "openai-secret",
      fetchImpl,
    });

    await expect(client.analyze(context)).rejects.toThrow(/decision contract/i);
  });

  it("surfaces HTTP failures without embedding the API key in the error", async () => {
    const fetchImpl = vi.fn(
      async (_input: string | URL | Request, _init?: RequestInit) =>
        new Response(
          JSON.stringify({ error: { message: "model unavailable" } }),
          { status: 503, statusText: "Service Unavailable" },
        ),
    );

    const client = createOpenAiDecisionClient({
      apiKey: "openai-super-secret",
      fetchImpl,
    });

    let message = "";
    try {
      await client.analyze(context);
    } catch (error) {
      message = error instanceof Error ? error.message : String(error);
    }

    expect(message).toContain("503");
    expect(message).not.toContain("openai-super-secret");
  });
});
