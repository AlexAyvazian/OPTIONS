import { describe, expect, it } from "vitest";
import { deriveOwnershipActivity } from "../src/intelligence/derived-ownership-activity.js";
import type { ProviderEnvelope } from "../src/providers/types.js";

const envelope = (
  category: ProviderEnvelope<unknown>["category"],
  data: unknown,
): ProviderEnvelope<unknown> => ({
  source: "Financial Modeling Prep",
  category,
  retrievedAt: "2026-11-30T10:00:00.000Z",
  data,
  raw: { data },
});

describe("deriveOwnershipActivity", () => {
  it("summarizes actual insider purchases and sales without treating awards as purchases", () => {
    const result = deriveOwnershipActivity([
      envelope("insider-trades", [
        {
          transactionDate: "2026-11-27",
          filingDate: "2026-11-29",
          transactionType: "P-Purchase",
          acquisitionOrDisposition: "A",
          securitiesTransacted: 10000,
          price: 180,
        },
        {
          transactionDate: "2026-11-26",
          filingDate: "2026-11-28",
          transactionType: "S-Sale",
          acquisitionOrDisposition: "D",
          securitiesTransacted: 25000,
          price: 190,
        },
        {
          transactionDate: "2026-11-25",
          filingDate: "2026-11-27",
          transactionType: "A-Award",
          acquisitionOrDisposition: "A",
          securitiesTransacted: 5000,
          price: 0,
        },
      ]),
      envelope("insider-statistics", [
        {
          year: 2026,
          quarter: 4,
          acquiredTransactions: 7,
          disposedTransactions: 12,
          totalAcquired: 125000,
          totalDisposed: 250000,
          totalPurchases: 3,
          totalSales: 8,
        },
      ]),
    ]);

    expect(result.insider).toEqual({
      source: "Financial Modeling Prep",
      recordCount: 3,
      purchaseCount: 1,
      saleCount: 1,
      purchasedShares: 10000,
      soldShares: 25000,
      purchaseValue: 1800000,
      saleValue: 4750000,
      latestTransactionDate: "2026-11-27",
      latestFilingDate: "2026-11-29",
      statistics: {
        year: 2026,
        quarter: 4,
        acquiredTransactions: 7,
        disposedTransactions: 12,
        totalAcquired: 125000,
        totalDisposed: 250000,
        totalPurchases: 3,
        totalSales: 8,
      },
    });
  });

  it("summarizes House and Senate disclosures separately", () => {
    const result = deriveOwnershipActivity([
      envelope("government-trades", [
        {
          transactionDate: "2026-11-05",
          disclosureDate: "2026-11-25",
          type: "Purchase",
          office: "Example Senator",
          district: "",
        },
        {
          transactionDate: "2026-11-07",
          disclosureDate: "2026-11-26",
          type: "Sale",
          office: "Other Senator",
          district: "",
        },
      ]),
      envelope("government-trades", [
        {
          transactionDate: "2026-11-10",
          disclosureDate: "2026-11-27",
          type: "Purchase",
          office: "Example Representative",
          district: "CA01",
        },
        {
          transactionDate: "2026-11-11",
          disclosureDate: "2026-11-28",
          type: "Sale",
          office: "Other Representative",
          district: "TX02",
        },
      ]),
    ]);

    expect(result.government).toEqual({
      source: "Financial Modeling Prep",
      senate: {
        recordCount: 2,
        purchaseCount: 1,
        saleCount: 1,
        latestTransactionDate: "2026-11-07",
        latestDisclosureDate: "2026-11-26",
      },
      house: {
        recordCount: 2,
        purchaseCount: 1,
        saleCount: 1,
        latestTransactionDate: "2026-11-11",
        latestDisclosureDate: "2026-11-28",
      },
      combined: {
        recordCount: 4,
        purchaseCount: 2,
        saleCount: 2,
        latestDisclosureDate: "2026-11-28",
      },
    });
  });

  it("returns explicit unavailable/zero summaries when no activity evidence exists", () => {
    const result = deriveOwnershipActivity([]);

    expect(result.insider).toEqual({
      source: null,
      recordCount: 0,
      purchaseCount: 0,
      saleCount: 0,
      purchasedShares: 0,
      soldShares: 0,
      purchaseValue: 0,
      saleValue: 0,
      latestTransactionDate: null,
      latestFilingDate: null,
      statistics: null,
    });
    expect(result.government.combined).toEqual({
      recordCount: 0,
      purchaseCount: 0,
      saleCount: 0,
      latestDisclosureDate: null,
    });
  });
});
