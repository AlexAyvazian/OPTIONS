import React, { useCallback, useEffect, useMemo, useState } from "react";
import InfiniteSlider from "../../components/smoothui/components/infinite-slider.js";
import OrbitalImageWheel, { type OrbitalImageWheelItem } from "../../components/smoothui/components/orbital-image-wheel.js";

const apiBase = (document.querySelector<HTMLMetaElement>('meta[name="market-api-base"]')?.content ?? "").replace(/\/$/, "");

const FX = [
  { code: "EUR", name: "Euro", flag: "eu" },
  { code: "GBP", name: "British pound", flag: "gb" },
  { code: "JPY", name: "Japanese yen", flag: "jp" },
  { code: "CHF", name: "Swiss franc", flag: "ch" },
  { code: "CAD", name: "Canadian dollar", flag: "ca" },
  { code: "AUD", name: "Australian dollar", flag: "au" },
  { code: "HKD", name: "Hong Kong dollar", flag: "hk" },
  { code: "CNY", name: "Chinese yuan", flag: "cn" },
  { code: "SGD", name: "Singapore dollar", flag: "sg" },
  { code: "INR", name: "Indian rupee", flag: "in" },
  { code: "KRW", name: "South Korean won", flag: "kr" },
  { code: "BRL", name: "Brazilian real", flag: "br" },
] as const;

const FX_ITEMS: OrbitalImageWheelItem[] = FX.map(({ code, name, flag }) => ({
  id: code,
  label: name + " (" + code + ")",
  alt: name + " flag",
  image: "https://flagcdn.com/w160/" + flag + ".png",
}));

type FxResponse = { amount: number; base: string; date: string; rates: Record<string, number> };
type QuoteItem = { source: string; kind: string; label: string; symbol?: string | null; value?: number | null; unit?: string | null; publishedAt?: string | null };

function currencyIndexFromRotation(rotation: number, count: number) {
  const angle = 360 / count;
  const nearest = Math.round(-rotation / angle);
  return ((nearest % count) + count) % count;
}

export function DailyCurrencyWheel() {
  const [selection, setSelection] = useState(0);
  const [hoverSelection, setHoverSelection] = useState<number | null>(null);
  const [rate, setRate] = useState<FxResponse | null>(null);
  const [error, setError] = useState("");
  const handleRotation = useCallback((rotation: number) => {
    const index = currencyIndexFromRotation(rotation, FX.length);
    setSelection((old) => old === index ? old : index);
  }, []);

  useEffect(() => {
    let active = true;
    const update = async () => {
      try {
        const response = await fetch(
          "https://api.frankfurter.dev/v1/latest?base=USD&symbols=" + FX.map((x) => x.code).join(","),
          { headers: { Accept: "application/json" } }
        );
        if (!response.ok) throw new Error("HTTP " + response.status);
        const data: FxResponse = await response.json();
        if (data.base !== "USD" || !Number.isFinite(Date.parse(data.date)) || !data.rates || typeof data.rates !== "object") {
          throw new Error("Invalid reference-rate response");
        }
        if (active) { setRate(data); setError(""); }
      } catch (reason) {
        if (active) setError(reason instanceof Error ? reason.message : "Currency rates unavailable");
      }
    };
    void update();
    const interval = setInterval(update, 60 * 60_000);
    return () => { active = false; clearInterval(interval); };
  }, []);

  // The original OrbitalImageWheel reports rotation, not pointer-hovered items.
  // Listen to its native flag buttons from the existing adapter; never edit the vendor source.
  const pointToFlag = useCallback((target: EventTarget | null) => {
    if (!(target instanceof Element)) return;
    const button = target.closest("button[aria-label]");
    if (!button) return;
    const name = button.getAttribute("aria-label");
    const index = FX_ITEMS.findIndex((flag) => flag.label === name);
    if (index >= 0) setHoverSelection(index);
  }, []);
  const current = FX[hoverSelection ?? selection];
  const value = rate?.rates?.[current.code];
  const valid = typeof value === "number" && Number.isFinite(value) && value > 0;
  return (
    <div
      className="fx-interaction"
      onPointerOver={(event) => pointToFlag(event.target)}
      onPointerMove={(event) => pointToFlag(event.target)}
      onPointerLeave={() => setHoverSelection(null)}
      onFocusCapture={(event) => pointToFlag(event.target)}
      onBlurCapture={(event) => {
        if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) {
          setHoverSelection(null);
        }
      }}
    >
      <OrbitalImageWheel className="fx-orbital-wheel" activeId={hoverSelection == null ? undefined : FX[hoverSelection].code} autoRotate autoRotateSpeed={10} items={FX_ITEMS} snap onRotationChange={handleRotation} />
      <div className="fx-rate-label" aria-live="polite">
        <strong>{current.name} · {current.code}</strong>
        {valid ? <span>1 USD = {value.toLocaleString("en-US", { maximumFractionDigits: 5 })} {current.code}</span>
          : <span>{error || "Daily exchange rate unavailable"}</span>}
        <small>Frankfurter daily reference rate {rate?.date ? "· observed " + rate.date : "· awaiting publication data"}</small>
        <small>Reference rates, not live executable market quotes</small>
      </div>
    </div>
  );
}

function formatQuoteObservation(value?: string | null): string {
  if (!value || !Number.isFinite(Date.parse(value))) return "time unavailable";
  return new Date(value).toLocaleString("en-US", {
    month: "short", day: "numeric", hour: "numeric", minute: "2-digit",
  });
}

function formatValue(value: number, unit?: string | null): string {
  return (unit === "USD" ? "$" : "") + value.toLocaleString("en-US", {
    maximumFractionDigits: value < 10 ? 4 : 2
  }) + (unit && unit !== "USD" ? " " + unit : "");
}

export function MarketQuoteSlider() {
  const [items, setItems] = useState<QuoteItem[]>([]);
  const [status, setStatus] = useState("Checking configured live market sources…");
  useEffect(() => {
    let active = true;
    const update = async () => {
      try {
        const response = await fetch(apiBase + "/api/wall?scope=fast", { headers: { Accept: "application/json" } });
        if (!response.ok) throw new Error("HTTP " + response.status);
        const data: { items?: QuoteItem[]; generatedAt?: string } = await response.json();
        const quotes = (Array.isArray(data.items) ? data.items : [])
          .filter((item) => (item.kind === "market" || item.kind === "crypto") &&
            typeof item.value === "number" && Number.isFinite(item.value))
          .slice(0, 24);
        if (active) {
          setItems(quotes);
          setStatus(quotes.length
            ? "Latest available provider quotes · observation times vary by source"
            : "No verified market quotes returned by configured providers.");
        }
      } catch (reason) {
        if (active) setStatus("Market data unavailable: " + (reason instanceof Error ? reason.message : String(reason)));
      }
    };
    void update();
    const interval = setInterval(update, 2 * 60_000);
    return () => { active = false; clearInterval(interval); };
  }, []);
  if (items.length === 0) return <p className="source-message" role="status">{status}</p>;
  return (
    <>
      <InfiniteSlider gap={32} speed={64} speedOnHover={0}>
        {items.map((item, index) => (
          <div key={item.source + ":" + (item.symbol ?? item.label) + ":" + index} className="quote-strip-item">
            <strong>{item.symbol || item.label}</strong>
            <span>{formatValue(item.value!, item.unit)}</span>
            <small>{item.source}{item.publishedAt ? " · " + formatQuoteObservation(item.publishedAt) : ""}</small>
          </div>
        ))}
      </InfiniteSlider>
      <p className="source-message" role="status">{status}</p>
    </>
  );
}

export { currencyIndexFromRotation };
