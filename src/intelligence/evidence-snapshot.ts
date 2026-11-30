import { ProviderHttpError } from "../providers/http.js";
import type { ProviderEnvelope } from "../providers/types.js";

interface TradierEvidenceClient {
  getQuotes(
    symbols: string[],
    includeGreeks?: boolean,
  ): Promise<ProviderEnvelope<unknown>>;
  getOptionExpirations(symbol: string): Promise<ProviderEnvelope<unknown>>;
  getOptionChain(
    symbol: string,
    expiration: string,
    includeGreeks?: boolean,
  ): Promise<ProviderEnvelope<unknown>>;
}

interface FredEvidenceClient {
  getObservations(
    seriesId: string,
    options?: {
      limit?: number;
      sortOrder?: "asc" | "desc";
      observationStart?: string;
      observationEnd?: string;
      units?: string;
    },
  ): Promise<ProviderEnvelope<unknown>>;
}

interface SecEvidenceClient {
  getSubmissions(
    cik: string | number,
  ): Promise<ProviderEnvelope<unknown>>;
  getCompanyFacts(
    cik: string | number,
  ): Promise<ProviderEnvelope<unknown>>;
}

export interface EvidenceSnapshotClients {
  tradier?: TradierEvidenceClient;
  fred?: FredEvidenceClient;
  sec?: SecEvidenceClient;
}

export interface EvidenceFailure {
  source: string;
  operation: string;
  message: string;
  status?: number;
}

export interface EvidenceSnapshot {
  symbol: string;
  generatedAt: string;
  evidence: ProviderEnvelope<unknown>[];
  failures: EvidenceFailure[];
}

export interface EvidenceSnapshotRequest {
  symbol: string;
  expiration?: string;
  macroSeries?: string[];
  cik?: string | number;
  clients: EvidenceSnapshotClients;
  now?: () => Date;
}

interface EvidenceTask {
  source: string;
  operation: string;
  run: () => Promise<ProviderEnvelope<unknown>>;
}

function normalizeSymbol(symbol: string): string {
  const clean = symbol.trim().toUpperCase();
  if (!clean) throw new Error("Symbol is required");
  return clean;
}

function normalizeMacroSeries(series: string[] | undefined): string[] {
  if (!series) return [];

  const seen = new Set<string>();
  const normalized: string[] = [];

  for (const value of series) {
    const clean = value.trim().toUpperCase();
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    normalized.push(clean);
  }

  return normalized;
}

export async function buildEvidenceSnapshot(
  request: EvidenceSnapshotRequest,
): Promise<EvidenceSnapshot> {
  const symbol = normalizeSymbol(request.symbol);
  const now = request.now ?? (() => new Date());
  const tasks: EvidenceTask[] = [];

  if (request.clients.tradier) {
    const tradier = request.clients.tradier;

    tasks.push({
      source: "Tradier",
      operation: "quotes",
      run: () => tradier.getQuotes([symbol], true),
    });

    tasks.push({
      source: "Tradier",
      operation: "option-expirations",
      run: () => tradier.getOptionExpirations(symbol),
    });

    if (request.expiration?.trim()) {
      const expiration = request.expiration.trim();
      tasks.push({
        source: "Tradier",
        operation: "option-chain",
        run: () => tradier.getOptionChain(symbol, expiration, true),
      });
    }
  }

  if (request.clients.fred) {
    for (const seriesId of normalizeMacroSeries(request.macroSeries)) {
      tasks.push({
        source: "FRED",
        operation: `macro:${seriesId}`,
        run: () =>
          request.clients.fred!.getObservations(seriesId, {
            limit: 20,
            sortOrder: "desc",
          }),
      });
    }
  }

  if (request.clients.sec && request.cik != null && String(request.cik).trim()) {
    const sec = request.clients.sec;
    const cik = request.cik;

    tasks.push({
      source: "SEC EDGAR",
      operation: "submissions",
      run: () => sec.getSubmissions(cik),
    });

    tasks.push({
      source: "SEC EDGAR",
      operation: "company-facts",
      run: () => sec.getCompanyFacts(cik),
    });
  }

  const settled = await Promise.allSettled(tasks.map((task) => task.run()));
  const evidence: ProviderEnvelope<unknown>[] = [];
  const failures: EvidenceFailure[] = [];

  settled.forEach((result, index) => {
    const task = tasks[index];

    if (result.status === "fulfilled") {
      evidence.push(result.value);
      return;
    }

    const reason = result.reason;
    const failure: EvidenceFailure = {
      source:
        reason instanceof ProviderHttpError ? reason.source : task.source,
      operation: task.operation,
      message:
        reason instanceof Error ? reason.message : String(reason),
    };

    if (reason instanceof ProviderHttpError) {
      failure.status = reason.status;
    }

    failures.push(failure);
  });

  return {
    symbol,
    generatedAt: now().toISOString(),
    evidence,
    failures,
  };
}
