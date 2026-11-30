import type { ProviderEnvelope } from "../providers/types.js";

export interface InsiderStatisticsSummary {
  year: number | null;
  quarter: number | null;
  acquiredTransactions: number | null;
  disposedTransactions: number | null;
  totalAcquired: number | null;
  totalDisposed: number | null;
  totalPurchases: number | null;
  totalSales: number | null;
}

export interface InsiderActivitySummary {
  source: string | null;
  recordCount: number;
  purchaseCount: number;
  saleCount: number;
  purchasedShares: number;
  soldShares: number;
  purchaseValue: number;
  saleValue: number;
  latestTransactionDate: string | null;
  latestFilingDate: string | null;
  statistics: InsiderStatisticsSummary | null;
}

export interface ChamberActivitySummary {
  recordCount: number;
  purchaseCount: number;
  saleCount: number;
  latestTransactionDate: string | null;
  latestDisclosureDate: string | null;
}

export interface GovernmentActivitySummary {
  source: string | null;
  senate: ChamberActivitySummary;
  house: ChamberActivitySummary;
  combined: {
    recordCount: number;
    purchaseCount: number;
    saleCount: number;
    latestDisclosureDate: string | null;
  };
}

export interface OwnershipActivityAnalysis {
  insider: InsiderActivitySummary;
  government: GovernmentActivitySummary;
}

function rows(item: ProviderEnvelope<unknown>): Record<string, unknown>[] {
  if (!Array.isArray(item.data)) return [];
  return item.data.filter(
    (value): value is Record<string, unknown> =>
      Boolean(value) && typeof value === "object" && !Array.isArray(value),
  );
}

function numberOrNull(value: unknown): number | null {
  const numeric =
    typeof value === "number"
      ? value
      : typeof value === "string" && value.trim()
        ? Number(value)
        : NaN;
  return Number.isFinite(numeric) ? numeric : null;
}

function nonNegative(value: unknown): number {
  const numeric = numberOrNull(value);
  return numeric != null && numeric >= 0 ? numeric : 0;
}

function dateString(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const clean = value.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(clean)) return null;
  return Number.isFinite(Date.parse(clean + "T00:00:00Z")) ? clean : null;
}

function latestDate(values: Array<string | null>): string | null {
  const dates = values.filter((value): value is string => value != null);
  return dates.length ? dates.sort().at(-1) ?? null : null;
}

function transactionKind(value: unknown): "purchase" | "sale" | null {
  if (typeof value !== "string") return null;
  const clean = value.trim().toLowerCase();
  if (clean === "p-purchase" || clean === "purchase") return "purchase";
  if (
    clean === "s-sale" ||
    clean === "sale" ||
    clean.startsWith("sale ")
  ) {
    return "sale";
  }
  return null;
}

function emptyChamber(): ChamberActivitySummary {
  return {
    recordCount: 0,
    purchaseCount: 0,
    saleCount: 0,
    latestTransactionDate: null,
    latestDisclosureDate: null,
  };
}

function summarizeGovernment(
  items: ProviderEnvelope<unknown>[],
  category: "senate-trades" | "house-trades",
): ChamberActivitySummary {
  const relevant = items.filter(
    (item) =>
      item.source === "Financial Modeling Prep" &&
      item.category === category,
  );
  const activityRows = relevant.flatMap(rows);

  let purchaseCount = 0;
  let saleCount = 0;

  for (const row of activityRows) {
    const kind = transactionKind(row.type);
    if (kind === "purchase") purchaseCount += 1;
    if (kind === "sale") saleCount += 1;
  }

  return {
    recordCount: activityRows.length,
    purchaseCount,
    saleCount,
    latestTransactionDate: latestDate(
      activityRows.map((row) => dateString(row.transactionDate)),
    ),
    latestDisclosureDate: latestDate(
      activityRows.map((row) => dateString(row.disclosureDate)),
    ),
  };
}

export function deriveOwnershipActivity(
  evidence: ProviderEnvelope<unknown>[],
): OwnershipActivityAnalysis {
  const insiderItems = evidence.filter(
    (item) =>
      item.source === "Financial Modeling Prep" &&
      item.category === "insider-trades",
  );
  const insiderRows = insiderItems.flatMap(rows);

  let purchaseCount = 0;
  let saleCount = 0;
  let purchasedShares = 0;
  let soldShares = 0;
  let purchaseValue = 0;
  let saleValue = 0;

  for (const row of insiderRows) {
    const kind = transactionKind(row.transactionType);
    const shares = nonNegative(row.securitiesTransacted);
    const price = nonNegative(row.price);

    if (kind === "purchase") {
      purchaseCount += 1;
      purchasedShares += shares;
      purchaseValue += shares * price;
    } else if (kind === "sale") {
      saleCount += 1;
      soldShares += shares;
      saleValue += shares * price;
    }
  }

  const statisticsItem = evidence.find(
    (item) =>
      item.source === "Financial Modeling Prep" &&
      item.category === "insider-statistics",
  );
  const statisticsRow = statisticsItem ? rows(statisticsItem)[0] : undefined;
  const statistics: InsiderStatisticsSummary | null = statisticsRow
    ? {
        year: numberOrNull(statisticsRow.year),
        quarter: numberOrNull(statisticsRow.quarter),
        acquiredTransactions: numberOrNull(
          statisticsRow.acquiredTransactions,
        ),
        disposedTransactions: numberOrNull(
          statisticsRow.disposedTransactions,
        ),
        totalAcquired: numberOrNull(statisticsRow.totalAcquired),
        totalDisposed: numberOrNull(statisticsRow.totalDisposed),
        totalPurchases: numberOrNull(statisticsRow.totalPurchases),
        totalSales: numberOrNull(statisticsRow.totalSales),
      }
    : null;

  const senate = summarizeGovernment(evidence, "senate-trades");
  const house = summarizeGovernment(evidence, "house-trades");

  return {
    insider: {
      source: insiderItems.length || statisticsItem
        ? "Financial Modeling Prep"
        : null,
      recordCount: insiderRows.length,
      purchaseCount,
      saleCount,
      purchasedShares,
      soldShares,
      purchaseValue,
      saleValue,
      latestTransactionDate: latestDate(
        insiderRows.map((row) => dateString(row.transactionDate)),
      ),
      latestFilingDate: latestDate(
        insiderRows.map((row) => dateString(row.filingDate)),
      ),
      statistics,
    },
    government: {
      source:
        senate.recordCount > 0 || house.recordCount > 0
          ? "Financial Modeling Prep"
          : null,
      senate,
      house,
      combined: {
        recordCount: senate.recordCount + house.recordCount,
        purchaseCount: senate.purchaseCount + house.purchaseCount,
        saleCount: senate.saleCount + house.saleCount,
        latestDisclosureDate: latestDate([
          senate.latestDisclosureDate,
          house.latestDisclosureDate,
        ]),
      },
    },
  };
}
