import type { ProviderEnvelope } from "../providers/types.js";

export type TechnicalTrend = "bullish" | "bearish" | "mixed" | "unavailable";

export interface TechnicalAnalysis {
  source: string | null;
  barCount: number;
  latestTimestamp: string | null;
  latestPrice: number | null;
  ema9: number | null;
  ema21: number | null;
  rsi14: number | null;
  macd: number | null;
  macdSignal: number | null;
  macdHistogram: number | null;
  vwap: number | null;
  support: number | null;
  resistance: number | null;
  trend: TechnicalTrend;
  method: string;
}

interface Bar {
  timestamp: string;
  open: number | null;
  high: number | null;
  low: number | null;
  close: number;
  volume: number | null;
}

function num(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function round(value: number, places = 4): number {
  const factor = 10 ** places;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

function emaSeries(values: number[], period: number): number[] {
  if (values.length === 0) return [];
  const alpha = 2 / (period + 1);
  const result = [values[0]];
  for (let i = 1; i < values.length; i += 1) {
    result.push(values[i] * alpha + result[i - 1] * (1 - alpha));
  }
  return result;
}

function rsi(values: number[], period = 14): number | null {
  if (values.length <= period) return null;
  let gains = 0;
  let losses = 0;
  for (let i = values.length - period; i < values.length; i += 1) {
    const change = values[i] - values[i - 1];
    if (change > 0) gains += change;
    if (change < 0) losses -= change;
  }
  const averageGain = gains / period;
  const averageLoss = losses / period;
  if (averageLoss === 0) return averageGain > 0 ? 100 : 50;
  const rs = averageGain / averageLoss;
  return 100 - 100 / (1 + rs);
}

function empty(): TechnicalAnalysis {
  return {
    source: null,
    barCount: 0,
    latestTimestamp: null,
    latestPrice: null,
    ema9: null,
    ema21: null,
    rsi14: null,
    macd: null,
    macdSignal: null,
    macdHistogram: null,
    vwap: null,
    support: null,
    resistance: null,
    trend: "unavailable",
    method: "OptionGuard-derived from 5-minute OHLCV bars",
  };
}

export function deriveTechnicalAnalysis(
  evidence: ProviderEnvelope<unknown>[],
): TechnicalAnalysis {
  const item = evidence.find(
    (candidate) =>
      candidate.source === "Twelve Data" &&
      candidate.category === "market-bars" &&
      Array.isArray(candidate.data),
  );
  if (!item || !Array.isArray(item.data)) return empty();

  const bars: Bar[] = item.data
    .map((raw) => {
      if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
      const row = raw as Record<string, unknown>;
      const timestamp = typeof row.timestamp === "string" ? row.timestamp : "";
      const parsed = Date.parse(timestamp);
      const close = num(row.close);
      if (!Number.isFinite(parsed) || close == null) return null;
      return {
        timestamp: new Date(parsed).toISOString(),
        open: num(row.open),
        high: num(row.high),
        low: num(row.low),
        close,
        volume: num(row.volume),
      };
    })
    .filter((bar): bar is Bar => bar != null)
    .sort((a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp));

  if (bars.length === 0) return empty();

  const closes = bars.map((bar) => bar.close);
  const ema9Series = emaSeries(closes, 9);
  const ema21Series = emaSeries(closes, 21);
  const ema12Series = emaSeries(closes, 12);
  const ema26Series = emaSeries(closes, 26);
  const macdSeries = closes.map(
    (_, index) => ema12Series[index] - ema26Series[index],
  );
  const signalSeries = emaSeries(macdSeries, 9);

  const latest = bars[bars.length - 1];
  const latestPrice = latest.close;
  const ema9 = ema9Series.at(-1) ?? null;
  const ema21 = ema21Series.at(-1) ?? null;
  const macd = macdSeries.at(-1) ?? null;
  const macdSignal = signalSeries.at(-1) ?? null;

  const vwapBars = bars.slice(-78);
  let priceVolume = 0;
  let totalVolume = 0;
  for (const bar of vwapBars) {
    if (bar.volume == null || bar.volume <= 0) continue;
    const typical =
      bar.high != null && bar.low != null
        ? (bar.high + bar.low + bar.close) / 3
        : bar.close;
    priceVolume += typical * bar.volume;
    totalVolume += bar.volume;
  }
  const vwap = totalVolume > 0 ? priceVolume / totalVolume : null;

  const recent = bars.slice(-20);
  const lows = recent
    .map((bar) => bar.low)
    .filter((value): value is number => value != null);
  const highs = recent
    .map((bar) => bar.high)
    .filter((value): value is number => value != null);
  const support = lows.length > 0 ? Math.min(...lows) : null;
  const resistance = highs.length > 0 ? Math.max(...highs) : null;

  let trend: TechnicalTrend = "mixed";
  if (
    ema9 != null &&
    ema21 != null &&
    vwap != null &&
    latestPrice > ema9 &&
    ema9 > ema21 &&
    latestPrice >= vwap
  ) {
    trend = "bullish";
  } else if (
    ema9 != null &&
    ema21 != null &&
    vwap != null &&
    latestPrice < ema9 &&
    ema9 < ema21 &&
    latestPrice <= vwap
  ) {
    trend = "bearish";
  }

  const rsi14 = rsi(closes, 14);

  return {
    source: item.source,
    barCount: bars.length,
    latestTimestamp: latest.timestamp,
    latestPrice: round(latestPrice),
    ema9: ema9 == null ? null : round(ema9),
    ema21: ema21 == null ? null : round(ema21),
    rsi14: rsi14 == null ? null : round(rsi14, 2),
    macd: macd == null ? null : round(macd),
    macdSignal: macdSignal == null ? null : round(macdSignal),
    macdHistogram:
      macd == null || macdSignal == null ? null : round(macd - macdSignal),
    vwap: vwap == null ? null : round(vwap),
    support: support == null ? null : round(support),
    resistance: resistance == null ? null : round(resistance),
    trend,
    method:
      "OptionGuard-derived from 5-minute OHLCV bars; EMA(9/21), RSI(14), MACD(12/26/9), rolling 78-bar VWAP, 20-bar support/resistance",
  };
}
